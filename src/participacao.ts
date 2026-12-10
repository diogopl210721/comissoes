import { equipeRevendaBase } from './engine/revenda';
import type { Dataset, Profissional } from './engine/types';

/** Bases da Revenda em que a pessoa logada está na equipe (pelo código do representante no TOTVS ou pela matrícula). */
export function participacaoRevenda(ds: Dataset, user: Profissional | null) {
  if (!user) return [] as { codEstabel: string; codRep: string }[];
  const bases = [...new Set((ds.vendasRevenda ?? []).map(l => l.codEstabel)), ...new Set((ds.revendaEquipe ?? []).map(e => e.codEstabel)), ...Object.values(ds.manual?.equipeRev ?? {}).map(e => e.codEstabel)];
  const out: { codEstabel: string; codRep: string }[] = [];
  for (const b of new Set(bases)) for (const e of equipeRevendaBase(ds, b)) {
    if ((user.codTotvs && e.codRep === user.codTotvs) || (user.matricula && e.matricula && e.matricula === user.matricula)) out.push({ codEstabel: b, codRep: e.codRep });
  }
  return out;
}


/** A pessoa logada está na equipe de Licitações (pela matrícula)? */
export function participaLicitacao(ds: Dataset, user: Profissional | null) {
  if (!user?.matricula) return false;
  return (ds.licitacaoEquipe ?? []).some(p => p.matricula === user.matricula && p.ativo !== false) || !!ds.manual?.equipeLic?.[user.matricula];
}
