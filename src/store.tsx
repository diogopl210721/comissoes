import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dataset, Equipe, Lancamento, Profissional, RegraVersao, ResultadoCompetencia, SFCaptacao, SFConta, SFOcorrencia, SFOportunidade, TotvsOS, Params } from './engine/types';
import { CONFIG, DATASET_EXTERNO, SESSAO_API, api } from './config';
import { aplicarImportacao } from './importacao';
import { gerarDataset, COMP_ATUAL, COMP_INICIAL, HOJE, SENHA_DEMO, MODULOS_ATIVOS } from './sim/seed';
import { calcularPeriodo } from './engine/motor';
import { VERSAO_INICIAL, paramsDaCompetencia } from './engine/regras';
import { compsEntre, r2, trimestreDe, nomeComp } from './engine/calendario';
import { type Evento, type Transporte, novoUid, salaAtual, transporteLocal, transporteSupabase, transporteApi } from './eventos';

export type Etapa = 'supervisor' | 'regional' | 'geral' | 'devolucao' | 'reabertura';
export interface EventoAprov { etapa: Etapa; userId: string; data: string; valor: number; obs: string }
export type StatusAprov = 'em_processamento' | 'aguardando_supervisor' | 'aguardando_regional' | 'aguardando_geral' | 'aprovado' | 'devolvido' | 'bloqueado';
export interface Carga {
  id: string; fonte: 'Salesforce' | 'TOTVS'; inicio: string; fim: string; status: 'Concluída' | 'Concluída com alertas';
  lidos: number; importados: number; erros: number; duplicados: number; divergencias: number; detalhe: string;
}
export interface Auditoria { data: string; userId: string; acao: string; detalhe: string }
export interface Toast { id: number; texto: string; tipo: 'ok' | 'info' | 'erro' | 'dinheiro'; sub?: string }
export interface SyncInfo { data: string; autor: string | null; ids: string[]; n: number }

export interface Estado {
  ds: Dataset; versoes: RegraVersao[]; aprovacoes: Record<string, EventoAprov[]>;
  cargas: Carga[]; auditoria: Auditoria[]; autoSync: boolean; rhEnviados: string[]; syncs: SyncInfo[];
  rhPagos?: string[]; contestacoes?: Contestacao[]; ajustes?: Ajuste[];
}
/** "Foto" de uma carga: os dados de entrada exatamente como estavam naquele momento. */
export interface Foto { id: string; data: string; origem: string; registros?: number; hash?: string; pos?: number }
export interface Contestacao { id: string; comp: string; chave: string; lancId: string; profId: string; autor: string; texto: string; data: string; status: 'aberta' | 'aceita' | 'recusada'; resposta?: string; respondidoPor?: string }
export interface Ajuste { id: string; comp: string; profId: string; equipeId: string; modulo: 'COM' | 'PV'; valor: number; motivo: string; autor: string; data: string; ref?: string }

export type TipoPeriodo = 'dia' | '7d' | 'mes' | 'tri' | 'ano' | 'tudo' | 'custom';
export interface Periodo { tipo: TipoPeriodo; ini: string; fim: string; comps: string[]; oficial: boolean; rotulo: string }

// Calculado na hora: COMP_ATUAL muda depois do carregamento (configurar() com a data de hoje no modo real).
const compsAtuais = () => compsEntre(COMP_INICIAL, COMP_ATUAL);
const SESSAO = 'consigaz-performance-sessao';

function agoraISO() { const d = new Date(); return `${HOJE}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`; }
function fimDoMes(comp: string) { const [a, m] = comp.split('-').map(Number); return `${comp}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0')}`; }
function somaDias(iso: string, n: number) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

let SEED: Estado | null = null;
function estadoInicial(): Estado {
  if (SEED) return SEED;
  if (DATASET_EXTERNO) {
    // Produção: dados reais da API, sem histórico de demonstração
    const rec = DATASET_EXTERNO.recipientes;
    const versao = rec ? { ...VERSAO_INICIAL, params: { ...VERSAO_INICIAL.params, recipientes: { ...VERSAO_INICIAL.params.recipientes, ...rec } } } : VERSAO_INICIAL;
    SEED = { ds: DATASET_EXTERNO, versoes: [versao], aprovacoes: {}, cargas: [], autoSync: true, rhEnviados: [], syncs: [], auditoria: [] };
    return SEED;
  }
  const ds = gerarDataset();
  const aprovacoes: Record<string, EventoAprov[]> = {};
  const r = calcularPeriodo(ds, () => VERSAO_INICIAL, compsAtuais());
  const totalEquipe = (comp: string, eq: string) => r2(r[comp].resultados.filter(x => x.equipeId === eq).reduce((s, x) => s + x.total, 0));
  for (const comp of compsAtuais()) {
    if (comp >= COMP_ATUAL) continue;
    for (const eq of ds.equipes) {
      const v = totalEquipe(comp, eq.id);
      const [a, m] = comp.split('-').map(Number);
      const prox = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
      const reg = eq.regionalId === 'r1' ? 'reg1' : 'reg2';
      const gg = eq.modulo === 'COM' ? 'ggc' : 'ggp';
      aprovacoes[`${comp}|${eq.id}`] = [
        { etapa: 'supervisor', userId: eq.supervisorId, data: `${prox}-02T09:12:00`, valor: v, obs: '' },
        { etapa: 'regional', userId: reg, data: `${prox}-03T14:40:00`, valor: v, obs: '' },
        { etapa: 'geral', userId: gg, data: `${prox}-04T17:05:00`, valor: v, obs: '' },
      ];
    }
  }
  const nov = (eq: string, evs: [Etapa, string, string][]) => {
    const v = totalEquipe(COMP_ATUAL, eq);
    aprovacoes[`${COMP_ATUAL}|${eq}`] = evs.map(([etapa, userId, obs], i) => ({ etapa, userId, data: `2026-11-30T0${8 + i}:20:00`, valor: v, obs }));
  };
  nov('com-can', [['supervisor', 'sup-can', 'Conferido com o relatório de OS'], ['regional', 'reg2', ''], ['geral', 'ggc', 'Aprovado']]);
  nov('com-pob', [['supervisor', 'sup-pob', ''], ['regional', 'reg2', 'Ok, duplicidade da Priscila já está bloqueada']]);
  nov('com-ara', [['supervisor', 'sup-ara', ''], ['devolucao', 'reg1', 'Conferir a captação da Renata sem nota fiscal antes de aprovar']]);
  nov('pv-r1', [['supervisor', 'sup-pv1', '']]);
  const cargas: Carga[] = [];
  for (let d = 24; d <= 29; d++) {
    for (const fonte of ['Salesforce', 'TOTVS'] as const) {
      const sf = fonte === 'Salesforce';
      cargas.push({
        id: `C-${d}-${fonte}`, fonte, inicio: `2026-11-${d}T06:0${sf ? 0 : 5}:00`, fim: `2026-11-${d}T06:0${sf ? 2 : 7}:41`,
        status: d === 27 ? 'Concluída com alertas' : 'Concluída', lidos: sf ? 40 + d : 120 + d * 2, importados: sf ? 38 + d : 118 + d * 2,
        erros: d === 27 ? 2 : 0, duplicados: d === 27 ? 1 : 0, divergencias: d === 27 ? 2 : 0, detalhe: 'Carga agendada (simulação)',
      });
    }
  }
  SEED = {
    ds, versoes: [VERSAO_INICIAL], aprovacoes, cargas: cargas.reverse(), autoSync: true, rhEnviados: [], syncs: [],
    auditoria: [{ data: '2026-11-30T07:00:00', userId: 'admin', acao: 'Implantação', detalhe: 'Regras versão 1 publicadas; histórico de dez/25 a out/26 importado' }],
  };
  return SEED;
}

