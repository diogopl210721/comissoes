// Relatório Excel de Licitações: resumo por pessoa, memória de cálculo e pendências "a confirmar".
import { gerarExcel, type Aba } from './excel';
import { PENDENCIAS_LIC, aplicarDSR } from '../engine/licitacao';

export interface PessoaLic { nome: string; funcao: string; categorias: Record<string, number>; totalSemDSR: number; passos: string[] }

export async function exportarLicitacao(p: { pessoas: PessoaLic[]; dsrPct: number; periodo: string; geradoPor: string; demonstracao?: boolean }) {
  const cats = ['Clientes novos', 'Clientes renovação', 'Clientes dispensas', 'Ação de reajustes', 'Peças e serviços'];
  const resumo: Aba = {
    nome: 'Resumo', titulo: 'Comissão de Licitações',
    subtitulo: `Valores sem DSR; DSR de ${(p.dsrPct * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% sobre o total.${p.demonstracao ? ' DADOS DE DEMONSTRAÇÃO (fictícios).' : ''}`,
    colunas: [{ h: 'Nome', w: 26 }, { h: 'Função', w: 18 }, ...cats.map(c => ({ h: c, tipo: 'brl' as const, total: true })),
      { h: 'Total sem DSR', tipo: 'brl' as const, total: true }, { h: 'DSR', tipo: 'brl' as const, total: true }, { h: 'Total a receber', tipo: 'brl' as const, total: true }],
    linhas: p.pessoas.map(x => { const d = aplicarDSR(x.totalSemDSR, p.dsrPct); return [x.nome, x.funcao, ...cats.map(c => x.categorias[c] ?? 0), x.totalSemDSR, d.dsr, d.total]; }),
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
  await gerarExcel(`Comissao Licitacoes ${p.periodo.replace('/', '-')}.xlsx`, [resumo, memoria, pend], { geradoPor: p.geradoPor, periodo: p.periodo, rotulo: 'LICITAÇÕES' });
}
