// Monta os relatórios a partir dos resultados do motor, respeitando o escopo do usuário.
import type { Dataset, Lancamento, ResultadoCompetencia } from '../engine/types';
import { nomeComp } from '../engine/calendario';
import { gerarExcel, type Aba } from './excel';

interface Ctx { ds: Dataset; periodo: Record<string, ResultadoCompetencia>; noEscopo: (equipeId: string) => boolean; usuario: string }
const brlTxt = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const base = (ds: Dataset, id?: string) => ds.bases.find(b => b.id === id);
const nome = (ds: Dataset, id: string) => id.startsWith('sem-id:') ? `Não identificado (${id.slice(7)})` : ds.profissionais.find(p => p.id === id)?.nome ?? id;

function abaConsultores(c: Ctx, comp: string): Aba {
  const { ds, periodo } = c; const r = periodo[comp];
  const cons = ds.profissionais.filter(p => p.cargo === 'consultor' && p.modulo === 'COM' && c.noEscopo(p.equipeId!));
  const linhas = cons.map(p => { const x = r.resultados.find(y => y.profId === p.id); const k = x?.categorias ?? {};
    return [base(ds, p.baseId)?.nome ?? '', p.matricula ?? '', p.nome + (p.desligado ? ' (desligado)' : ''), x?.captacoes ?? 0, x?.kgRanking ?? 0, x?.pctMeta ?? 0, k['Captações'] ?? 0, k['Transferidos'] ?? 0, k['Prêmio meta'] ?? 0, k['Prêmio granel'] ?? 0, k['Peças e serviços'] ?? 0, x?.totalSemDSR ?? 0, x?.dsr ?? 0, x?.total ?? 0]; })
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])) || (b[13] as number) - (a[13] as number));
  return {
    nome: 'Consultores', titulo: 'Comissões por consultor', subtitulo: `Comercial · ${nomeComp(comp, true)} · valores com DSR de ${((r.resultados[0]?.dsrPct ?? 0) * 100).toFixed(2).replace('.', ',')}%`,
    colunas: [{ h: 'Base', w: 14 }, { h: 'Matrícula', w: 11 }, { h: 'Consultor', w: 26 }, { h: 'Captações', tipo: 'int', w: 11, total: true }, { h: 'Kg ranking', tipo: 'kg', w: 13, total: true }, { h: '% meta', tipo: 'pct', w: 10 },
      { h: '(A) Captações', tipo: 'brl', total: true }, { h: '(B) Transferidos', tipo: 'brl', total: true }, { h: '(C) Prêmio meta', tipo: 'brl', total: true }, { h: '(D) Prêmio granel', tipo: 'brl', total: true }, { h: '(E) Peças e serviços', tipo: 'brl', total: true },
      { h: 'Total sem DSR', tipo: 'brl', total: true }, { h: 'DSR', tipo: 'brl', total: true }, { h: 'Total a pagar', tipo: 'brl', total: true }],
    linhas, nota: 'Cada valor tem memória de cálculo na plataforma (venda do Salesforce + OS do TOTVS). Prêmio meta: kg ÷ 3.000 × R$ 500 a partir da meta. Prêmio granel: R$ 100 por captação granel a partir de 5.',
  };
}
function abaSupervisores(c: Ctx, comp: string): Aba {
  const { ds, periodo } = c; const r = periodo[comp];
  const linhas = ds.equipes.filter(e => e.modulo === 'COM' && c.noEscopo(e.id)).map(e => { const x = r.resultados.find(y => y.profId === e.supervisorId && y.equipeId === e.id); const p = ds.profissionais.find(q => q.id === e.supervisorId)!;
    return [base(ds, e.baseId)?.nome ?? '', p.matricula ?? '', p.nome, e.posicoes, x?.kgRanking ?? 0, x?.pctMeta ?? 0, x?.atendimento ?? 0, x?.categorias['Comissão da equipe'] ?? 0, x?.categorias['Bônus ocorrências'] ?? 0, x?.totalSemDSR ?? 0, x?.dsr ?? 0, x?.total ?? 0]; });
  return {
    nome: 'Supervisores', titulo: 'Comissões dos supervisores', subtitulo: `Comercial · ${nomeComp(comp, true)} · 40% sobre captações, transferidos e prêmios + 20% sobre peças + bônus de ocorrências (a partir de 93%)`,
    colunas: [{ h: 'Base', w: 14 }, { h: 'Matrícula', w: 11 }, { h: 'Supervisor', w: 24 }, { h: 'Posições', tipo: 'int', w: 10 }, { h: 'Kg da equipe', tipo: 'kg', w: 14, total: true }, { h: '% meta da equipe', tipo: 'pct', w: 12 }, { h: 'Ocorrências no prazo', tipo: 'pct', w: 13 },
      { h: 'Comissão da equipe', tipo: 'brl', total: true }, { h: 'Bônus ocorrências', tipo: 'brl', total: true }, { h: 'Total sem DSR', tipo: 'brl', total: true }, { h: 'DSR', tipo: 'brl', total: true }, { h: 'Total a pagar', tipo: 'brl', total: true }],
    linhas,
  };
}
function abaResumo(c: Ctx, comp: string): Aba {
  const { ds, periodo } = c; const r = periodo[comp];
  const eqs = ds.equipes.filter(e => e.modulo === 'COM' && c.noEscopo(e.id));
  const linhas = eqs.map(e => { const b = base(ds, e.baseId)!; const rs = r.resultados.filter(x => x.equipeId === e.id);
    const sup = rs.find(x => x.profId === e.supervisorId); const consT = rs.filter(x => x.profId !== e.supervisorId).reduce((s, x) => s + x.total, 0);
    return [b.nome, b.uf, ds.regionais.find(x => x.id === b.regionalId)?.nome ?? '', ds.profissionais.filter(p => p.equipeId === e.id && p.cargo === 'consultor' && !p.desligado).length, rs.filter(x => x.profId !== e.supervisorId).reduce((s, x) => s + (x.captacoes ?? 0), 0), sup?.kgRanking ?? 0, e.posicoes * 3000, sup?.pctMeta ?? 0, consT, sup?.total ?? 0, consT + (sup?.total ?? 0)]; });
  const tot = linhas.reduce((s, l) => s + (l[10] as number), 0), kg = linhas.reduce((s, l) => s + (l[5] as number), 0), meta = linhas.reduce((s, l) => s + (l[6] as number), 0);
  return {
    nome: 'Resumo', titulo: 'Fechamento de comissões · Comercial', subtitulo: `${nomeComp(comp, true)} · por base`,
    destaques: [{ rotulo: 'Total de comissões', valor: brlTxt(tot) }, { rotulo: 'Kg captado', valor: kg.toLocaleString('pt-BR') + ' kg' }, { rotulo: 'Meta', valor: meta.toLocaleString('pt-BR') + ' kg' }, { rotulo: '% da meta', valor: ((kg / (meta || 1)) * 100).toFixed(0) + '%' }, { rotulo: 'Comissão por kg', valor: brlTxt(kg ? tot / kg : 0) }],
    colunas: [{ h: 'Base', w: 16 }, { h: 'UF', w: 6 }, { h: 'Regional', w: 22 }, { h: 'Consultores', tipo: 'int', w: 12, total: true }, { h: 'Captações', tipo: 'int', w: 11, total: true }, { h: 'Kg captado', tipo: 'kg', w: 14, total: true }, { h: 'Meta', tipo: 'kg', w: 14, total: true }, { h: '% meta', tipo: 'pct', w: 10 },
      { h: 'Comissão consultores', tipo: 'brl', w: 18, total: true }, { h: 'Comissão supervisor', tipo: 'brl', w: 18, total: true }, { h: 'Total da base', tipo: 'brl', w: 18, total: true }],
    linhas, nota: 'Valores calculados automaticamente pelo motor de regras (versão vigente na competência). Lançamentos bloqueados não entram nos totais.',
  };
}
export function abaLancamentos(c: Ctx, ls: Lancamento[], titulo = 'Lançamentos'): Aba {
  const { ds } = c;
  return {
    nome: 'Lançamentos', titulo, subtitulo: 'Um lançamento por linha, com a chave de origem anti-duplicidade',
    colunas: [{ h: 'Data', tipo: 'data', w: 12 }, { h: 'Competência', w: 11 }, { h: 'Profissional', w: 24 }, { h: 'Base', w: 13 }, { h: 'Categoria', w: 18 }, { h: 'Cliente', w: 34 }, { h: 'Segmento / registro', w: 20 }, { h: 'Situação', w: 22 }, { h: 'Parcela', w: 9 }, { h: 'Classificação', w: 13 }, { h: 'Valor', tipo: 'brl', w: 15, total: true }, { h: 'Motivo / observação', w: 46 }],
    linhas: ls.filter(l => c.noEscopo(l.equipeId)).sort((a, b) => b.data.localeCompare(a.data)).map(l => {
      const b = base(ds, ds.profissionais.find(p => p.id === l.profId)?.baseId ?? ds.equipes.find(e => e.id === l.equipeId)?.baseId)?.nome ?? '';
      const conta = ds.contas.find(c => c.nome === l.clienteNome);
      const seg = conta ? `${conta.segmento}${conta.segmento === 'Condomínio' ? ` · ${conta.tipoRegistro ?? 'Coletivo'}` : ''}` : '';
      return [l.data, nomeComp(l.comp), nome(ds, l.profId), b, l.categoria, l.clienteNome ?? '', seg, l.situacao ?? '', l.parcela, l.classificacao === 'liberado' ? 'Liberado' : l.classificacao === 'atencao' ? 'Atenção' : 'Bloqueado', l.classificacao === 'bloqueado' ? 0 : l.valor, l.motivos.join(' · ')];
    }),
  };
}