/** Ajustes e estornos aprovados pelo ADM entram como lançamentos próprios, sem editar o histórico. */
function aplicarAjustes(per: Record<string, ResultadoCompetencia>, ajustes: Ajuste[]) {
  if (!ajustes.length) return per;
  const out = { ...per };
  for (const a of ajustes) {
    const r = out[a.comp]; if (!r) continue;
    const l: Lancamento = { id: `${a.comp}|ajuste|${a.id}`, comp: a.comp, profId: a.profId, equipeId: a.equipeId, modulo: a.modulo, tipo: 'ajuste', categoria: 'Ajustes', chave: `AJU|${a.id}`, parcela: '1/1', valor: a.valor,
      classificacao: 'liberado', motivos: [a.motivo], regraVersao: '-', data: a.data.slice(0, 10), situacao: a.valor < 0 ? 'Estorno' : 'Ajuste',
      memoria: { formula: 'Ajuste manual aprovado (não altera o histórico)', passos: [`${a.valor < 0 ? 'Estorno' : 'Ajuste'} de ${a.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}: ${a.motivo}`], origem: [{ sistema: 'Plataforma', tipo: 'Ajuste', id: a.id, desc: a.ref ?? a.motivo }] } };
    const resultados = r.resultados.some(x => x.profId === a.profId)
      ? r.resultados.map(x => x.profId === a.profId ? { ...x, categorias: { ...x.categorias, Ajustes: (x.categorias.Ajustes ?? 0) + a.valor }, totalSemDSR: x.totalSemDSR + a.valor, total: Math.round((x.total + a.valor) * 100) / 100 } : x)
      : [...r.resultados, { profId: a.profId, equipeId: a.equipeId, modulo: a.modulo, comp: a.comp, categorias: { Ajustes: a.valor }, totalSemDSR: a.valor, dsrPct: 0, dsr: 0, total: a.valor, bloqueados: 0, atencao: 0 }];
    out[a.comp] = { ...r, lancamentos: [...r.lancamentos, l], resultados };
  }
  return out;
}

