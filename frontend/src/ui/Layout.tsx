import { urlImagem } from '../imagem';
import { participacaoRevenda, participaLicitacao } from '../participacao';
import { SIMULACAO } from '../config';
import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard, Briefcase, Headphones, Users, BookOpen, Gift, CheckCircle2, AlertTriangle, PlugZap, Cloud, Database,
  Scale, Store, Gavel, FileText, Settings, LogOut, Search, Menu, RefreshCw, MoreHorizontal, X, ShieldCheck, Route, Tv, CalendarRange, Wifi, Monitor,
  ClipboardEdit,
} from 'lucide-react';
import { useApp, type TipoPeriodo } from '../store';
import { cx, Avatar } from './ui';
import { AoVivo } from './efeitos';
import { nomeComp } from '../engine/calendario';
import { MODULOS_ATIVOS } from '../sim/seed';
import { CONFIG } from '../config';
import logo_ from '../assets/logo-consigaz.png';
const logo = urlImagem(logo_);
import MemoriaDrawer from './MemoriaDrawer';

export interface ItemMenu { id: string; t: string; icone: React.ElementType; grupo?: string; mob?: boolean }

export function useMenu(): ItemMenu[] {
  const { user, st } = useApp();
  if (!user) return [];
  const c = user.cargo;
  const naRevenda = participacaoRevenda(st.ds, user).length > 0;
  const naLicitacao = participaLicitacao(st.ds, user);
  // Só da Revenda ou de Licitações (sem equipe do Comercial ou do Pós-Vendas): o menu é só a própria comissão.
  if (c === 'consultor' && !user.equipeId && (naRevenda || naLicitacao)) return [
    naRevenda && { id: 'revenda', t: 'Minha comissão · Revenda', icone: Store, mob: true },
    naLicitacao && { id: 'licitacao', t: 'Minha comissão · Licitações', icone: Gavel, mob: true },
  ].filter(Boolean) as ItemMenu[];
  if (c === 'consultor') return [
    { id: 'painel', t: 'Início', icone: LayoutDashboard, mob: true },
    { id: 'vendas', t: 'Minhas vendas', icone: Route, mob: true },
    { id: 'comissoes', t: 'Meu extrato', icone: BookOpen, mob: true },
    naRevenda && { id: 'revenda', t: 'Minha comissão · Revenda', icone: Store, mob: true },
    naLicitacao && { id: 'licitacao', t: 'Minha comissão · Licitações', icone: Gavel, mob: true },
    { id: 'profissionais', t: 'Minha evolução', icone: Users },
  ].filter(Boolean) as ItemMenu[];
  const mod = user.modulo;
  const verCom = c === 'presidente' || c === 'admin' || c === 'regional' || mod === 'COM';
  const verPV = MODULOS_ATIVOS.includes('PV') && (c === 'presidente' || c === 'admin' || c === 'regional' || mod === 'PV');
  const adm = c === 'admin';
  const diretoria = c === 'presidente';
  const sim = CONFIG.fonte === 'simulador';
  const itens: (ItemMenu | false)[] = [
    { id: 'painel', t: 'Painel', icone: LayoutDashboard, mob: true },
    adm && { id: 'tv', t: 'Modo TV ao vivo', icone: Tv },
    verCom && { id: 'comercial', t: 'Comercial', icone: Briefcase },
    verPV && { id: 'posvendas', t: 'Pós-Vendas', icone: Headphones },
    (c === 'presidente' || c === 'admin' || c === 'regional') ? { id: 'revenda', t: 'Revenda', icone: Store } : naRevenda && { id: 'revenda', t: 'Minha comissão · Revenda', icone: Store },
    (c === 'presidente' || c === 'admin' || c === 'regional') ? { id: 'licitacao', t: 'Licitações', icone: Gavel } : naLicitacao && { id: 'licitacao', t: 'Minha comissão · Licitações', icone: Gavel },
    { id: 'profissionais', t: 'Profissionais', icone: Users, mob: diretoria },
    { id: 'comissoes', t: 'Comissões', icone: BookOpen, mob: true },
    !diretoria && { id: 'aprovacoes', t: 'Aprovações', icone: CheckCircle2, mob: true },
    !diretoria && { id: 'excecoes', t: 'Exceções', icone: AlertTriangle },
    verPV && !diretoria && { id: 'gratificacao', t: 'Gratificação trimestral', icone: Gift },
    { id: 'relatorios', t: 'Relatórios', icone: FileText },
    adm && { id: 'integracoes', t: 'Integrações', icone: PlugZap, grupo: sim ? 'Simulação (só ADM)' : 'Administração' },
    adm && sim && { id: 'sim-salesforce', t: 'Salesforce (simulado)', icone: Cloud, grupo: sim ? 'Simulação (só ADM)' : 'Administração' },
    adm && sim && { id: 'sim-totvs', t: 'TOTVS Datasul (simulado)', icone: Database, grupo: sim ? 'Simulação (só ADM)' : 'Administração' },
    adm && sim && { id: 'comparativo', t: 'Planilha × Plataforma', icone: Scale, grupo: sim ? 'Simulação (só ADM)' : 'Administração' },
    adm && { id: 'completar', t: 'Dados a completar', icone: ClipboardEdit, grupo: sim ? 'Simulação (só ADM)' : 'Administração' },
    adm && { id: 'administracao', t: 'Administração', icone: Settings, grupo: sim ? 'Simulação (só ADM)' : 'Administração' },
  ];
  return itens.filter(Boolean) as ItemMenu[];
}

