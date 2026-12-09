// Relatório Excel da Revenda: resumo por pessoa, memória de cálculo e pendências "a confirmar".
// Valores sem DSR; o DSR da localidade entra no final sobre o total (mesma regra da tela).
import { gerarExcel, type Aba } from './excel';
import { PENDENCIAS_REV, aplicarDSR } from '../engine/revenda';

export interface PessoaRev { nome: string; funcao: string; totalSemDSR: number; passos: string[] }

export async function exportarRevenda(p: { pessoas: PessoaRev[]; dsrPct: number; periodo: string; base: string; geradoPor: string; demonstracao?: boolean }) {
  const resumo: Aba = {
    nome: 'Resumo', titulo: `Comissão da Revenda · ${p.base}`,
    subtitulo: `Valores sem DSR; DSR de ${(p.dsrPct * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% sobre o total.${p.demonstracao ? ' DADOS DE DEMONSTRAÇÃO (fictícios).' : ''}`,
    colunas: [{ h: 'Nome', w: 28 }, { h: 'Função', w: 24 }, { h: 'Total sem DSR', tipo: 'brl', total: true }, { h: 'DSR', tipo: 'brl', total: true }, { h: 'Total a receber', tipo: 'brl', total: true }],
    linhas: p.pessoas.map(x => { const d = aplicarDSR(x.totalSemDSR, p.dsrPct); return [x.nome, x.funcao, x.totalSemDSR, d.dsr, d.total]; }),
  };
  const memoria: Aba = {
    nome: 'Memória de cálculo', titulo: 'Memória de cálculo', colunas: [{ h: 'Nome', w: 26 }, { h: 'Passo', w: 110 }],
    linhas: p.pessoas.flatMap(x => x.passos.map(s => [x.nome, s])),
  };
  const pend: Aba = {
    nome: 'A confirmar', titulo: 'Regras a confirmar com a Gerência', subtitulo: 'O cálculo usa o entendimento da coluna "Calculando como" até haver resposta.',
    colunas: [{ h: 'Id', w: 8 }, { h: 'Tema', w: 60 }, { h: 'Calculando como', w: 60 }, { h: 'Com', w: 14 }],
    linhas: PENDENCIAS_REV.map(r => [r.id, r.tema, r.entendimento, r.com]),
  };
  await gerarExcel(`Comissao Revenda ${p.base} ${p.periodo.replace('/', '-')}.xlsx`, [resumo, memoria, pend], { geradoPor: p.geradoPor, periodo: p.periodo, rotulo: 'REVENDA' });
}