/** Aplica um evento ao estado (função pura: todos os aparelhos chegam ao mesmo resultado). */
export function aplicar(s: Estado, e: Evento): Estado {
  const d = e.dados ?? {};
  const aud = (acao: string, detalhe: string): Auditoria[] => [{ data: d.data ?? e.ts, userId: e.autor ?? 'sistema', acao, detalhe }, ...s.auditoria].slice(0, 500);
  const ds = s.ds;
  switch (e.tipo) {
    case 'criarConta': return { ...s, ds: { ...ds, contas: [...ds.contas, d.conta] }, auditoria: aud('Salesforce (simulado)', `Conta criada: ${d.conta.nome}`) };
    case 'criarCaptacao': return { ...s, ds: { ...ds, captacoes: [...ds.captacoes, d.cap] }, auditoria: aud('Salesforce (simulado)', `Captação ${d.cap.id}: ${d.cap.qtd}× ${d.cap.recipiente}`) };
    case 'assinarContrato': return { ...s, ds: { ...ds, captacoes: ds.captacoes.map(x => x.id === d.id ? { ...x, assinado: true, dataAssinatura: HOJE, sync: false } : x) }, auditoria: aud('Salesforce (simulado)', `Contrato assinado: captação ${d.id}`) };
    case 'informarNF': return { ...s, ds: { ...ds, captacoes: ds.captacoes.map(x => x.id === d.id ? { ...x, nf: d.nf, dataNf: HOJE, sync: false } : x) }, auditoria: aud('Salesforce (simulado)', `NF ${d.nf} informada na captação ${d.id}`) };
    case 'criarOS': return { ...s, ds: { ...ds, os: [...ds.os, d.os] }, auditoria: aud('TOTVS (simulado)', `OS ${d.os.nr} criada: ${d.os.item}`) };
    case 'concluirOS': return { ...s, ds: { ...ds, os: ds.os.map(x => x.nr === d.nr ? { ...x, situacao: 'Atendida', dtConclusao: HOJE, sync: false } : x) }, auditoria: aud('TOTVS (simulado)', `OS ${d.nr} concluída`) };
    case 'criarOportunidade': return { ...s, ds: { ...ds, oportunidades: [...ds.oportunidades, d.op] }, auditoria: aud('Salesforce (simulado)', `Oportunidade ganha ${d.op.proposta}`) };
    case 'criarOcorrencia': return { ...s, ds: { ...ds, ocorrencias: [...ds.ocorrencias, d.oc] }, auditoria: aud('Salesforce (simulado)', `Ocorrência ${d.oc.numero} (${d.oc.tipo})`) };
    case 'toggleRepresentante': return { ...s, ds: { ...ds, representantes: ds.representantes.map(r => r.cod === d.cod ? { ...r, ativo: !r.ativo } : r) }, auditoria: aud('TOTVS (simulado)', `Representante ${d.cod} ativado/inativado`) };
    case 'sincronizar': {
      const ids: string[] = [];
      const marca = <T extends { sync: boolean }>(xs: T[], id: (x: T) => string) => xs.map(x => { if (x.sync) return x; ids.push(id(x)); return { ...x, sync: true }; });
      const nds = {
        ...ds,
        captacoes: marca(ds.captacoes, x => x.id), oportunidades: marca(ds.oportunidades, x => x.id),
        ocorrencias: marca(ds.ocorrencias, x => x.id), os: marca(ds.os, x => x.nr),
      };
      return {
        ...s, ds: nds, cargas: [...(d.cargas ?? []), ...s.cargas].slice(0, 80),
        syncs: [{ data: d.data ?? e.ts, autor: e.autor, ids, n: ids.length }, ...s.syncs].slice(0, 30),
        auditoria: aud('Sincronização', `${ids.length} registro(s) importado(s) do Salesforce e do TOTVS`),
      };
    }
    case 'aprovacao': return { ...s, aprovacoes: { ...s.aprovacoes, [d.chave]: [...(s.aprovacoes[d.chave] ?? []), d.evento] }, auditoria: aud(d.evento.etapa === 'devolucao' ? 'Devolução' : d.evento.etapa === 'reabertura' ? 'Reabertura formal' : 'Aprovação', `${d.chave} · ${d.evento.etapa} · R$ ${Number(d.evento.valor).toFixed(2)}${d.evento.obs ? ' · ' + d.evento.obs : ''}`) };
    case 'regra': return { ...s, versoes: [...s.versoes, d.versao], auditoria: aud('Regra alterada', `Versão ${d.versao.id} a partir de ${d.versao.vigenciaInicio}: ${d.versao.motivo}`) };
    case 'rh': return { ...s, rhEnviados: [...new Set([...s.rhEnviados, d.comp])], auditoria: aud('Enviar ao RH (demonstração)', `Competência ${d.comp}: nada foi enviado`) };
    case 'autoSync': return { ...s, autoSync: !!d.v };
    case 'informarOcorrencias': return { ...s, ds: { ...ds, ocorrenciasSup: { ...ds.ocorrenciasSup, [d.equipeId]: { ...(ds.ocorrenciasSup[d.equipeId] ?? {}), [d.comp]: d.pct } } }, auditoria: aud('Ocorrências informadas', `${d.equipeId} · ${d.comp}: ${(d.pct * 100).toFixed(1)}% no prazo`) };
    case 'contestar': return { ...s, contestacoes: [...(s.contestacoes ?? []), { id: e.uid, comp: d.comp, chave: d.chave, lancId: d.lancId, profId: d.profId, autor: e.autor ?? '', texto: d.texto, data: d.data ?? e.ts, status: 'aberta' }], auditoria: aud('Contestação', `${d.chave}: ${d.texto}`) };
    case 'responderContestacao': return { ...s, contestacoes: (s.contestacoes ?? []).map(c => c.id === d.id ? { ...c, status: d.status, resposta: d.resposta, respondidoPor: e.autor ?? '' } : c), auditoria: aud('Contestação respondida', `${d.status}: ${d.resposta}`) };
    case 'importar': return { ...s, ds: aplicarImportacao(ds, d.campo, d.chave, d.registros), auditoria: aud('Importação manual', `${d.nome}: ${d.registros.length} registro(s) do arquivo ${d.arquivo}${d.parte ? ` (parte ${d.parte})` : ''}`) };
    case 'confirmarPagamento': return { ...s, rhPagos: [...new Set([...(s.rhPagos ?? []), d.comp])], auditoria: aud('Pagamento confirmado pelo RH', d.comp) };
    case 'ajuste': return { ...s, ajustes: [...(s.ajustes ?? []), { id: e.uid, comp: d.comp, profId: d.profId, equipeId: d.equipeId, modulo: d.modulo, valor: d.valor, motivo: d.motivo, autor: e.autor ?? '', data: d.data ?? e.ts, ref: d.ref }], auditoria: aud('Ajuste lançado', `${d.profId} · ${d.comp}: ${d.valor} (${d.motivo})`) };
    case 'completar': {
      // Dado completado pelo administrador (tela "Dados a completar"). valor null remove.
      const area = d.area as 'carteira' | 'equipeRev' | 'metasRev' | 'equipeLic' | 'dsr';
      const man = { ...(ds.manual ?? {}) } as any;
      if (area === 'dsr') {
        const [loc, comp] = String(d.chave).split('|');
        const t = { ...(man.dsr ?? {}) }; const m = { ...(t[loc] ?? {}) };
        if (d.valor == null) delete m[comp]; else m[comp] = Number(d.valor);
        t[loc] = m; man.dsr = t;
      } else {
        const t = { ...(man[area] ?? {}) };
        if (d.valor == null) delete t[d.chave]; else t[d.chave] = { ...d.valor, autor: e.autor, data: e.ts };
        man[area] = t;
      }
      const rot = { carteira: 'Carteira (Representante 2)', equipeRev: 'Equipe da Revenda', metasRev: 'Metas e margem da Revenda', equipeLic: 'Equipe de Licitações', dsr: 'DSR da localidade' }[area] ?? area;
      return { ...s, ds: { ...ds, manual: man }, auditoria: aud('Dado completado pelo administrador', `${rot} · ${d.chave}: ${d.valor == null ? 'removido' : (typeof d.valor === 'object' ? (d.valor.codRep2 ?? d.valor.nome ?? 'informado') : d.valor)}`) };
    }
    default: return s;
  }
}

function reconstruir(evs: Evento[]): Estado {
  const ord = [...evs].sort((a, b) => a.ts.localeCompare(b.ts) || a.uid.localeCompare(b.uid));
  return ord.reduce(aplicar, estadoInicial());
}

/** Esconde os módulos que ainda não foram iniciados (nesta fase, o Pós-Vendas). */
export function filtrarModulos(ds: Dataset): Dataset {
  if (MODULOS_ATIVOS.includes('PV')) return ds;
  const pv = ds.profissionais.filter(p => p.modulo === 'PV');
  const ids = new Set(pv.map(p => p.id)), sf = new Set(pv.map(p => p.codSF)), tv = new Set(pv.map(p => p.codTotvs));
  return {
    ...ds,
    profissionais: ds.profissionais.filter(p => !ids.has(p.id)),
    equipes: ds.equipes.filter(e => e.modulo !== 'PV'),
    oportunidades: ds.oportunidades.filter(o => !sf.has(o.ownerSF)),
    ocorrencias: ds.ocorrencias.filter(o => !sf.has(o.ownerSF)),
    os: ds.os.filter(o => !tv.has(o.codRepres)),
    representantes: ds.representantes.filter(r => !tv.has(r.cod)),
    faturamento: ds.faturamento.filter(f => !tv.has(f.codRepres)),
  };
}