function abaNaoConsiderados(c: Ctx, comp: string): Aba {
  const ls = c.periodo[comp].lancamentos.filter(l => l.modulo === 'COM' && l.tipo !== 'dsr' && l.valor === 0 && l.classificacao !== 'liberado' && c.noEscopo(l.equipeId) || (l.equipeId === 'sem-equipe' && l.modulo === 'COM' && l.comp === comp));
  const a = abaLancamentos({ ...c, noEscopo: () => true }, ls, 'Não considerados no pagamento');
  a.nome = 'Não considerados'; a.subtitulo = 'Itens que não entram no total: sem OS, sem NF, já pagos, sem equipe, acordos de representante sem equipe';
  return a;
}
function abaAlertas(c: Ctx, comp: string): Aba {
  const r = c.periodo[comp];
  const porMotivo = new Map<string, number>();
  for (const l of r.lancamentos.filter(x => x.modulo === 'COM' && c.noEscopo(x.equipeId))) for (const m of l.motivos) { const k = m.replace(/\d[\d.,]*/g, '#').slice(0, 90); porMotivo.set(k, (porMotivo.get(k) ?? 0) + 1); }
  const linhas: (string | number)[][] = [...(r.alertas ?? []).map(a => [a.tipo, a.texto, 1]), ...[...porMotivo.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => ['Lançamentos', m, n])];
  return { nome: 'Alertas', titulo: 'Alertas e conferências', subtitulo: `${nomeComp(comp, true)} · cadastros (ESCD × quadro, fora do quadro) e motivos dos lançamentos`, colunas: [{ h: 'Tipo', w: 26 }, { h: 'Descrição', w: 90 }, { h: 'Ocorrências', tipo: 'int', w: 12, total: true }], linhas };
}

