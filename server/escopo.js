// Escopo de dados por perfil: o servidor entrega a cada pessoa SÓ o que ela pode ver.
// A tela já esconde o que não é do perfil, mas o que vale é o que sai daqui: sem este filtro,
// qualquer login veria pelo navegador as vendas, clientes e e-mails da empresa inteira.
//
//   admin, presidente, gerente geral ......... tudo
//   gerente regional ......................... as bases e equipes da própria regional
//   supervisor e consultor ................... a própria base (e as equipes que supervisiona)
//   Licitações ............................... só quem está na equipe de Licitações (ou gestor)
//
// Os registros de colegas da mesma base continuam indo porque entram no cálculo
// (média da equipe, posição na base, metas e faixas da Revenda). Dados pessoais de colegas
// (e-mail) não vão.

const TUDO = new Set(['admin', 'presidente', 'gg']);

export function escopoDataset(ds, quem) {
  if (!quem) return null;
  if (TUDO.has(quem.cargo)) return ds;

  const eqs = ds.equipes ?? [];
  let bases;
  if (quem.cargo === 'regional') {
    bases = new Set((ds.bases ?? []).filter(b => b.regionalId === quem.regionalId).map(b => b.id));
  } else {
    bases = new Set([quem.baseId].filter(Boolean));
    for (const e of eqs) if (e.supervisorId === quem.id || e.id === quem.equipeId) if (e.baseId) bases.add(e.baseId);
  }
  const equipes = new Set(eqs.filter(e =>
    (e.baseId && bases.has(e.baseId)) || e.supervisorId === quem.id || e.id === quem.equipeId ||
    (quem.cargo === 'regional' && e.regionalId === quem.regionalId)
  ).map(e => e.id));

  const profs = (ds.profissionais ?? []).filter(p => p.id === quem.id || (p.baseId && bases.has(p.baseId)) || (p.equipeId && equipes.has(p.equipeId))
    || eqs.some(e => equipes.has(e.id) && e.supervisorId === p.id));
  const ids = new Set(profs.map(p => p.id));
  const sf = new Set(profs.map(p => p.codSF).filter(Boolean));
  const totvs = new Set(profs.map(p => p.codTotvs).filter(Boolean));

  const captacoes = (ds.captacoes ?? []).filter(c => sf.has(c.vendedorSF));
  const oportunidades = (ds.oportunidades ?? []).filter(o => sf.has(o.ownerSF));
  const ocorrencias = (ds.ocorrencias ?? []).filter(o => sf.has(o.ownerSF));
  const contaIds = new Set([...captacoes, ...oportunidades, ...ocorrencias].map(x => x.contaId));
  const contas = (ds.contas ?? []).filter(c => contaIds.has(c.id) || (c.baseId && bases.has(c.baseId)));
  const clientes = new Set(contas.map(c => c.codTotvs).filter(Boolean));
  const doRep = x => totvs.has(x.codRepres) || clientes.has(x.codCliente);

  const naLic = !!quem.matricula && (ds.licitacaoEquipe ?? []).some(p => p.matricula === quem.matricula);
  const verLic = naLic || quem.cargo === 'regional';
  const porChave = (obj, ok) => Object.fromEntries(Object.entries(obj ?? {}).filter(([k]) => ok(k)));

  return {
    ...ds,
    bases: (ds.bases ?? []).filter(b => bases.has(b.id) || b.id === quem.baseId),
    regionais: (ds.regionais ?? []).filter(r => r.id === quem.regionalId || (ds.bases ?? []).some(b => bases.has(b.id) && b.regionalId === r.id)),
    equipes: eqs.filter(e => equipes.has(e.id)),
    profissionais: profs.map(p => (p.id === quem.id ? p : { ...p, email: '' })),
    contas, captacoes, oportunidades, ocorrencias,
    os: (ds.os ?? []).filter(doRep),
    acordos: (ds.acordos ?? []).filter(doRep),
    representantes: (ds.representantes ?? []).filter(r => totvs.has(r.cod) || totvs.has(r.supervisorCod)),
    faturamento: (ds.faturamento ?? []).filter(f => totvs.has(f.codRepres)),
    metasPV: porChave(ds.metasPV, k => ids.has(k)),
    ocorrenciasSup: porChave(ds.ocorrenciasSup, k => equipes.has(k)),
    posicoesMes: porChave(ds.posicoesMes, k => equipes.has(k)),
    transferenciasEquipe: (ds.transferenciasEquipe ?? []).filter(t => ids.has(t.profId)),
    pagosHistoricos: (ds.pagosHistoricos ?? []).filter(p => !p.codCliente || clientes.has(p.codCliente)),
    vendasRevenda: (ds.vendasRevenda ?? []).filter(l => bases.has(l.codEstabel)),
    revendaEquipe: (ds.revendaEquipe ?? []).filter(e => bases.has(e.codEstabel)),
    revendaMetas: (ds.revendaMetas ?? []).filter(m => bases.has(m.codEstabel)),
    revendaMetasConsultor: (ds.revendaMetasConsultor ?? []).filter(m => (ds.revendaEquipe ?? []).some(e => bases.has(e.codEstabel) && e.codRep === m.codRep)),
    revendaLancamentos: (ds.revendaLancamentos ?? []).filter(m => (ds.revendaEquipe ?? []).some(e => bases.has(e.codEstabel) && e.codRep === m.codRep)),
    licitacaoEquipe: verLic ? ds.licitacaoEquipe : [],
    licitacaoMes: verLic ? ds.licitacaoMes : [],
    licitacaoContratos: verLic ? ds.licitacaoContratos : [],
  };
}

/** Eventos: quem não é gestor não recebe ajustes e contestações de colegas. */
const PESSOAIS = new Set(['ajuste', 'contestar']);
export function escopoEventos(linhas, quem) {
  if (!quem) return [];
  if (TUDO.has(quem.cargo) || quem.cargo === 'regional' || quem.cargo === 'supervisor') return linhas;
  const meus = new Set(linhas.filter(r => r.tipo === 'contestar' && String(r.dados?.profId) === quem.id).map(r => r.uid));
  return linhas.filter(r => {
    if (PESSOAIS.has(r.tipo)) return String(r.dados?.profId) === quem.id;
    if (r.tipo === 'responderContestacao') return meus.has(String(r.dados?.id));
    return true;
  });
}
