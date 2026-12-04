// Registro de eventos compartilhado entre aparelhos.
// Estado = dados fictícios iniciais (determinísticos) + eventos aplicados em ordem.
// Transporte local: vários navegadores/abas no mesmo computador (BroadcastChannel).
// Transporte Supabase: vários aparelhos (tabela cgp_eventos + Realtime), ativado na publicação.
import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import { CONFIG, api } from './config';

export interface Evento { uid: string; ts: string; tipo: string; dados: any; autor: string | null }

/** Lido da config.json (ver src/config.ts). */
export const SUPABASE = {
  get ativo() { return CONFIG.aoVivo === 'supabase' && !!CONFIG.supabase.url && !!CONFIG.supabase.chave; },
  get url() { return CONFIG.supabase.url; },
  get chave() { return CONFIG.supabase.chave; },
};

export function novoUid() {
  try { return crypto.randomUUID(); } catch { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
}

export interface Transporte {
  modo: 'local' | 'aovivo';
  carregar(): Promise<Evento[]>;
  publicar(e: Evento): Promise<void>;
  assinar(cb: (e: Evento) => void): () => void;
  limpar(): Promise<void>;
}

export function salaAtual() {
  try { const s = new URLSearchParams(location.search).get('sala'); if (s && /^[a-z0-9-]{1,30}$/.test(s)) return s; } catch { /* */ }
  return CONFIG.fonte === 'api' ? 'producao' : 'demo';
}

export function transporteLocal(sala: string): Transporte {
  const chave = `cgp-eventos-${sala}`;
  let canal: BroadcastChannel | null = null;
  try { canal = new BroadcastChannel(chave); } catch { canal = null; }
  const ler = (): Evento[] => { try { return JSON.parse(localStorage.getItem(chave) ?? '[]'); } catch { return []; } };
  return {
    modo: 'local',
    async carregar() { return ler(); },
    async publicar(e) {
      try { localStorage.setItem(chave, JSON.stringify([...ler(), e])); } catch { /* sem armazenamento */ }
      canal?.postMessage(e);
    },
    assinar(cb) {
      const h = (m: MessageEvent) => cb(m.data as Evento);
      canal?.addEventListener('message', h);
      return () => canal?.removeEventListener('message', h);
    },
    async limpar() { try { localStorage.removeItem(chave); } catch { /* */ } },
  };
}

export async function transporteSupabase(sala: string): Promise<Transporte | null> {
  if (!SUPABASE.ativo) return null;
  try {
    const sb = createClient(SUPABASE.url, SUPABASE.chave, { auth: { persistSession: false } });
    // Rede corporativa pode bloquear o Supabase: se não responder em 4 s, segue no modo local.
    const teste = await Promise.race([
      sb.from('cgp_eventos').select('id').eq('sala', sala).limit(1),
      new Promise<{ error: Error }>(ok => setTimeout(() => ok({ error: new Error('tempo esgotado') }), 4000)),
    ]);
    if (teste.error) return null;
    let canal: RealtimeChannel | null = null;
    const conv = (r: any): Evento => ({ uid: r.dados?.__uid ?? String(r.id), ts: r.criado_em, tipo: r.tipo, dados: r.dados, autor: r.autor });
    return {
      modo: 'aovivo',
      async carregar() {
        const out: Evento[] = [];
        let de = 0;
        for (;;) {
          const r = await sb.from('cgp_eventos').select('*').eq('sala', sala).order('id').range(de, de + 999);
          if (r.error || !r.data) break;
          out.push(...r.data.map(conv));
          if (r.data.length < 1000) break;
          de += 1000;
        }
        // a partir do último "reset"
        const i = out.map(e => e.tipo).lastIndexOf('reset');
        return i >= 0 ? out.slice(i + 1) : out;
      },
      async publicar(e) {
        await sb.from('cgp_eventos').insert({ sala, tipo: e.tipo, dados: { ...e.dados, __uid: e.uid, __ts: e.ts }, autor: e.autor, origem: 'app' });
      },
      assinar(cb) {
        canal = sb.channel(`cgp-${sala}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cgp_eventos', filter: `sala=eq.${sala}` }, p => cb(conv(p.new))).subscribe();
        return () => { if (canal) sb.removeChannel(canal); };
      },
      async limpar() { /* o reset é um evento: ninguém apaga histórico */ },
    };
  } catch { return null; }
}

/** Transporte pela API da TI: GET/POST /eventos, com consulta periódica (sem dependência de Supabase). */
export async function transporteApi(sala: string): Promise<Transporte | null> {
  if (CONFIG.aoVivo !== 'api') return null;
  let ultimo = 0;
  const conv = (r: any): Evento => ({ uid: r.uid, ts: r.ts, tipo: r.tipo, dados: r.dados, autor: r.autor ?? null });
  const buscar = async () => {
    const r = await fetch(api(`/eventos?sala=${encodeURIComponent(sala)}&desde=${ultimo}`), { cache: 'no-store', credentials: 'include' });
    if (!r.ok) throw new Error(String(r.status));
    const lista: any[] = await r.json();
    for (const x of lista) ultimo = Math.max(ultimo, Number(x.id) || 0);
    return lista;
  };
  try { await buscar(); ultimo = 0; } catch { return null; }
  return {
    modo: 'aovivo',
    async carregar() {
      const evs = (await buscar()).map(conv);
      const i = evs.map(e => e.tipo).lastIndexOf('reset');
      return i >= 0 ? evs.slice(i + 1) : evs;
    },
    async publicar(e) {
      const r = await fetch(api('/eventos'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ sala, ...e }) }).catch(() => null);
      if (!r || !r.ok) {
        // O servidor recusou (sem permissão, sessão vencida) ou não respondeu: avisa e recarrega o estado verdadeiro.
        const j = r ? await r.json().catch(() => ({})) : {};
        window.dispatchEvent(new CustomEvent('cgp-recusado', { detail: j.erro ?? (r ? `O servidor recusou (${r.status})` : 'Sem conexão com o servidor') }));
      }
    },
    assinar(cb) {
      const t = setInterval(async () => { try { (await buscar()).map(conv).forEach(cb); } catch { /* tenta de novo no próximo ciclo */ } }, Math.max(2, CONFIG.intervaloSegundos) * 1000);
      return () => clearInterval(t);
    },
    async limpar() { /* reset é um evento */ },
  };
}