const OPCOES: { v: TipoPeriodo; t: string }[] = [
  { v: 'dia', t: 'Hoje' }, { v: '7d', t: '7 dias' }, { v: 'mes', t: 'Mês' }, { v: 'tri', t: 'Trimestre' }, { v: 'ano', t: 'Ano' }, { v: 'tudo', t: 'Tudo' }, { v: 'custom', t: 'Personalizado' },
];
export function BarraPeriodo() {
  const { per, setTipoPeriodo, setCustom, comps, comp, setComp } = useApp();
  return (
    <div className="flex flex-wrap items-center gap-2 min-w-0">
      <div className="grid grid-cols-4 md:inline-flex w-full md:w-auto rounded-xl bg-slate-100 p-1 md:shrink-0">
        {OPCOES.map(o => (
          <button key={o.v} onClick={() => setTipoPeriodo(o.v)} className={cx('px-1 md:px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition', per.tipo === o.v ? 'bg-white text-crm-700 shadow-sm' : 'text-slate-600 hover:text-slate-900')}>{o.t}</button>
        ))}
      </div>
      {(per.tipo === 'mes' || per.tipo === 'tri' || per.tipo === 'ano') && (
        <select value={comp} onChange={e => { const t = per.tipo; setComp(e.target.value); if (t !== 'mes') setTipoPeriodo(t); }} className="flex-1 md:flex-none min-w-0 md:min-w-[140px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700">
          {[...comps].reverse().map(c => <option key={c} value={c}>{nomeComp(c, true)}</option>)}
        </select>
      )}
      {per.tipo === 'custom' && (
        <div className="flex items-center gap-1 flex-1 min-w-0">
          <input type="date" min="2025-12-01" max="2026-11-30" value={per.ini} onChange={e => setCustom(e.target.value, per.fim)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs" />
          <span className="text-xs text-slate-400">a</span>
          <input type="date" min="2025-12-01" max="2026-11-30" value={per.fim} onChange={e => setCustom(per.ini, e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs" />
        </div>
      )}
      <span className={cx('shrink-0 text-[11px] font-medium rounded-full px-2 py-1', per.oficial ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700')} title={per.oficial ? 'Soma dos fechamentos mensais oficiais' : 'Produção por data; a comissão oficial fecha por mês'}>
        {per.oficial ? 'Oficial' : 'Produção do período'}
      </span>
    </div>
  );
}

function Busca({ onEscolher }: { onEscolher?: () => void }) {
  const { st, escopo, ir } = useApp();
  const [q, setQ] = useState('');
  const res = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return st.ds.profissionais
      .filter(p => (escopo.tudo || escopo.profIds.has(p.id)) && p.cargo !== 'admin' && (p.nome.toLowerCase().includes(t) || (p.matricula ?? '').includes(t) || (p.codSF ?? '').toLowerCase().includes(t)))
      .slice(0, 8);
  }, [q, st.ds.profissionais, escopo]);
  return (
    <div className="relative w-full">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar nome ou matrícula"
        className="w-full rounded-xl bg-slate-100 border border-transparent pl-9 pr-3 py-2 text-sm focus:bg-white focus:border-cg-200 focus:outline-none focus:ring-2 focus:ring-cg-100" />
      {res.length > 0 && (
        <div className="absolute z-40 mt-1 w-full bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
          {res.map(p => (
            <button key={p.id} onClick={() => { ir(`ficha/${p.id}`); setQ(''); onEscolher?.(); }} className="w-full flex items-center gap-3 px-3 py-2 hover:bg-slate-50 text-left">
              <Avatar nome={p.nome} tam={28} />
              <div className="min-w-0"><div className="text-sm font-medium text-slate-800 truncate">{p.nome}</div><div className="text-xs text-slate-500 truncate">Matrícula {p.matricula ?? '—'} · {p.titulo}</div></div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Conexao() {
  const { conexao } = useApp();
  if (conexao === 'aovivo') return <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700" title="Todos os aparelhos conectados recebem as mudanças na hora"><Wifi size={13} /><AoVivo texto="Ao vivo" /></span>;
  return <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500" title="Ao vivo entre os navegadores abertos neste computador. Entre celulares, após publicar no Supabase."><Monitor size={13} />Ao vivo neste computador</span>;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout, nav, ir, sync, sincronizar, pendentesSync, toasts } = useApp();
  const menu = useMenu();
  const [mobMenu, setMobMenu] = useState(false);
  const r0 = nav.split('?')[0];
  const ativo = (id: string) => r0 === id || r0.startsWith(id + '/') || (id === 'profissionais' && r0.startsWith('ficha/'));
  const grupos = [...new Set(menu.map(m => m.grupo ?? ''))];
  const atalhos = menu.filter(m => m.mob).slice(0, 3);

  const NavLista = ({ onClick }: { onClick?: () => void }) => (
    <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
      {grupos.map(g => (
        <div key={g}>
          {g && <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{g}</div>}
          <div className="space-y-0.5">
            {menu.filter(m => (m.grupo ?? '') === g).map(m => (
              <button key={m.id} onClick={() => { ir(m.id); onClick?.(); }}
                className={cx('w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition', ativo(m.id) ? 'bg-crm-50 text-crm-700 font-semibold' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900')}>
                <m.icone size={17} className="shrink-0" /><span className="truncate">{m.t}</span>
                {m.id === 'integracoes' && pendentesSync > 0 && user!.cargo === 'admin' && <span className="ml-auto text-[10px] bg-flame text-white rounded-full px-1.5 py-0.5">{pendentesSync}</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-fundo">
      {CONFIG.faixa && <div className="no-print bg-amber-400 text-amber-950 text-[11px] sm:text-xs font-semibold text-center py-1 px-2 tracking-wide sticky top-0 z-40">
        {CONFIG.faixa}
      </div>}
      <div className="flex flex-1 min-h-0">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-borda text-slate-800 sticky top-6 h-[calc(100vh-24px)]">
          <div className="px-5 pt-5 pb-4">
            <img src={logo} alt="Consigaz" className="h-7 w-auto" />
            <div className="mt-2 text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">Comissões</div>
          </div>
          <div className="px-3 pb-2"><Busca /></div>
          <NavLista />
          <div className="p-3 border-t border-borda">
            <div className="flex items-center gap-3 px-2 py-2">
              <Avatar nome={user!.nome} tam={34} />
              <div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{user!.nome}</div><div className="text-[11px] text-slate-500 truncate">{user!.titulo}</div></div>
              <button onClick={logout} title="Sair" className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><LogOut size={16} /></button>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-6 z-30 vidro border-b border-slate-200/70">
            <div className="flex items-center gap-3 px-4 sm:px-6 h-14">
              <button className="lg:hidden p-1.5 -ml-1 rounded-lg hover:bg-slate-100" onClick={() => setMobMenu(true)} aria-label="Menu"><Menu size={20} /></button>
              <img src={logo} alt="Consigaz" className="h-5 lg:hidden" />
              <div className="hidden md:flex flex-1 min-w-0"><BarraPeriodo /></div>
              <div className="flex-1 md:hidden" />
              <div className="hidden lg:block"><Conexao /></div>
              {user!.cargo === 'admin' && <button onClick={() => sincronizar('manual')} disabled={sync.rodando}
                className={cx('inline-flex items-center gap-2 rounded-xl border px-2.5 sm:px-3 py-1.5 text-sm font-medium shrink-0', pendentesSync ? 'border-flame/30 text-flame bg-red-50' : 'border-slate-300 text-slate-700 bg-white hover:bg-slate-50')}
                title={SIMULACAO ? "Sincronizar com Salesforce e TOTVS (simulação)" : "Atualizar os dados"}>
                <RefreshCw size={15} className={sync.rodando ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">{sync.rodando ? 'Sincronizando…' : pendentesSync ? `${pendentesSync} novo(s)` : 'Sincronizado'}</span>
              </button>}
              {user!.cargo !== 'admin' && <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 shrink-0" title="Dados lidos automaticamente do Salesforce e do TOTVS"><RefreshCw size={14} className={sync.rodando ? 'animate-spin text-cg' : 'text-emerald-600'} /><span className="hidden sm:inline">{sync.rodando ? 'Atualizando…' : 'Dados atualizados'}</span></span>}
            </div>
            <div className="md:hidden px-4 pb-2 space-y-2"><BarraPeriodo /></div>
          </header>
          <main className="flex-1 px-4 sm:px-6 py-5 pb-24 lg:pb-8 max-w-[1500px] w-full mx-auto">{children}</main>
        </div>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 vidro border-t border-slate-200 grid grid-cols-4 pb-[env(safe-area-inset-bottom)]">
        {atalhos.map(m => (
          <button key={m.id} onClick={() => ir(m.id)} className={cx('flex flex-col items-center gap-0.5 py-2 text-[11px]', ativo(m.id) ? 'text-crm-700 font-semibold' : 'text-slate-500')}>
            <m.icone size={20} />{m.t}
          </button>
        ))}
        <button onClick={() => setMobMenu(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-slate-500"><MoreHorizontal size={20} />Mais</button>
      </div>

      {mobMenu && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobMenu(false)} />
          <div className="relative w-72 max-w-[85%] bg-white text-slate-800 flex flex-col h-full">
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <img src={logo} alt="Consigaz" className="h-6" />
              <button onClick={() => setMobMenu(false)} className="p-1 rounded hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div className="px-5 pb-3 text-xs text-slate-500">{user!.nome}<br />{user!.titulo}</div>
            <div className="px-4 pb-3"><Busca onEscolher={() => setMobMenu(false)} /></div>
            <NavLista onClick={() => setMobMenu(false)} />
            <div className="p-3 border-t border-borda space-y-2">
              <button onClick={logout} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-sm"><LogOut size={16} />Sair</button>
            </div>
          </div>
        </div>
      )}

      {sync.rodando && sync.fonte !== 'auto' && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 w-[min(420px,calc(100vw-2rem))] bg-slate-900/95 text-slate-100 rounded-2xl shadow-2xl p-4 text-xs font-mono">
          <div className="flex items-center gap-2 text-sm font-sans font-semibold mb-2"><RefreshCw size={14} className="animate-spin" />{SIMULACAO ? "Sincronizando (simulação)" : "Atualizando"}</div>
          {sync.log.map((l, i) => <div key={i} className="py-0.5 text-slate-300 entrar">✓ {l}</div>)}
        </div>
      )}
      <Avisos toasts={toasts} />
      <MemoriaDrawer />
      <span className="hidden"><ShieldCheck /><CalendarRange /></span>
    </div>
  );
}

export function Avisos({ toasts }: { toasts: ReturnType<typeof useApp>['toasts'] }) {
  return (
    <div className="fixed top-10 right-4 z-[60] space-y-2 w-[min(380px,calc(100vw-2rem))]">
      {toasts.map(t => t.tipo === 'dinheiro' ? (
        <div key={t.id} className="entrar rounded-2xl shadow-2xl px-4 py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white relative overflow-hidden">
          <div className="brilho absolute inset-0" />
          <div className="relative text-xs text-emerald-50">{t.sub}</div>
          <div className="relative text-xl font-bold tabular-nums">{t.texto}</div>
        </div>
      ) : (
        <div key={t.id} className={cx('entrar rounded-xl shadow-lg px-4 py-3 text-sm border', t.tipo === 'erro' ? 'bg-red-50 border-red-200 text-red-800' : t.tipo === 'info' ? 'bg-white border-slate-200 text-slate-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800')}>{t.texto}</div>
      ))}
    </div>
  );
}
