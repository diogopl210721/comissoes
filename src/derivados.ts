import type { Dataset, Lancamento, Profissional, ResultadoCompetencia, ResultadoProf } from './engine/types';
import { r2 } from './engine/calendario';

export function nomeProf(ds: Dataset, id: string) {
  if (id.startsWith('sem-id:')) return `Não identificado (${id.slice(7)})`;
  return ds.profissionais.find(p => p.id === id)?.nome ?? id;
}
export function prof(ds: Dataset, id: string): Profissional | undefined { return ds.profissionais.find(p => p.id === id); }
export function nomeBase(ds: Dataset, id?: string) { return ds.bases.find(b => b.id === id)?.nome ?? '—'; }
export function nomeEquipe(ds: Dataset, id?: string) { return ds.equipes.find(e => e.id === id)?.nome ?? '—'; }
export function nomeRegional(ds: Dataset, id?: string) { return ds.regionais.find(r => r.id === id)?.nome ?? '—'; }

export function totalComp(r: ResultadoCompetencia, filtro?: (x: ResultadoProf) => boolean) {
  return r2(r.resultados.filter(x => !filtro || filtro(x)).reduce((s, x) => s + x.total, 0));
}
export function kgComp(r: ResultadoCompetencia, filtro?: (x: ResultadoProf) => boolean) {
  return r.resultados.filter(x => x.modulo === 'COM' && !x.supervisor && (!filtro || filtro(x))).reduce((s, x) => s + (x.kgRanking ?? 0), 0);
}
export function lbComp(r: ResultadoCompetencia, filtro?: (x: ResultadoProf) => boolean) {
  return r.resultados.filter(x => x.modulo === 'PV' && (!filtro || filtro(x))).reduce((s, x) => s + (x.lucroBruto ?? 0), 0);
}
export function baseDaEquipe(ds: Dataset, equipeId: string) { return ds.equipes.find(e => e.id === equipeId)?.baseId; }
export function baseDoResultado(ds: Dataset, x: ResultadoProf) {
  return ds.profissionais.find(p => p.id === x.profId)?.baseId ?? baseDaEquipe(ds, x.equipeId);
}
export function regionalDoResultado(ds: Dataset, x: ResultadoProf) {
  return ds.equipes.find(e => e.id === x.equipeId)?.regionalId;
}
export function lancsVisiveis(ls: Lancamento[], escopo: { profIds: Set<string>; equipeIds: Set<string>; tudo: boolean }) {
  return ls.filter(l => escopo.tudo || escopo.profIds.has(l.profId) || (l.profId.startsWith('sem-id') && escopo.equipeIds.has(l.equipeId)));
}
export const ehSupervisor = (ds: Dataset, profId: string) => ds.profissionais.find(p => p.id === profId)?.cargo === 'supervisor';

export const CORES_SERIE = ['#003E88', '#5B8DD6', '#EE1B24', '#0EA5A4', '#F59E0B', '#7C3AED', '#64748B', '#10B981'];

// ---------- Período ----------
import type { Periodo } from './store';
const MENSAIS = new Set(['premio_meta', 'premio_granel', 'dsr', 'comissao_equipe', 'bonus_ocorrencias', 'lucro_bruto']);

/** Lançamentos com data dentro do período (oficiais e de produção). */
export function lancsDoPeriodo(periodo: Record<string, ResultadoCompetencia>, per: Periodo): Lancamento[] {
  const out: Lancamento[] = [];
  for (const c of per.comps) for (const l of periodo[c]?.lancamentos ?? []) if (l.data >= per.ini && l.data <= per.fim) out.push(l);
  return out;
}
export function ehMensal(l: Lancamento) { return MENSAIS.has(l.tipo); }

export interface Resumo { total: number; com: number; pv: number; kg: number; capt: number; lb: number; lancs: number; bloq: number; aten: number }
/** Resumo do período: oficial (soma dos fechamentos mensais) ou produção (lançamentos por data). */
export function resumoPeriodo(periodo: Record<string, ResultadoCompetencia>, per: Periodo, noEscopo: (equipeId: string, profId: string) => boolean): Resumo {
  const ls = lancsDoPeriodo(periodo, per).filter(l => noEscopo(l.equipeId, l.profId));
  const val = ls.filter(l => l.classificacao !== 'bloqueado');
  const r: Resumo = { total: 0, com: 0, pv: 0, kg: 0, capt: 0, lb: 0, lancs: ls.length, bloq: ls.filter(l => l.classificacao === 'bloqueado').length, aten: ls.filter(l => l.classificacao === 'atencao').length };
  if (per.oficial) {
    for (const c of per.comps) for (const x of periodo[c].resultados) {
      if (!noEscopo(x.equipeId, x.profId)) continue;
      r.total += x.total; if (x.modulo === 'COM') r.com += x.total; else r.pv += x.total;
      if (x.modulo === 'COM' && !x.supervisor) { r.kg += x.kgRanking ?? 0; r.capt += x.captacoes ?? 0; }
      if (x.modulo === 'PV') r.lb += x.lucroBruto ?? 0;
    }
  } else {
    for (const l of val) {
      if (ehMensal(l)) continue;
      r.total += l.valor; if (l.modulo === 'COM') r.com += l.valor; else r.pv += l.valor;
      if (l.tipo === 'captacao') { r.kg += l.kgRanking ?? 0; if (l.situacao === 'Captação Completa' || l.situacao === 'Captação c/ Pendência') r.capt++; }
    }
  }
  r.total = r2(r.total); r.com = r2(r.com); r.pv = r2(r.pv);
  return r;
}
/** Produção diária (lançamentos por data, sem os mensais). */
export function porDia(ls: Lancamento[]) {
  const m: Record<string, number> = {};
  for (const l of ls) if (l.classificacao !== 'bloqueado' && !ehMensal(l)) m[l.data] = r2((m[l.data] ?? 0) + l.valor);
  return m;
}
