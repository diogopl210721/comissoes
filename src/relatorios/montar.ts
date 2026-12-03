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
    colunas: [{ h: 'Data', tipo: 'data', w: 12 }, { h: 'Competência', w: 11 }, { h: 'Profissional', w: 24 }, { h: 'Base', w: 13 }, { h: 'Categoria', w: 18 }, { h: 'Cliente', w: 34 }, { h: 'Situação', w: 22 }, { h: 'Parcela', w: 9 }, { h: 'Classificação', w: 13 }, { h: 'Valor', tipo: 'brl', w: 15, total: true }, { h: 'Motivo / observação', w: 46 }],
    linhas: ls.filter(l => c.noEscopo(l.equipeId)).sort((a, b) => b.data.localeCompare(a.data)).map(l => {
      const b = base(ds, ds.profissionais.find(p => p.id === l.profId)?.baseId ?? ds.equipes.find(e => e.id === l.equipeId)?.baseId)?.nome ?? '';
      return [l.data, nomeComp(l.comp), nome(ds, l.profId), b, l.categoria, l.clienteNome ?? '', l.situacao ?? '', l.parcela, l.classificacao === 'liberado' ? 'Liberado' : l.classificacao === 'atencao' ? 'Atenção' : 'Bloqueado', l.classificacao === 'bloqueado' ? 0 : l.valor, l.motivos.join(' · ')];
    }),
  };
}

export async function relatorioFechamento(c: Ctx, comp: string) {
  await gerarExcel(`Fechamento Comercial ${nomeComp(comp).replace('/', '-')}.xlsx`, [abaResumo(c, comp), abaConsultores(c, comp), abaSupervisores(c, comp), abaLancamentos(c, c.periodo[comp].lancamentos.filter(l => l.tipo !== 'dsr'), `Lançamentos · ${nomeComp(comp, true)}`)], { geradoPor: c.usuario, periodo: nomeComp(comp, true) });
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