export interface SyncState { rodando: boolean; log: string[]; fonte?: string }

interface Ctx {
  st: Estado; user: Profissional | null;
  comp: string; setComp: (c: string) => void; comps: string[];
  per: Periodo; setTipoPeriodo: (t: TipoPeriodo) => void; setCustom: (ini: string, fim: string) => void;
  periodo: Record<string, ResultadoCompetencia>; versaoDe: (c: string) => RegraVersao;
  login: (email: string, senha: string) => Promise<string | null>; logout: () => void;
  sync: SyncState; sincronizar: (motivo?: string) => Promise<void>; setAutoSync: (v: boolean) => void; pendentesSync: number;
  criarConta: (c: Omit<SFConta, 'id' | 'codTotvs'>) => SFConta;
  criarCaptacao: (c: Omit<SFCaptacao, 'id' | 'sync' | 'criadoEm' | 'nf' | 'dataNf'> & { comNF: boolean }) => SFCaptacao;
  assinarContrato: (id: string) => void; informarNF: (id: string) => void;
  criarOS: (o: Omit<TotvsOS, 'nr' | 'sync' | 'situacao' | 'dtConclusao'> & { concluir: boolean }) => TotvsOS;
  concluirOS: (nr: string) => void;
  criarOportunidade: (o: Omit<SFOportunidade, 'id' | 'sync' | 'proposta' | 'fechamento'>) => SFOportunidade;
  criarOcorrencia: (o: Omit<SFOcorrencia, 'id' | 'numero' | 'sync' | 'abertura' | 'conclusao'> & { concluir: boolean }) => SFOcorrencia;
  toggleRepresentante: (cod: string) => void;
  statusEquipe: (comp: string, eqId: string) => { status: StatusAprov; eventos: EventoAprov[]; alterado: boolean; total: number; bloqueados: number; valorAprovado: number | null };
  aprovar: (comp: string, eqId: string, obs: string) => string | null;
  devolver: (comp: string, eqId: string, obs: string) => string | null;
  reabrir: (comp: string, eqId: string, obs: string) => void;
  podeAprovar: (comp: string, eq: Equipe) => boolean;
  salvarRegra: (params: Params, vigencia: string, motivo: string) => void;
  enviarRH: (comp: string) => void; reiniciar: () => void;
  informarOcorrencias: (comp: string, equipeId: string, pct: number) => void;
  contestar: (l: Lancamento, texto: string) => void;
  responderContestacao: (id: string, status: 'aceita' | 'recusada', resposta: string) => void;
  confirmarPagamento: (comp: string) => void;
  importar: (campo: string, chave: string, nome: string, arquivo: string, registros: any[]) => void;
  completar: (area: 'carteira' | 'equipeRev' | 'metasRev' | 'equipeLic' | 'dsr', chave: string, valor: any) => void;
  fotos: Foto[]; datasetDaFoto: (f: Foto) => Promise<{ ds: Dataset; texto: string }>;
  lancarAjuste: (a: { comp: string; profId: string; valor: number; motivo: string; ref?: string }) => void;
  toasts: Toast[]; toast: (t: string, tipo?: Toast['tipo'], sub?: string) => void;
  memoria: Lancamento | null; abrirMemoria: (l: Lancamento | null) => void;
  nav: string; ir: (r: string) => void;
  escopo: { profIds: Set<string>; equipeIds: Set<string>; tudo: boolean };
  conexao: 'carregando' | 'local' | 'aovivo'; sala: string; pulso: number;
  rota: string; q: (k: string) => string | null; irDia: (dia: string, destino?: string) => void;
}