export async function relatorioFechamento(c: Ctx, comp: string) {
  await gerarExcel(`Fechamento Comercial ${nomeComp(comp).replace('/', '-')}.xlsx`, [abaResumo(c, comp), abaConsultores(c, comp), abaSupervisores(c, comp), abaLancamentos(c, c.periodo[comp].lancamentos.filter(l => l.tipo !== 'dsr'), `Lançamentos · ${nomeComp(comp, true)}`), abaNaoConsiderados(c, comp), abaAlertas(c, comp)], { geradoPor: c.usuario, periodo: nomeComp(comp, true) });
}

/** Relatório de transferidos ao Pós-Vendas (entrega 1 da especificação): por base, supervisor e vendedor + detalhe. */
export async function relatorioTransferidos(c: Ctx, comp: string) {
  const { ds } = c;
  const ls = c.periodo[comp].lancamentos.filter(l => l.tipo === 'transferido' && c.noEscopo(l.equipeId));
  const agrupa = (chave: (l: Lancamento) => string) => { const m = new Map<string, { n: number; v: number }>(); for (const l of ls) { const k = chave(l); const x = m.get(k) ?? { n: 0, v: 0 }; x.n++; x.v += l.valor; m.set(k, x); } return [...m.entries()].map(([k, x]) => [k, x.n, x.v]).sort((a, b) => (b[2] as number) - (a[2] as number)); };
  const baseDe = (l: Lancamento) => ds.bases.find(b => b.id === ds.equipes.find(e => e.id === l.equipeId)?.baseId)?.nome ?? 'Sem equipe';
  const supDe = (l: Lancamento) => nome(ds, ds.equipes.find(e => e.id === l.equipeId)?.supervisorId ?? '') || 'Sem equipe';
  const cols = (h: string) => [{ h, w: 30 }, { h: 'Transferidos', tipo: 'int' as const, w: 13, total: true }, { h: 'Comissão', tipo: 'brl' as const, w: 16, total: true }];
  await gerarExcel(`Transferidos Pos-Vendas ${nomeComp(comp).replace('/', '-')}.xlsx`, [
    { nome: 'Por base', titulo: 'Transferidos ao Pós-Vendas · por base', subtitulo: nomeComp(comp, true), colunas: cols('Base'), linhas: agrupa(baseDe) },
    { nome: 'Por supervisor', titulo: 'Transferidos ao Pós-Vendas · por supervisor', subtitulo: nomeComp(comp, true), colunas: cols('Supervisor'), linhas: agrupa(supDe) },
    { nome: 'Por vendedor', titulo: 'Transferidos ao Pós-Vendas · por vendedor', subtitulo: nomeComp(comp, true), colunas: cols('Vendedor'), linhas: agrupa(l => nome(ds, l.profId)) },
    abaLancamentos(c, ls, `Transferidos · detalhe · ${nomeComp(comp, true)}`),
  ], { geradoPor: c.usuario, periodo: nomeComp(comp, true) });
}

