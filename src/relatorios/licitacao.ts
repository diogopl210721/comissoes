// Relatório Excel de Licitações: resumo por pessoa, memória de cálculo e pendências "a confirmar".
import { gerarExcel, type Aba } from './excel';
import { abaQuadroRH, periodoDoMes } from './quadroRH';
import { PENDENCIAS_LIC } from '../engine/licitacao';

export interface PessoaLic { nome: string; funcao: string; matricula?: string; localidade?: string | null; categorias: Record<string, number>; totalSemDSR: number; dsrPct: number; dsr: number; total: number; passos: string[] }

export async function exportarLicitacao(p: { pessoas: PessoaLic[]; competencia: string; periodo: string; geradoPor: string; demonstracao?: boolean }) {
  const cats = ['Clientes novos', 'Clientes renovação', 'Clientes dispensas', 'Ação de reajustes', 'Peças e serviços'];
  const resumo: Aba = {
    nome: 'Resumo', titulo: 'Comissão de Licitações',
    subtitulo: `Valores sem DSR; o DSR da localidade de cada pessoa entra sobre o total.${p.demonstracao ? ' DADOS DE DEMONSTRAÇÃO (fictícios).' : ''}`,
    colunas: [{ h: 'Nome', w: 26 }, { h: 'Função', w: 18 }, ...cats.map(c => ({ h: c, tipo: 'brl' as const, total: true })),
      { h: 'Total sem DSR', tipo: 'brl' as const, total: true }, { h: 'DSR', tipo: 'brl' as const, total: true }, { h: 'Total a receber', tipo: 'brl' as const, total: true }],
    linhas: p.pessoas.map(x => [x.nome, x.funcao, ...cats.map(c => x.categorias[c] ?? 0), x.totalSemDSR, x.dsr, x.total]),
  };
  const memoria: Aba = {
    nome: 'Memória de cálculo', titulo: 'Memória de cálculo', colunas: [{ h: 'Nome', w: 26 }, { h: 'Passo', w: 110 }],
    linhas: p.pessoas.flatMap(x => x.passos.map(s => [x.nome, s])),
  };
  const pend: Aba = {
    nome: 'A confirmar', titulo: 'Regras a confirmar com a Supervisora', subtitulo: 'O cálculo usa o entendimento da coluna "Calculando como" até haver resposta.',
    colunas: [{ h: 'Id', w: 8 }, { h: 'Tema', w: 60 }, { h: 'Calculando como', w: 60 }, { h: 'Com', w: 14 }],
    linhas: PENDENCIAS_LIC.map(r => [r.id, r.tema, r.entendimento, r.com]),
  };
  const quadro = abaQuadroRH('Quadro RH', 'Quadro RH · Licitações', periodoDoMes(p.competencia),
    p.pessoas.filter(x => x.total > 0).map(x => ({ localidade: x.localidade ?? '', matricula: x.matricula ?? null, nome: x.nome, cargo: `${x.funcao} de Licitação`, centroCusto: 'LICITAÇÕES', valor: x.totalSemDSR, dsrPct: x.dsrPct, dsr: x.dsr, total: x.total })),
    p.demonstracao ? 'DADOS DE DEMONSTRAÇÃO (fictícios).' : undefined);
  await gerarExcel(`Comissao Licitacoes ${p.periodo.replace('/', '-')}.xlsx`, [quadro, resumo, memoria, pend], { geradoPor: p.geradoPor, periodo: p.periodo, rotulo: 'LICITAÇÕES' });
}
