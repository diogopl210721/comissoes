// Configuração lida em tempo de execução de ./config.json (ao lado do index.html).
// A TI altera esse arquivo no servidor dela, sem precisar gerar o sistema de novo.
import type { Dataset } from './engine/types';

export interface Config {
  /** 'simulador' = dados fictícios internos; 'api' = dados reais vindos da API da TI */
  fonte: 'simulador' | 'api';
  /** Endereço da API (ex.: https://comissoes.consigaz.com.br/api ou /api) */
  apiUrl: string;
  /** Como os aparelhos se atualizam: 'local' (só este navegador), 'supabase' (Realtime) ou 'api' (consulta periódica) */
  aoVivo: 'local' | 'supabase' | 'api';
  supabase: { url: string; chave: string };
  /** Intervalo da consulta periódica no modo aoVivo = 'api' */
  intervaloSegundos: number;
  /** Data de referência (AAAA-MM-DD). Vazio = hoje. No simulador é fixa em 30/11/2026. */
  hoje: string;
  /** Módulos visíveis */
  modulos: ('COM' | 'PV')[];
  /** 'demo' = senha única de teste; 'api' = e-mail e senha validados pelo servidor; 'microsoft' = conta Microsoft da empresa, sem senha */
  login: 'demo' | 'api' | 'microsoft';
  /** Texto da faixa superior. Vazio = sem faixa. */
  faixa: string;
}

// Padrão SEGURO: dados reais pela API, login validado pelo servidor. O site de demonstração (GitHub Pages)
// liga o simulador com um config.json próprio, gerado na publicação (.github/workflows/deploy.yml).
export const CONFIG: Config = {
  fonte: 'api',
  apiUrl: './api',
  aoVivo: 'api',
  supabase: { url: 'https://kwadhzmdaakxkztggigm.supabase.co', chave: 'sb_publishable_8kEj3zY3ebOMZDYutUBv5A_wbLELNIM' },
  intervaloSegundos: 5,
  hoje: '',
  modulos: ['COM', 'PV'],
  login: 'api',
  faixa: '',
};

export let DATASET_EXTERNO: Dataset | null = null;
/** Com a API: matrícula da sessão aberta no servidor (null = precisa entrar). O servidor é quem diz quem é o usuário. */
export let SESSAO_API: string | null = null;

export function _definirSimulacao() { SIMULACAO = CONFIG.fonte !== 'api'; }
export async function carregarConfig(): Promise<Config> {
  try {
    const r = await fetch('./config.json', { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      Object.assign(CONFIG, j, { supabase: { ...CONFIG.supabase, ...(j.supabase ?? {}) } });
    }
  } catch { /* sem config.json: usa o padrão (simulador) */ }
  _definirSimulacao();
  return CONFIG;
}

export const api = (caminho: string) => CONFIG.apiUrl.replace(/\/$/, '') + caminho;

export async function carregarFonte() {
  if (CONFIG.fonte !== 'api') return;
  const eu = await fetch(api('/eu'), { cache: 'no-store', credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null);
  SESSAO_API = eu?.profId ? String(eu.profId) : null;
  if (!SESSAO_API) return; // sem sessão: mostra a tela de entrada; os dados só vêm depois do login
  const r = await fetch(api('/dataset'), { cache: 'no-store', credentials: 'include' });
  if (r.status === 401 || r.status === 403) { SESSAO_API = null; return; }
  if (!r.ok) throw new Error(`A API respondeu ${r.status} em /dataset`);
  const ds = await r.json() as Dataset;
  for (const k of ['metasPV', 'ocorrenciasSup'] as const) (ds as any)[k] ??= {};
  DATASET_EXTERNO = ds;
}

export function hojeISO() {
  if (CONFIG.hoje) return CONFIG.hoje;
  const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** true no simulador (dados fictícios); false ligado ao banco real (fonte 'api'). Lido depois de carregarConfig(). */
export let SIMULACAO = true;
