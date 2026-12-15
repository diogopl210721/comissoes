// Relatório Excel da Revenda: Quadro RH (layout da Folha), resumo por pessoa, memória de cálculo,
// avisos da apuração e pendências "a confirmar". Valores sem DSR; o DSR da localidade entra sobre o total.
import { gerarExcel, type Aba } from './excel';
import { abaQuadroRH, periodoDoMes } from './quadroRH';
import { PENDENCIAS_REV, type PessoaRev } from '../engine/revenda';

const CARGO: Record<PessoaRev['funcao'], string> = { supervisor: 'SUPERVISOR DE REVENDAS', interno: 'VENDEDOR INTERNO', consultor: 'CONSULTOR EXP DE NEGOCIOS' };
const FUNCAO: Record<PessoaRev['funcao'], string> = { supervisor: 'Supervisor', interno: 'Vendedor interno', consultor: 'Consultor de expansão' };

export async function exportarRevenda(p: { pessoas: PessoaRev[]; dsrPct: number | null; competencia: string; codEstabel: string; base: string; avisos: string[]; geradoPor: string; demonstracao?: boolean }) {
  const periodo = `${p.competencia.slice(5)}/${p.competencia.slice(0, 4)}`;
  const demo = p.demonstracao ? ' DADOS DE DEMONSTRAÇÃO (fictícios).' : '';
  const quadro = abaQuadroRH('Quadro RH', `Quadro RH · Revenda ${p.base}`, periodoDoMes(p.competencia),
    p.pessoas.filter(x => x.total > 0).map(x => ({ estab: p.codEstabel, localidade: p.base, matricula: x.matricula ?? null, nome: x.nome, cargo: CARGO[x.funcao], centroCusto: `REVENDA - (${p.base})`, valor: x.totalSemDSR, dsrPct: p.dsrPct ?? 0, dsr: x.dsr, total: x.total })),
    `Gerado pela plataforma a partir das três apurações.${demo}`);
  const resumo: Aba = {
    nome: 'Resumo', titulo: `Comissão da Revenda · ${p.base}`,
    subtitulo: `Valores sem DSR; DSR de ${p.dsrPct == null ? '(não informado)' : (p.dsrPct * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + '%'} sobre o total.${demo}`,
    colunas: [{ h: 'Nome', w: 28 }, { h: 'Função', w: 24 }, { h: 'Total sem DSR', tipo: 'brl', total: true }, { h: 'DSR', tipo: 'brl', total: true }, { h: 'Total a receber', tipo: 'brl', total: true }],
    linhas: p.pessoas.map(x => [x.nome, FUNCAO[x.funcao], x.totalSemDSR, x.dsr, x.total]),
  };
  const memoria: Aba = {
    nome: 'Memória de cálculo', titulo: 'Memória de cálculo', colunas: [{ h: 'Nome', w: 26 }, { h: 'Passo', w: 110 }],
    linhas: p.pessoas.flatMap(x => x.passos.map(s => [x.nome, s])),
  };
  const avisos: Aba = {
    nome: 'Avisos', titulo: 'Avisos da apuração', subtitulo: 'O que faltou ou não pôde ser classificado: nada aqui foi somado por palpite.',
    colunas: [{ h: 'Aviso', w: 130 }], linhas: p.avisos.length ? p.avisos.map(a => [a]) : [['Nenhum aviso.']],
  };
  const pend: Aba = {
    nome: 'A confirmar', titulo: 'Regras a confirmar com a Gerência', subtitulo: 'O cálculo usa o entendimento da coluna "Calculando como" até haver resposta.',
    colunas: [{ h: 'Id', w: 8 }, { h: 'Tema', w: 60 }, { h: 'Calculando como', w: 60 }, { h: 'Com', w: 14 }],
    linhas: PENDENCIAS_REV.map(r => [r.id, r.tema, r.entendimento, r.com]),
  };
  await gerarExcel(`Comissao Revenda ${p.base} ${periodo.replace('/', '-')}.xlsx`, [quadro, resumo, memoria, avisos, pend], { geradoPor: p.geradoPor, periodo, rotulo: 'REVENDA' });
}