/** Pagamentos a receber: captações pagas em 50% aguardando a assinatura do contrato (2ª parcela). */
export async function relatorioSegundaParcela(c: Ctx, comps: string[]) {
  const { ds } = c;
  const vistos = new Set<string>(); const linhas: (string | number)[][] = [];
  for (const comp of comps) for (const l of c.periodo[comp].lancamentos.filter(x => x.tipo === 'captacao' && x.situacao === 'Captação c/ Pendência' && x.classificacao !== 'bloqueado' && c.noEscopo(x.equipeId))) {
    const cap = ds.captacoes.find(k => k.id === l.origemIds?.[0]);
    if (!cap || cap.assinado || vistos.has(cap.id)) continue; vistos.add(cap.id);
    linhas.push([nome(ds, l.profId), l.clienteNome ?? '', nomeComp(l.comp), `${cap.qtd}× ${cap.recipiente}`, l.valor, l.valor]);
  }
  await gerarExcel('Pagamentos a receber - 2a parcela.xlsx', [{ nome: 'A receber', titulo: 'Pagamentos a receber (2ª parcela)', subtitulo: 'Captações pagas em 50% por falta de contrato assinado. Ao assinar, a plataforma libera os outros 50%.',
    colunas: [{ h: 'Consultor', w: 26 }, { h: 'Cliente', w: 36 }, { h: '1ª parcela em', w: 13 }, { h: 'Equipamento', w: 14 }, { h: '1ª parcela paga', tipo: 'brl', w: 16, total: true }, { h: 'A receber (aprox.)', tipo: 'brl', w: 17, total: true }], linhas,
    nota: 'O valor a receber é aproximado: a 2ª parcela paga a metade da base e o adicional reduzido.' }], { geradoPor: c.usuario, periodo: 'pendências em aberto' });
}

