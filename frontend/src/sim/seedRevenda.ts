// Dados FICTÍCIOS e determinísticos do ESFT0015 (Revenda), no formato da tabela entrada.vendas_revenda.
// Nenhum cliente, representante ou código real: tudo gerado aqui a partir de uma semente fixa.
import type { DadosRevendaMes, LinhaVendaRev } from '../engine/revenda';

export const COMPETENCIA_REV = '2026-10';
export const ESTABELECIMENTO_REV = 'CAN';

export const CONSULTORES_REV = [
  { cod: '91001', nome: 'Consultor A', meta: { P13: 29000, P20: 360, P45: 500 } },
  { cod: '91002', nome: 'Consultor B', meta: { P13: 31500, P20: 390, P45: 540 } },
  { cod: '91003', nome: 'Consultor C', meta: { P13: 29500, P20: 360, P45: 500 } },
] as const;
export const METAS_REV = { p13: 90000, indKg: 92000, lbP13: 1800000, lbInd: 185000 };

const ITEM_CODIGO: Record<string, string> = { P13: 'GC0013', P20: 'gc0020', P45: 'Gc0045' }; // caixa mista de propósito
const CILINDRO: Record<string, string> = { P13: 'PI0008', P45: 'P0045.000' };

/** Volumes de cada consultor por produto e tipo de loja (un). O que sobra até o total da base fica sem Representante 2. */
const CARTEIRA: Record<string, Record<'P13' | 'P20' | 'P45', { pad: number; nao: number }>> = {
  '91001': { P13: { pad: 12000, nao: 10000 }, P20: { pad: 300, nao: 200 }, P45: { pad: 300, nao: 200 } },
  '91002': { P13: { pad: 25000, nao: 15000 }, P20: { pad: 500, nao: 260 }, P45: { pad: 900, nao: 440 } },
  '91003': { P13: { pad: 8000, nao: 10000 }, P20: { pad: 60, nao: 60 }, P45: { pad: 70, nao: 70 } },
};
const TOTAL_BASE = { P13: 80000, P20: 1400, P45: 2000 };
const VASILHAME = { P13: 440, P20: 0, P45: 12 };

function lcg(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

/** Divide `total` em `n` partes inteiras positivas, de forma determinística (pesos pseudoaleatórios, maior resto). */
function dividir(total: number, n: number, rnd: () => number): number[] {
  if (total <= 0) return [];
  n = Math.max(1, Math.min(n, total));
  const w = Array.from({ length: n }, () => 0.4 + rnd());
  const soma = w.reduce((a, b) => a + b, 0);
  const bruto = w.map(x => (total * x) / soma);
  const base = bruto.map(Math.floor);
  let resto = total - base.reduce((a, b) => a + b, 0);
  const ordem = bruto.map((b, i) => ({ i, r: b - Math.floor(b) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of ordem) { if (resto <= 0) break; base[o.i]++; resto--; }
  return base;
}

const PRECO: Record<string, number> = { P13: 118, P20: 190, P45: 410 }; // só para gerar um valor plausível

export function gerarVendasRevenda(): LinhaVendaRev[] {
  const rnd = lcg(20261009);
  const linhas: LinhaVendaRev[] = [];
  let cli = 0;
  const add = (codRep2: string | undefined, canal: string, item: string, prod: string, qt: number) => {
    if (qt <= 0) return;
    cli++;
    linhas.push({
      competencia: COMPETENCIA_REV, codEstabel: ESTABELECIMENTO_REV, codCliente: String(500000 + cli),
      codRep: '7001', codRep2, codCanal: canal, item, quantidade: qt, valor: Math.round(qt * (PRECO[prod] ?? 100) * 100) / 100,
    });
  };
  const usado: Record<string, number> = { P13: 0, P20: 0, P45: 0 };
  for (const c of CONSULTORES_REV) {
    for (const prod of ['P13', 'P20', 'P45'] as const) {
      const v = CARTEIRA[c.cod][prod];
      const clientes = prod === 'P13' ? 12 : 4;
      for (const q of dividir(v.pad, clientes, rnd)) add(c.cod, '902', ITEM_CODIGO[prod], prod, q);
      for (const q of dividir(v.nao, clientes, rnd)) add(c.cod, '903', ITEM_CODIGO[prod], prod, q);
      usado[prod] += v.pad + v.nao;
    }
  }
  for (const prod of ['P13', 'P20', 'P45'] as const) {
    for (const q of dividir(TOTAL_BASE[prod] - usado[prod], 2, rnd)) add(undefined, '903', ITEM_CODIGO[prod], prod, q);
  }
  for (const prod of ['P13', 'P45'] as const) add(undefined, '908', CILINDRO[prod], prod, VASILHAME[prod]);
  return linhas;
}

/** Mês completo de demonstração no mesmo formato que vem do banco (tabelas entrada.vendas_revenda e revenda_*). */
export function dadosRevendaDemo(): DadosRevendaMes {
  return {
    competencia: COMPETENCIA_REV, codEstabel: ESTABELECIMENTO_REV, nomeBase: 'Base de demonstração',
    linhas: gerarVendasRevenda(),
    equipe: [
      { codRep: '7100', funcao: 'supervisor', nome: 'Supervisor da Revenda', matricula: '9101' },
      { codRep: '7001', funcao: 'interno', nome: 'Vendedor interno', matricula: '9102' },
      ...CONSULTORES_REV.map((c, i) => ({ codRep: c.cod, funcao: 'consultor' as const, nome: c.nome, matricula: String(9103 + i) })),
    ],
    metas: { metaP13: METAS_REV.p13, metaP20: 1300, metaP45: 1466, metaIndKg: METAS_REV.indKg, lbOrcadoP13: METAS_REV.lbP13, lbOrcadoInd: METAS_REV.lbInd, margemRealP13: 1.53, margemRealInd: 1.71 },
    metasConsultor: Object.fromEntries(CONSULTORES_REV.map(c => [c.cod, { ...c.meta }])),
    lancamentos: [
      { codRep: '7001', tipo: 'vasilhame', quantidade: 0, valor: 440 },
      { codRep: '91002', tipo: 'expansao', quantidade: 1, valor: 0, classe: 'III+' },
    ],
    dsrPct: 0.3043,
  };
}
