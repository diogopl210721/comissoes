// Quadro RH no mesmo layout que a Folha de Pagamento usa hoje ("Quadro RH Geral"):
// Empresa · Estab. · Localidade · Matrícula · Nome · Admissão · Cargo · Centro de custo · Valor · % DSR · Valor DSR · Total a receber.
// Uma linha por colaborador; Valor = comissão sem DSR. Serve para Comercial, Pós-Vendas, Revenda e Licitações.
import type { Aba } from './excel';

export interface LinhaQuadroRH {
  empresa?: string; estab?: string; localidade?: string; matricula?: string | null; nome: string;
  admissao?: string | null; cargo?: string; centroCusto?: string;
  valor: number; dsrPct: number; dsr: number; total: number;
}

const centavos = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function abaQuadroRH(nome: string, titulo: string, periodo: string, linhas: LinhaQuadroRH[], nota?: string): Aba {
  return {
    nome, titulo, subtitulo: `Período de ${periodo} · uma linha por colaborador · Valor = comissão sem DSR`,
    colunas: [
      { h: 'Empresa', w: 8 }, { h: 'Estab.', w: 8 }, { h: 'Localidade', w: 16 }, { h: 'Matrícula', w: 11 }, { h: 'Nome', w: 34 },
      { h: 'Admissão', tipo: 'data', w: 12 }, { h: 'Cargo Básico-Descrição', w: 28 }, { h: 'Centro Custo-Descrição', w: 26 },
      { h: 'Valor', tipo: 'brl', w: 14, total: true }, { h: '% DSR', tipo: 'pct', w: 9 }, { h: 'Valor DSR', tipo: 'brl', w: 14, total: true }, { h: 'Total a receber', tipo: 'brl', w: 16, total: true },
    ],
    linhas: linhas.map(l => [l.empresa ?? '1', l.estab ?? '', (l.localidade ?? '').toUpperCase(), l.matricula ?? 'sem matrícula', (l.nome ?? '').toUpperCase(),
      l.admissao ?? null, (l.cargo ?? '').toUpperCase(), l.centroCusto ?? '', centavos(l.valor), l.dsrPct, centavos(l.dsr), centavos(l.total)]),
    nota: nota ?? 'Conferir antes de enviar à Folha: aprovado não significa pago; o pagamento depende da confirmação da folha.',
  };
}

/** "01/10/2026 a 31/10/2026" a partir de AAAA-MM. */
export function periodoDoMes(comp: string) {
  const [a, m] = comp.split('-').map(Number); const ult = new Date(a, m, 0).getDate();
  const mm = String(m).padStart(2, '0');
  return `01/${mm}/${a} a ${ult}/${mm}/${a}`;
}