/** Conciliação mensal: apurado × aprovado × enviado à folha × confirmado pago. */
export async function relatorioConciliacao(c: Ctx, comps: string[], st: { aprovado: (comp: string, eq: string) => boolean; enviados: string[]; pagos: string[] }) {
  const { ds } = c;
  const linhas = comps.map(comp => {
    const rs = c.periodo[comp].resultados.filter(x => c.noEscopo(x.equipeId));
    const apurado = rs.reduce((s, x) => s + x.total, 0);
    const aprovado = rs.filter(x => st.aprovado(comp, x.equipeId)).reduce((s, x) => s + x.total, 0);
    const enviado = st.enviados.includes(comp) ? aprovado : 0;
    const pago = st.pagos.includes(comp) ? enviado : 0;
    return [nomeComp(comp, true), apurado, aprovado, enviado, pago, apurado - pago];
  });
  void ds;
  await gerarExcel('Conciliacao mensal.xlsx', [{ nome: 'Conciliação', titulo: 'Conciliação mensal', subtitulo: 'Apurado pela plataforma × aprovado × enviado à folha × pago (retorno do RH)',
    colunas: [{ h: 'Competência', w: 16 }, { h: 'Apurado', tipo: 'brl', total: true }, { h: 'Aprovado', tipo: 'brl', total: true }, { h: 'Enviado à folha', tipo: 'brl', total: true }, { h: 'Pago', tipo: 'brl', total: true }, { h: 'Diferença (apurado − pago)', tipo: 'brl', w: 22, total: true }], linhas }], { geradoPor: c.usuario, periodo: `${nomeComp(comps[0])} a ${nomeComp(comps[comps.length - 1])}` });
}
export async function relatorioExtrato(c: Ctx, comp: string) {
  await gerarExcel(`Extrato de comissões ${nomeComp(comp).replace('/', '-')}.xlsx`, [abaConsultores(c, comp), abaSupervisores(c, comp)], { geradoPor: c.usuario, periodo: nomeComp(comp, true) });
}
export async function relatorioRH(c: Ctx, comp: string) {
  const { ds, periodo } = c; const r = periodo[comp];
  const [a, m] = comp.split('-').map(Number);
  const ini = `${comp}-01`, fim = `${comp}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`;
  const abas: Aba[] = ds.bases.filter(b => ds.equipes.some(e => e.baseId === b.id && e.modulo === 'COM' && c.noEscopo(e.id))).map(b => ({
    nome: b.nome, titulo: `Quadro para a folha · filial ${b.nome}`, subtitulo: `Período de ${ini.split('-').reverse().join('/')} a ${fim.split('-').reverse().join('/')} · somente quem recebe`,
    colunas: [{ h: 'Matrícula', w: 11 }, { h: 'Nome', w: 28 }, { h: 'Cargo', w: 30 }, { h: 'Período de', tipo: 'data', w: 12 }, { h: 'Período até', tipo: 'data', w: 12 }, { h: 'Comissão', tipo: 'brl', w: 16, total: true }, { h: 'DSR', tipo: 'brl', w: 14, total: true }, { h: 'Total', tipo: 'brl', w: 16, total: true }],
    linhas: r.resultados.filter(x => x.total > 0 && ds.profissionais.find(p => p.id === x.profId)?.baseId === b.id).map(x => { const p = ds.profissionais.find(q => q.id === x.profId)!; return [p.matricula ?? 'sem matrícula', p.nome, p.titulo, ini, fim, x.totalSemDSR, x.dsr, x.total]; }),
    nota: 'Arquivo de demonstração: nesta fase nada é enviado ao RH. Aprovado não significa pago; o pagamento depende da confirmação da folha.',
  }));
  await gerarExcel(`Quadro RH por filial ${nomeComp(comp).replace('/', '-')}.xlsx`, abas, { geradoPor: c.usuario, periodo: nomeComp(comp, true) });
}
export async function relatorioEquipe(c: Ctx, comp: string, equipeId: string) {
  const sub = { ...c, noEscopo: (e: string) => e === equipeId && c.noEscopo(e) };
  const eq = c.ds.equipes.find(e => e.id === equipeId)!;
  const a1 = abaConsultores(sub, comp); a1.titulo = `${eq.nome} · comissões por consultor`;
  await gerarExcel(`${eq.nome} ${nomeComp(comp).replace('/', '-')}.xlsx`, [a1, abaSupervisores(sub, comp), abaLancamentos(sub, c.periodo[comp].lancamentos.filter(l => l.equipeId === equipeId && l.tipo !== 'dsr'))], { geradoPor: c.usuario, periodo: nomeComp(comp, true) });
}