const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const sala = useMemo(salaAtual, []);
  const [stCompleto, setSt] = useState<Estado>(estadoInicial);
  const st = useMemo(() => ({ ...stCompleto, ds: filtrarModulos(stCompleto.ds) }), [stCompleto]);
  const [conexao, setConexao] = useState<Ctx['conexao']>('carregando');
  const transp = useRef<Transporte | null>(null);
  const pendentes = useRef<Evento[]>([]);
  const vistos = useRef(new Set<string>());
  const eventos = useRef<Evento[]>([]);
  // Com a API, quem é o usuário vem da sessão do servidor (cookie HttpOnly), nunca do navegador.
  const [userId, setUserId] = useState<string | null>(() => { if (CONFIG.fonte === 'api') return SESSAO_API; try { return sessionStorage.getItem(SESSAO); } catch { return null; } });
  const [tipoPer, setTipoPer] = useState<TipoPeriodo>('mes');
  const [compBase, setCompBase] = useState(COMP_ATUAL);
  const [custom, setCustomSt] = useState<[string, string]>([`${COMP_ATUAL}-01`, HOJE]);
  const [sync, setSync] = useState<SyncState>({ rodando: false, log: [] });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [memoria, abrirMemoria] = useState<Lancamento | null>(null);
  const [nav, setNav] = useState(() => (typeof location !== 'undefined' && location.hash.slice(1)) || 'painel');
  const [pulso, setPulso] = useState(0);
  const stRef = useRef(st); stRef.current = st;

  const toast = useCallback((texto: string, tipo: Toast['tipo'] = 'ok', sub?: string) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t.slice(-3), { id, texto, tipo, sub }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), tipo === 'dinheiro' ? 6500 : 4200);
  }, []);

  // ---- conexão e eventos ----
  const receber = useCallback((e: Evento, remoto: boolean) => {
    if (e.tipo === 'reset') { vistos.current.clear(); eventos.current = []; setSt(estadoInicial()); if (remoto) toast('A demonstração foi reiniciada', 'info'); return; }
    if (vistos.current.has(e.uid)) return;
    vistos.current.add(e.uid);
    eventos.current.push(e);
    setSt(s => aplicar(s, e));
    if (remoto) setPulso(p => p + 1);
  }, [toast]);

  useEffect(() => {
    let desliga = () => {};
    if (CONFIG.fonte === 'api' && !SESSAO_API) return; // sem sessão não há o que sincronizar
    (async () => {
      const t = (await transporteApi(sala)) ?? (await transporteSupabase(sala)) ?? transporteLocal(sala);
      transp.current = t;
      // eventos criados antes da conexão ficar pronta são enviados agora (não se perdem)
      for (const e of pendentes.current.splice(0)) await t.publicar(e);
      const evs = await t.carregar();
      evs.forEach(e => vistos.current.add(e.uid));
      eventos.current = evs;
      setSt(reconstruir(evs));
      desliga = t.assinar(e => receber(e, true));
      setConexao(t.modo);
    })();
    return () => desliga();
  }, [sala, receber]);

  const publicar = useCallback((tipo: string, dados: any) => {
    const e: Evento = { uid: novoUid(), ts: new Date().toISOString(), tipo, dados: { ...dados, data: dados.data ?? agoraISO() }, autor: userIdRef.current };
    receber(e, false);
    if (transp.current) transp.current.publicar(e); else pendentes.current.push(e);
  }, [receber]);
  const userIdRef = useRef(userId); userIdRef.current = userId;

  useEffect(() => { const f = () => setNav(location.hash.slice(1) || 'painel'); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const ir = useCallback((r: string) => { location.hash = r; setNav(r); window.scrollTo({ top: 0 }); }, []);

  const user = useMemo(() => st.ds.profissionais.find(p => p.id === userId) ?? null, [st.ds.profissionais, userId]);
  const versaoDe = useCallback((c: string) => paramsDaCompetencia(st.versoes, c), [st.versoes]);
  const periodo = useMemo(() => aplicarAjustes(calcularPeriodo(st.ds, versaoDe, compsAtuais()), st.ajustes ?? []), [st.ds, versaoDe, st.ajustes]);

  // ---- período ----
  const per: Periodo = useMemo(() => {
    const t = tipoPer;
    if (t === 'dia') return { tipo: t, ini: HOJE, fim: HOJE, comps: [COMP_ATUAL], oficial: false, rotulo: `Hoje, ${HOJE.split('-').reverse().join('/')}` };
    if (t === '7d') { const ini = somaDias(HOJE, -6); return { tipo: t, ini, fim: HOJE, comps: [...new Set([ini.slice(0, 7), COMP_ATUAL])], oficial: false, rotulo: `Últimos 7 dias (${ini.slice(8)}/${ini.slice(5, 7)} a ${HOJE.slice(8)}/${HOJE.slice(5, 7)})` }; }
    if (t === 'mes') return { tipo: t, ini: `${compBase}-01`, fim: fimDoMes(compBase), comps: [compBase], oficial: true, rotulo: nomeComp(compBase, true) };
    if (t === 'tri') { const cs = compsAtuais().filter(c => trimestreDe(c) === trimestreDe(compBase)); return { tipo: t, ini: `${cs[0]}-01`, fim: fimDoMes(cs[cs.length - 1]), comps: cs, oficial: true, rotulo: `${trimestreDe(compBase).slice(-1)}º trimestre de ${compBase.slice(0, 4)}` }; }
    if (t === 'ano') { const cs = compsAtuais().filter(c => c.slice(0, 4) === compBase.slice(0, 4)); return { tipo: t, ini: `${cs[0]}-01`, fim: fimDoMes(cs[cs.length - 1]), comps: cs, oficial: true, rotulo: `Ano de ${compBase.slice(0, 4)}` }; }
    if (t === 'tudo') return { tipo: t, ini: `${compsAtuais()[0]}-01`, fim: fimDoMes(COMP_ATUAL), comps: compsAtuais(), oficial: true, rotulo: `Todo o período (${nomeComp(compsAtuais()[0])} a ${nomeComp(COMP_ATUAL)})` };
    const [ini, fim] = custom[0] <= custom[1] ? custom : [custom[1], custom[0]];
    return { tipo: t, ini, fim, comps: compsAtuais().filter(c => c >= ini.slice(0, 7) && c <= fim.slice(0, 7)), oficial: false, rotulo: `${ini.split('-').reverse().join('/')} a ${fim.split('-').reverse().join('/')}` };
  }, [tipoPer, compBase, custom]);
  const comp = per.comps[per.comps.length - 1] ?? COMP_ATUAL;

  // ---- avisos ao vivo para o usuário logado ----
  const meusIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!user) { meusIds.current = null; return; }
    const atuais = periodo[COMP_ATUAL].lancamentos.filter(l => l.profId === user.id && l.valor > 0 && l.classificacao !== 'bloqueado' && !['dsr', 'premio_meta', 'comissao_equipe', 'lucro_bruto'].includes(l.tipo));
    const ids = new Set(atuais.map(l => l.chave + l.parcela));
    if (meusIds.current) {
      for (const l of atuais) if (!meusIds.current.has(l.chave + l.parcela)) toast(`+ ${l.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · ${l.categoria}`, 'dinheiro', l.clienteNome ? `Nova comissão: ${l.clienteNome}` : 'Nova comissão');
    }
    meusIds.current = ids;
  }, [periodo, user, toast]);

  const login = async (email: string, senha: string): Promise<string | null> => {
    if (CONFIG.login === 'api') {
      try {
        const r = await fetch(api('/login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ usuario: email.trim(), senha }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.profId) return j.erro ?? 'Usuário ou senha inválidos';
        // Sessão aberta no servidor: recarrega para baixar os dados com a sessão.
        history.replaceState(null, '', location.pathname + '#painel'); location.reload(); return null;
      } catch { return 'Não foi possível falar com o servidor de login'; }
    }
    // Tolerante ao celular: maiúsculas, espaços, corretor ("demo.teste"), só a parte antes do @ ou a matrícula
    const t = email.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
    const local = t.split('@')[0];
    const p = st.ds.profissionais.find(x => x.email.toLowerCase() === t)
      ?? st.ds.profissionais.find(x => x.email.toLowerCase().split('@')[0] === local)
      ?? st.ds.profissionais.find(x => x.matricula === t);
    if (!p) {
      const oculto = stCompleto.ds.profissionais.find(x => x.email.toLowerCase().split('@')[0] === local);
      return oculto ? 'Este usuário é do Pós-Vendas, que ainda não foi liberado nesta fase' : 'Usuário não encontrado. Confira o e-mail na planilha de acessos';
    }
    if (senha.trim().toLowerCase().replace(/\s+/g, '') !== SENHA_DEMO) return 'Senha incorreta';
    if (p.desligado) return 'Usuário desligado: acesso bloqueado';
    setUserId(p.id); try { sessionStorage.setItem(SESSAO, p.id); } catch { /* */ }
    ir('painel');
    return null;
  };
  const logout = () => {
    setUserId(null); try { sessionStorage.removeItem(SESSAO); } catch { /* */ }
    // Com a API, encerra a sessão no servidor e recarrega para tirar os dados da memória do navegador.
    if (CONFIG.fonte === 'api') fetch(api('/sair'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: '{}' }).catch(() => {}).finally(() => location.reload());
  };
  // Volta do login da Microsoft: a sessão já veio do servidor (SESSAO_API); só limpa o endereço.
  useEffect(() => {
    if (CONFIG.fonte === 'api' && SESSAO_API && location.search) { try { history.replaceState(null, '', location.pathname + '#painel'); } catch { /* */ } }
  }, []);
  // O servidor recusou um evento: avisa e recarrega para mostrar o estado verdadeiro.
  useEffect(() => {
    const f = (e: Event) => { toast(String((e as CustomEvent).detail), 'erro'); setTimeout(() => location.reload(), 2500); };
    window.addEventListener('cgp-recusado', f);
    return () => window.removeEventListener('cgp-recusado', f);
  }, [toast]);

  const pendentesSync = useMemo(() => {
    const d = st.ds;
    return d.captacoes.filter(x => !x.sync).length + d.os.filter(x => !x.sync).length + d.oportunidades.filter(x => !x.sync).length + d.ocorrencias.filter(x => !x.sync).length;
  }, [st.ds]);

  const sincronizar = useCallback(async (motivo = 'manual') => {
    if (sync.rodando) return;
    const d = stRef.current.ds;
    const nSF = d.captacoes.filter(x => !x.sync).length + d.oportunidades.filter(x => !x.sync).length + d.ocorrencias.filter(x => !x.sync).length;
    const nTV = d.os.filter(x => !x.sync).length;
    const novos = d.captacoes.filter(x => !x.sync);
    const dup = novos.filter(c => d.captacoes.some(o => o.id !== c.id && o.contaId === c.contaId && o.recipiente === c.recipiente && o.novaCaptacao === c.novaCaptacao && o.sync)).length;
    const passos = [
      'Salesforce (simulado): autenticado com usuário de integração somente leitura',
      `Lendo contas, captações, oportunidades e ocorrências novas… ${nSF} registro(s)`,
      'TOTVS Datasul (simulado): ESOS0301, ESOS0306, ESCD0114',
      `Lendo ordens de serviço e representantes alterados… ${nTV} OS`,
      `Cruzando Salesforce × TOTVS por cliente, endereço e recipiente… ${dup} duplicado(s)`,
      'Motor de cálculo: aplicando regras vigentes e conferindo o livro de comissões',
    ];
    setSync({ rodando: true, log: [], fonte: motivo });
    for (const p of passos) { setSync(s => ({ ...s, log: [...s.log, p] })); await new Promise(r => setTimeout(r, motivo === 'auto' ? 180 : 420)); }
    const ini = agoraISO();
    publicar('sincronizar', { modo: motivo,
      cargas: [
        { id: `C-${novoUid().slice(0, 8)}-SF`, fonte: 'Salesforce', inicio: ini, fim: ini, status: dup ? 'Concluída com alertas' : 'Concluída', lidos: nSF, importados: nSF - dup, erros: 0, duplicados: dup, divergencias: 0, detalhe: motivo === 'auto' ? 'Automática, logo após o registro' : 'Sincronização manual' },
        { id: `C-${novoUid().slice(0, 8)}-TV`, fonte: 'TOTVS', inicio: ini, fim: ini, status: 'Concluída', lidos: nTV, importados: nTV, erros: 0, duplicados: 0, divergencias: 0, detalhe: motivo === 'auto' ? 'Automática, logo após o registro' : 'Sincronização manual' },
      ],
    });
    setSync(s => ({ ...s, log: [...s.log, `Concluído: ${nSF + nTV} registro(s). Todos os painéis foram atualizados.`], rodando: false }));
    if (motivo !== 'auto') toast(nSF + nTV ? `Sincronização concluída: ${nSF + nTV} registro(s) novo(s)` : 'Sincronização concluída: nenhum registro novo');
  }, [sync.rodando, toast, publicar]);

  const autoRef = useRef<number | null>(null);
  const agendaAuto = () => {
    if (!stRef.current.autoSync) return;
    if (autoRef.current) clearTimeout(autoRef.current);
    autoRef.current = window.setTimeout(() => { sincronizar('auto'); }, 900);
  };
  const sufixo = () => novoUid().replace(/-/g, '').slice(0, 6).toUpperCase();

  const criarConta: Ctx['criarConta'] = (c) => {
    const n = sufixo();
    const conta: SFConta = { ...c, id: `ACC-N${n}`, codTotvs: String(900000 + parseInt(n.slice(0, 5), 16) % 99999) };
    publicar('criarConta', { conta });
    return conta;
  };
  const criarCaptacao: Ctx['criarCaptacao'] = ({ comNF, ...c }) => {
    const n = sufixo();
    const cap: SFCaptacao = { ...c, id: `CAP-N${n}`, nf: comNF ? String(990000 + parseInt(n.slice(0, 4), 16) % 9999) : null, dataNf: comNF ? HOJE : null, criadoEm: HOJE, dataAssinatura: c.assinado ? HOJE : null, sync: false };
    publicar('criarCaptacao', { cap });
    toast('Captação registrada no Salesforce (simulado)', 'info'); agendaAuto();
    return cap;
  };
  const assinarContrato = (id: string) => { publicar('assinarContrato', { id }); toast('Contrato marcado como assinado', 'info'); agendaAuto(); };
  const informarNF = (id: string) => { publicar('informarNF', { id, nf: String(995000 + Math.floor(Math.random() * 999)) }); toast('Nota fiscal informada no Salesforce (simulado)', 'info'); agendaAuto(); };
  const criarOS: Ctx['criarOS'] = ({ concluir, ...o }) => {
    const os: TotvsOS = { ...o, nr: String(5900000 + parseInt(sufixo().slice(0, 5), 16) % 99999), situacao: concluir ? 'Atendida' : 'Aberta', dtConclusao: concluir ? HOJE : null, sync: false };
    publicar('criarOS', { os });
    toast(`OS ${os.nr} ${concluir ? 'concluída' : 'aberta'} no TOTVS (simulado)`, 'info'); agendaAuto();
    return os;
  };
  const concluirOS = (nr: string) => { publicar('concluirOS', { nr }); toast(`OS ${nr} concluída no TOTVS (simulado)`, 'info'); agendaAuto(); };
  const criarOportunidade: Ctx['criarOportunidade'] = (o) => {
    const n = sufixo();
    const op: SFOportunidade = { ...o, id: `OPP-N${n}`, proposta: `PROP-N${n}`, fechamento: HOJE, sync: false };
    publicar('criarOportunidade', { op });
    toast('Oportunidade ganha registrada no Salesforce (simulado)', 'info'); agendaAuto();
    return op;
  };
  const criarOcorrencia: Ctx['criarOcorrencia'] = ({ concluir, ...o }) => {
    const n = sufixo();
    const oc: SFOcorrencia = { ...o, id: `OC-N${n}`, numero: String(3900000 + parseInt(n.slice(0, 5), 16) % 99999), abertura: HOJE, conclusao: concluir ? HOJE : null, sync: false };
    publicar('criarOcorrencia', { oc });
    toast(`Ocorrência ${oc.numero} registrada no Salesforce (simulado)`, 'info'); agendaAuto();
    return oc;
  };
  const toggleRepresentante = (cod: string) => publicar('toggleRepresentante', { cod });

  const statusEquipe: Ctx['statusEquipe'] = (c, eqId) => {
    const eventosA = st.aprovacoes[`${c}|${eqId}`] ?? [];
    const r = periodo[c];
    const total = r2(r.resultados.filter(x => x.equipeId === eqId).reduce((s, x) => s + x.total, 0));
    const bloqueados = r.lancamentos.filter(l => l.equipeId === eqId && l.classificacao === 'bloqueado' && !l.motivos.some(m => /Já pago|já gerou|duplicad/i.test(m))).length;
    const ult = eventosA[eventosA.length - 1];
    let status: StatusAprov = 'aguardando_supervisor';
    if (ult?.etapa === 'supervisor') status = 'aguardando_regional';
    if (ult?.etapa === 'regional') status = 'aguardando_geral';
    if (ult?.etapa === 'geral') status = 'aprovado';
    if (ult?.etapa === 'devolucao') status = 'devolvido';
    const validas = eventosA.filter(e => e.etapa !== 'devolucao' && e.etapa !== 'reabertura');
    const valorAprovado = validas.length ? validas[validas.length - 1].valor : null;
    const alterado = valorAprovado != null && Math.abs(valorAprovado - total) > 0.009 && status !== 'devolvido' && ult?.etapa !== 'reabertura';
    if (alterado && status !== 'aprovado') status = 'aguardando_supervisor';
    if ((status === 'aguardando_supervisor' || status === 'devolvido') && bloqueados > 0 && c === COMP_ATUAL) status = 'bloqueado';
    if (sync.rodando && c === COMP_ATUAL && status !== 'aprovado') status = 'em_processamento';
    return { status, eventos: eventosA, alterado, total, bloqueados, valorAprovado };
  };
  const podeAprovar: Ctx['podeAprovar'] = (c, eq) => {
    if (!user) return false;
    const s = statusEquipe(c, eq.id).status;
    if (user.cargo === 'supervisor') return eq.supervisorId === user.id && (s === 'aguardando_supervisor' || s === 'devolvido');
    if (user.cargo === 'regional') return eq.regionalId === user.regionalId && s === 'aguardando_regional';
    if (user.cargo === 'gg') return eq.modulo === user.modulo && s === 'aguardando_geral';
    return false;
  };
  const aprovar: Ctx['aprovar'] = (c, eqId, obs) => {
    const eq = st.ds.equipes.find(e => e.id === eqId)!;
    const s = statusEquipe(c, eqId);
    if (s.status === 'bloqueado') return 'Há lançamentos bloqueados: resolva as exceções antes de aprovar';
    if (!podeAprovar(c, eq)) return 'Você não pode aprovar esta etapa';
    const etapa: Etapa = user!.cargo === 'supervisor' ? 'supervisor' : user!.cargo === 'regional' ? 'regional' : 'geral';
    publicar('aprovacao', { chave: `${c}|${eqId}`, evento: { etapa, userId: user!.id, data: agoraISO(), valor: s.total, obs } });
    toast(etapa === 'geral' ? `${eq.nome}: fechamento aprovado e congelado` : `${eq.nome}: aprovado e enviado para a próxima etapa`);
    return null;
  };
  const devolver: Ctx['devolver'] = (c, eqId, obs) => {
    const eq = st.ds.equipes.find(e => e.id === eqId)!;
    if (!obs.trim()) return 'Informe o motivo da devolução';
    if (!(user?.cargo === 'regional' || user?.cargo === 'gg')) return 'Somente gerentes devolvem para correção';
    publicar('aprovacao', { chave: `${c}|${eqId}`, evento: { etapa: 'devolucao', userId: user!.id, data: agoraISO(), valor: statusEquipe(c, eqId).total, obs } });
    toast(`${eq.nome}: devolvido para correção`, 'info');
    return null;
  };
  const reabrir: Ctx['reabrir'] = (c, eqId, obs) => {
    publicar('aprovacao', { chave: `${c}|${eqId}`, evento: { etapa: 'reabertura', userId: user!.id, data: agoraISO(), valor: statusEquipe(c, eqId).total, obs } });
    toast('Competência reaberta formalmente; nova versão do fechamento registrada', 'info');
  };
  const salvarRegra: Ctx['salvarRegra'] = (params, vigencia, motivo) => {
    const v: RegraVersao = { id: `v${st.versoes.length + 1}`, vigenciaInicio: vigencia, params, autor: user?.nome ?? 'Administrador', motivo, criadoEm: agoraISO() };
    publicar('regra', { versao: v });
    toast(`Regras versão ${v.id} publicadas, vigentes a partir de ${vigencia.split('-').reverse().join('/')}`);
  };
  const enviarRH = (c: string) => publicar('rh', { comp: c });
  // Fotos das cargas: no simulador, cada sincronização; com a API, cada leitura registrada pelo servidor (com hash).
  const [fotosApi, setFotosApi] = useState<Foto[]>([]);
  useEffect(() => {
    if (CONFIG.fonte !== 'api' || user?.cargo !== 'admin') return;
    fetch(api('/cargas'), { credentials: 'include', cache: 'no-store' }).then(r => r.ok ? r.json() : []).then((l: any[]) => setFotosApi(l.map(x => ({ id: String(x.id), data: new Date(x.lida_em).toISOString(), origem: 'Leitura do banco', registros: Number(x.linhas), hash: x.hash })))).catch(() => {});
  }, [pulso]);
  const fotos = useMemo<Foto[]>(() => {
    if (CONFIG.fonte === 'api') return fotosApi;
    const evs = eventos.current;
    const ini = evs.map(e => e.tipo).lastIndexOf('reset') + 1;
    const out: Foto[] = [{ id: 'inicial', data: `${HOJE}T06:00:00`, origem: 'Carga inicial', pos: ini }];
    evs.forEach((e, i) => { if (i >= ini && e.tipo === 'sincronizar') out.push({ id: e.uid, data: e.dados?.data ?? e.ts, origem: e.dados?.modo === 'auto' ? 'Sincronização automática' : 'Sincronização', pos: i + 1 }); });
    return out.reverse();
  }, [st, fotosApi]); // eslint-disable-line
  const datasetDaFoto = useCallback(async (f: Foto) => {
    if (CONFIG.fonte === 'api') {
      const r = await fetch(api(`/cargas/${f.id}`), { credentials: 'include', cache: 'no-store' });
      if (!r.ok) throw new Error(`A API respondeu ${r.status}`);
      const texto = await r.text();
      return { ds: JSON.parse(texto) as Dataset, texto };
    }
    const evs = eventos.current; const ini = evs.map(e => e.tipo).lastIndexOf('reset') + 1;
    const ds = reconstruir(evs.slice(ini, f.pos ?? 0)).ds;
    return { ds, texto: JSON.stringify(ds) };
  }, []);
  const informarOcorrencias = (comp: string, equipeId: string, pct: number) => publicar('informarOcorrencias', { comp, equipeId, pct });
  const contestar = (l: Lancamento, texto: string) => publicar('contestar', { comp: l.comp, chave: l.chave, lancId: l.id, profId: l.profId, texto });
  const responderContestacao = (id: string, status: 'aceita' | 'recusada', resposta: string) => publicar('responderContestacao', { id, status, resposta });
  const confirmarPagamento = (c: string) => publicar('confirmarPagamento', { comp: c });
  // Em partes de 40 registros: cada evento fica pequeno o bastante para a sincronização ao vivo
  const completar = (area: 'carteira' | 'equipeRev' | 'metasRev' | 'equipeLic' | 'dsr', chave: string, valor: any) => publicar('completar', { area, chave, valor });
  const importar = (campo: string, chave: string, nome: string, arquivo: string, registros: any[]) => {
    const partes = Math.ceil(registros.length / 40);
    for (let i = 0; i < partes; i++) publicar('importar', { campo, chave, nome, arquivo, registros: registros.slice(i * 40, i * 40 + 40), parte: partes > 1 ? `${i + 1}/${partes}` : undefined });
  };
  const lancarAjuste = (a: { comp: string; profId: string; valor: number; motivo: string; ref?: string }) => {
    const p = st.ds.profissionais.find(x => x.id === a.profId);
    publicar('ajuste', { ...a, equipeId: p?.equipeId ?? 'sem-equipe', modulo: p?.modulo ?? 'COM' });
  };
  const setAutoSync = (v: boolean) => publicar('autoSync', { v });
  const reiniciar = async () => {
    await transp.current?.limpar();
    const e: Evento = { uid: novoUid(), ts: new Date().toISOString(), tipo: 'reset', dados: {}, autor: userId };
    receber(e, false);
    transp.current?.publicar(e);
    toast('Demonstração reiniciada: dados fictícios restaurados', 'info');
  };

  const escopo = useMemo(() => {
    const profIds = new Set<string>(), equipeIds = new Set<string>();
    const ds = st.ds;
    if (!user) return { profIds, equipeIds, tudo: false };
    const addEq = (e: Equipe) => { equipeIds.add(e.id); profIds.add(e.supervisorId); ds.profissionais.filter(p => p.equipeId === e.id).forEach(p => profIds.add(p.id)); };
    if (user.cargo === 'presidente' || user.cargo === 'admin') { ds.equipes.forEach(addEq); return { profIds, equipeIds, tudo: true }; }
    if (user.cargo === 'gg') ds.equipes.filter(e => e.modulo === user.modulo).forEach(addEq);
    if (user.cargo === 'regional') ds.equipes.filter(e => e.regionalId === user.regionalId).forEach(addEq);
    if (user.cargo === 'supervisor') ds.equipes.filter(e => e.supervisorId === user.id).forEach(addEq);
    if (user.cargo === 'consultor') { profIds.add(user.id); if (user.equipeId) equipeIds.add(user.equipeId); }
    return { profIds, equipeIds, tudo: false };
  }, [user, st.ds]);

  const value: Ctx = {
    st, user, comp, setComp: (c: string) => { setCompBase(c); setTipoPer('mes'); }, comps: compsAtuais(),
    per, setTipoPeriodo: (t) => setTipoPer(t), setCustom: (ini, fim) => { setCustomSt([ini, fim]); setTipoPer('custom'); },
    periodo, versaoDe, login, logout, sync, sincronizar, setAutoSync, pendentesSync,
    criarConta, criarCaptacao, assinarContrato, informarNF, criarOS, concluirOS, criarOportunidade, criarOcorrencia, toggleRepresentante,
    statusEquipe, aprovar, devolver, reabrir, podeAprovar, salvarRegra, enviarRH, reiniciar, informarOcorrencias, contestar, responderContestacao, confirmarPagamento, lancarAjuste, importar, completar, fotos, datasetDaFoto, toasts, toast, memoria, abrirMemoria,
    nav, ir, escopo, conexao, sala, pulso,
    rota: nav.split('?')[0], q: (k: string) => new URLSearchParams(nav.split('?')[1] ?? '').get(k),
    irDia: (dia: string, destino = 'comissoes') => { setCustomSt([dia, dia]); setTipoPer('custom'); ir(destino); },
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}

export { HOJE, COMP_ATUAL };