/** Extrato individual do consultor: resumo do mês + todos os lançamentos dele. */
export async function relatorioPessoal(c: Ctx, comp: string, profId: string) {
  const { ds, periodo } = c; const r = periodo[comp];
  const p = ds.profissionais.find(x => x.id === profId)!;
  const x = r.resultados.find(y => y.profId === profId);
  const k = x?.categorias ?? {};
  const explic: Record<string, string> = {
    'Captações': 'Comissão por captação concluída (venda no Salesforce + OS concluída no TOTVS)',
    'Transferidos': 'Clientes transferidos de outra distribuidora',
    'Prêmio meta': 'A partir da meta: kg ÷ 3.000 × R$ 500',
    'Prêmio granel': 'R$ 100 por captação granel a partir da 5ª',
    'Peças e serviços': 'Percentual sobre venda de peças e instalações (sem comissão acima de 20% de desconto)',
  };
  const doMes = r.lancamentos.filter(l => l.profId === profId && l.tipo !== 'dsr' && l.classificacao !== 'bloqueado');
  const linhas: (string | number)[][] = Object.keys(explic).map(cat => [cat, explic[cat], doMes.filter(l => l.categoria === cat).length, k[cat] ?? 0]);
  linhas.push(['DSR', `Descanso semanal remunerado (${(((x as any)?.dsrPct ?? 0) * 100).toFixed(2).replace('.', ',')}%)`, '', x?.dsr ?? 0]);
  const resumo: Aba = {
    nome: 'Meu resumo', titulo: `Extrato de comissões · ${p.nome}`, subtitulo: `${p.titulo ?? 'Consultor(a) Comercial'} · matrícula ${p.matricula ?? '—'} · ${nomeComp(comp, true)}`,
    destaques: [{ rotulo: 'Total a receber', valor: brlTxt(x?.total ?? 0) }, { rotulo: 'Captações', valor: String(x?.captacoes ?? 0) }, { rotulo: 'Kg captado', valor: (x?.kgRanking ?? 0).toLocaleString('pt-BR') + ' kg' }, { rotulo: '% da meta', valor: Math.round((x?.pctMeta ?? 0) * 100) + '%' }],
    colunas: [{ h: 'Categoria', w: 22 }, { h: 'Como é calculado', w: 74 }, { h: 'Lançamentos', tipo: 'int', w: 16, total: true }, { h: 'Valor', tipo: 'brl', w: 20, total: true }],
    linhas, nota: 'Valores calculados automaticamente. Cada lançamento tem a memória de cálculo na plataforma. Aprovado não significa pago: o pagamento depende da folha.',
  };
  const lanc = abaLancamentos({ ...c, noEscopo: () => true }, r.lancamentos.filter(l => l.profId === profId && l.tipo !== 'dsr'), `Meus lançamentos · ${nomeComp(comp, true)}`);
  await gerarExcel(`Meu extrato ${p.nome.split(' ')[0]} ${nomeComp(comp).replace('/', '-')}.xlsx`, [resumo, lanc], { geradoPor: p.nome, periodo: nomeComp(comp, true), rotulo: 'EXTRATO INDIVIDUAL' });
}

/** Planilha da equipe no layout da planilha-modelo (SUPERVISOR + uma aba por consultor + Outros). */
export async function relatorioModeloEquipe(c: Ctx, comp: string, equipeId: string, recipientes: Record<string, number>) {
  const { ds, periodo } = c; const r = periodo[comp];
  const eq = ds.equipes.find(e => e.id === equipeId)!;
  const sup = ds.profissionais.find(p => p.id === eq.supervisorId);
  const membros = ds.profissionais.filter(p => p.equipeId === equipeId && p.cargo === 'consultor' && p.modulo === 'COM');
  const ativos = membros.filter(p => !p.desligado), outros = membros.filter(p => p.desligado);
  const resOf = (id: string) => r.resultados.find(x => x.profId === id);
  const supRes = resOf(eq.supervisorId);
  const linhaSup = (nomeL: string, ids: string[]) => {
    const rs = ids.map(resOf).filter(Boolean) as NonNullable<ReturnType<typeof resOf>>[];
    const abcd = rs.reduce((s, x) => s + (x.categorias['Captações'] ?? 0) + (x.categorias['Transferidos'] ?? 0) + (x.categorias['Prêmio meta'] ?? 0) + (x.categorias['Prêmio granel'] ?? 0), 0);
    const e = rs.reduce((s, x) => s + (x.categorias['Peças e serviços'] ?? 0), 0);
    const kg = rs.reduce((s, x) => s + (x.kgRanking ?? 0), 0);
    return [nomeL, kg, ids.length ? kg / (3000 * Math.max(1, ids.length)) : 0, rs.reduce((s, x) => s + (x.captacoes ?? 0), 0), abcd * 0.4, e * 0.2, abcd * 0.4 + e * 0.2];
  };
  const posicoes = ds.posicoesMes?.[eq.id]?.[comp] ?? eq.posicoes;
  const linhasSup: (string | number)[][] = [...ativos.map(p => linhaSup(p.nome, [p.id]))];
  for (let i = ativos.length; i < posicoes; i++) linhasSup.push(['Vago', 0, 0, 0, 0, 0, 0]);
  linhasSup.push(linhaSup('Outros', outros.map(p => p.id)));
  const abaSup: Aba = {
    nome: 'SUPERVISOR', titulo: `Supervisor Comercial · ${sup?.nome ?? ''}`, subtitulo: `${eq.nome} · matrícula ${sup?.matricula ?? '—'} · ${nomeComp(comp, true)} · meta ${(posicoes * 3000).toLocaleString('pt-BR')} kg`,
    destaques: [{ rotulo: '% ocorrências', valor: `${((supRes?.atendimento ?? 0) * 100).toFixed(1).replace('.', ',')}%` }, { rotulo: 'Bônus ocorrências', valor: brlTxt(supRes?.categorias['Bônus ocorrências'] ?? 0) }, { rotulo: 'Total sem DSR', valor: brlTxt(supRes?.totalSemDSR ?? 0) }, { rotulo: 'Total com DSR', valor: brlTxt(supRes?.total ?? 0) }],
    colunas: [{ h: 'Consultor Comercial', w: 28 }, { h: 'Capacidade ranking', tipo: 'kg', total: true }, { h: '% atingido', tipo: 'pct' }, { h: 'Captações', tipo: 'int', total: true }, { h: 'Comissão por captações (40%)', tipo: 'brl', w: 20, total: true }, { h: 'Comissão por peças (20%)', tipo: 'brl', w: 18, total: true }, { h: 'Comissão', tipo: 'brl', total: true }],
    linhas: linhasSup, nota: 'Mesmo layout da aba SUPERVISOR da planilha-modelo. Assinaturas substituídas pela aprovação digital na plataforma.',
  };
  const abaCons = (titulo: string, nomeAba: string, ids: string[]): Aba => {
    const ls = r.lancamentos.filter(l => ids.includes(l.profId) && ['captacao', 'pecas', 'transferido'].includes(l.tipo));
    const res = ids.map(resOf).filter(Boolean) as NonNullable<ReturnType<typeof resOf>>[];
    const soma = (k: string) => res.reduce((s, x) => s + (x.categorias[k] ?? 0), 0);
    const prof = ds.profissionais.find(p => p.id === ids[0]);
    return {
      nome: nomeAba, titulo, subtitulo: `${ids.length === 1 ? `matrícula ${prof?.matricula ?? '—'} · ` : ''}${nomeComp(comp, true)}`,
      destaques: [{ rotulo: '(A) Captações', valor: brlTxt(soma('Captações')) }, { rotulo: '(B) Transferidos', valor: brlTxt(soma('Transferidos')) }, { rotulo: '(C+D) Prêmios', valor: brlTxt(soma('Prêmio meta') + soma('Prêmio granel')) }, { rotulo: '(E) Peças', valor: brlTxt(soma('Peças e serviços')) }, { rotulo: 'Total com DSR', valor: brlTxt(res.reduce((s, x) => s + x.total, 0)) }],
      colunas: [{ h: 'Bloco', w: 12 }, { h: 'Cód. cliente', w: 11 }, { h: 'Nome cliente', w: 30 }, { h: 'Segmento', w: 13 }, { h: 'Nova captação?', w: 10 }, { h: 'Situação', w: 20 }, { h: 'Nº NF', w: 10 }, { h: 'Data NF', tipo: 'data', w: 11 }, { h: 'Contrato meses', tipo: 'int', w: 9 }, { h: 'Qtd. equip.', tipo: 'int', w: 8 }, { h: 'Equipamento', w: 11 }, { h: 'Consumo mensal', tipo: 'kg', w: 12 }, { h: 'Kg', tipo: 'kg', w: 11 }, { h: 'Giro', tipo: 'num', w: 8 }, { h: 'Capac. ranking', tipo: 'kg', w: 12, total: true }, { h: 'Comissão', tipo: 'brl', w: 14, total: true }, { h: 'Observações', w: 44 }],
      linhas: ls.map(l => {
        const cap = l.tipo === 'captacao' ? ds.captacoes.find(k => k.id === l.origemIds?.[0]) : undefined;
        const conta = cap ? ds.contas.find(a => a.id === cap.contaId) : ds.contas.find(a => a.nome === l.clienteNome);
        const kg = cap ? (recipientes[cap.recipiente] ?? 0) * cap.qtd : 0;
        return [l.tipo === 'captacao' ? 'Clientes' : l.tipo === 'pecas' ? 'Peças/serviços' : 'Transferidos', conta?.codTotvs ?? '', l.clienteNome ?? '', conta?.segmento ?? '', cap ? (cap.novaCaptacao ? 'SIM' : 'NÃO') : '', l.situacao ?? '',
          cap?.nf ?? '', cap?.dataNf ?? '', cap?.contratoMeses ?? '', cap?.qtd ?? '', cap?.recipiente ?? '', cap?.consumo ?? '', kg || '', cap && kg ? cap.consumo / kg : '', l.kgRanking ?? '', l.classificacao === 'bloqueado' ? 0 : l.valor, l.motivos.join(' · ')];
      }),
    };
  };
  const abas: Aba[] = [abaSup, ...ativos.map((p, i) => abaCons(`Consultor · ${p.nome}`, `CONSULTOR ${i + 1}`, [p.id]))];
  if (outros.length) abas.push(abaCons('Outros (desligados e vendas fora de equipe ativa)', 'Outros', outros.map(p => p.id)));
  await gerarExcel(`${eq.nome} ${nomeComp(comp).replace('/', '-')} (layout modelo).xlsx`, abas, { geradoPor: c.usuario, periodo: nomeComp(comp, true), rotulo: 'PLANILHA DA EQUIPE' });
}
