// Módulo REV (Revenda). Regras do e-mail de 07/12/2026 (Gerência de Desenvolvimento de
// Negócios) e do documento "Processo de Comissão – Revenda Canoas" (09/12/2026).
// Todos os valores são calculados SEM DSR; o DSR entra no final sobre o total.
// Funções puras, no mesmo padrão de calculos.ts: devolvem valor + passos em português.
// Regras ainda sem resposta da Gerência ficam marcadas em PENDENCIAS_REV ("a confirmar").
import { r2 } from './calendario';

export type ProdutoRev = 'P2' | 'P5' | 'P13' | 'P20' | 'P45' | 'P90';
export type TipoLoja = 'padronizada' | 'nao_padronizada' | 'vasilhame';

const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v: number) => v.toLocaleString('pt-BR');
const pct = (v: number, d = 1) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';

/** Itens do ESFT0015 → produto (documento do Fábio, etapa 2). Vazios ficam em ITENS_VASILHAME. */
export const ITEM_PRODUTO: Record<string, ProdutoRev> = {
  'GC0013': 'P13', 'GC0020': 'P20', 'GC0045': 'P45',
};
/** Cilindro vazio: P13 = PI0008, P45 = P0045.000; os demais códigos estão na tabela de itens (a obter da TI). */
export const ITENS_VASILHAME: Record<string, ProdutoRev> = { 'PI0008': 'P13', 'P0045.000': 'P45' };

/** Mesmo produto para fins de pagamento: P2 e P5 pagam como P13. */
export const comoP13 = (p: ProdutoRev): ProdutoRev => (p === 'P2' || p === 'P5' ? 'P13' : p);

/** cod-canal-venda → tipo de loja (informado pelo supervisor em 09/12/2026; 902/903 a confirmar, R21).
 *  Canal fora desta tabela NÃO é classificado: vai para `semClassificacao` na apuração. */
export const CANAL_TIPO: Record<string, TipoLoja> = { '902': 'padronizada', '903': 'nao_padronizada', '908': 'vasilhame' };

/** Linha do ESFT0015 agregada por mês, estabelecimento, cliente, representantes, canal e item (tabela entrada.vendas_revenda). */
export interface LinhaVendaRev {
  competencia: string; codEstabel: string; codCliente: string;
  codRep: string; codRep2?: string; codCanal: string; item: string;
  quantidade: number; valor: number;
}

export interface ApuracaoVolumes {
  /** volume total da base (un), sem vasilhame */
  base: Partial<Record<ProdutoRev, number>>;
  /** volume da carteira de cada Representante 2, por produto e tipo de loja */
  porRep2: Record<string, Partial<Record<ProdutoRev, { pad: number; nao: number }>>>;
  /** vasilhame vendido (canal 908), por produto de cilindro */
  vasilhame: Partial<Record<ProdutoRev, number>>;
  /** o que não pôde ser classificado: nunca é somado por palpite */
  semClassificacao: { itens: Record<string, number>; canais: Record<string, number>; semRep2: number };
}

/** Transforma as linhas do ESFT0015 nos volumes que o cálculo usa. Item comparado em UPPER. */
export function apurarVolumes(linhas: LinhaVendaRev[]): ApuracaoVolumes {
  const out: ApuracaoVolumes = { base: {}, porRep2: {}, vasilhame: {}, semClassificacao: { itens: {}, canais: {}, semRep2: 0 } };
  for (const l of linhas) {
    const item = l.item.toUpperCase();
    const tipo = CANAL_TIPO[l.codCanal];
    if (tipo === 'vasilhame') {
      const prod = ITENS_VASILHAME[item] ?? ITEM_PRODUTO[item];
      if (!prod) { out.semClassificacao.itens[item] = (out.semClassificacao.itens[item] ?? 0) + l.quantidade; continue; }
      out.vasilhame[prod] = (out.vasilhame[prod] ?? 0) + l.quantidade; continue;
    }
    const prod = ITEM_PRODUTO[item];
    if (!prod) { out.semClassificacao.itens[item] = (out.semClassificacao.itens[item] ?? 0) + l.quantidade; continue; }
    out.base[prod] = (out.base[prod] ?? 0) + l.quantidade;
    if (!tipo) { out.semClassificacao.canais[l.codCanal] = (out.semClassificacao.canais[l.codCanal] ?? 0) + l.quantidade; continue; }
    if (!l.codRep2) { out.semClassificacao.semRep2 += l.quantidade; continue; }
    const v = ((out.porRep2[l.codRep2] ??= {})[prod] ??= { pad: 0, nao: 0 });
    if (tipo === 'padronizada') v.pad += l.quantidade; else v.nao += l.quantidade;
  }
  return out;
}

export interface ParamsRev {
  /** vendedor interno: R$ por unidade */
  internoPorUn: Record<ProdutoRev, number>;
  internoBonusP13: number; internoBonusInd: number;
  padronizacaoDireto: number; padronizacaoTerceiro: number;
  /** consultor: R$ por unidade [padronizada, não atingida / superada], [não padronizada, não atingida / superada] */
  consultorPorUn: Record<'P13' | 'P20' | 'P45' | 'P90', { pad: [number, number]; nao: [number, number] }>;
  expansaoClasseIII: number; expansaoClasseI_II: number; nnPorLoja: number; nnDias: number;
  /** supervisor: faixas 1 e 2; cada linha = [<90, 90–100, 100–110, >110] */
  supervisor: {
    faixa1: { p13: number[]; ind: number[] }; faixa2: { p13: number[]; ind: number[] };
    limiteP13: number; limiteIndKg: number;
  };
}

export const PARAMS_REV: ParamsRev = {
  internoPorUn: { P2: 0.005, P5: 0.005, P13: 0.005, P20: 0.01, P45: 0.02, P90: 0.04 },
  internoBonusP13: 350, internoBonusInd: 150,
  padronizacaoDireto: 350, padronizacaoTerceiro: 150,
  consultorPorUn: {
    P13: { pad: [0.055, 0.062], nao: [0.033, 0.037] },
    P20: { pad: [0.085, 0.095], nao: [0.05, 0.057] },
    P45: { pad: [0.19, 0.213], nao: [0.1144, 0.128] },
    P90: { pad: [0.38, 0.38], nao: [0.23, 0.23] },
  },
  expansaoClasseIII: 1700, expansaoClasseI_II: 800, nnPorLoja: 1000, nnDias: 180,
  supervisor: {
    faixa1: { p13: [896, 1680, 2350, 2570], ind: [224, 670, 1000, 1230] },
    faixa2: { p13: [1000, 1880, 2630, 2880], ind: [250, 750, 1120, 1380] },
    limiteP13: 180000, limiteIndKg: 200000,
  },
};

/** Regras sem resposta definitiva: aparecem como "a confirmar" na tela e no Checklist. */
export const PENDENCIAS_REV: { id: string; tema: string; entendimento: string; com: string }[] = [
  { id: 'R7', tema: 'Classe do cliente (I, II, III)', entendimento: 'Informada pelo supervisor; o ESFT0015 não traz a classe', com: 'Andressa' },
  { id: 'R8', tema: 'Histórico mínimo de compra para expansão', entendimento: 'Sem mínimo; paga uma vez no mês do contrato', com: 'Andressa' },
  { id: 'R9', tema: 'Identificação das lojas do grupo N.N', entendimento: 'Coluna Grp Empresarial do ESFT0015', com: 'Andressa' },
  { id: 'R13', tema: 'P2 e P5 contam na meta de P13', entendimento: 'Contam como P13', com: 'Andressa' },
  { id: 'R15', tema: 'Meta proporcional (admissão, férias, afastamento)', entendimento: 'Meta integral, sem proporção', com: 'Andressa' },
  { id: 'R18', tema: 'Tabelas de vasilhame (vigência 08/2023) ainda valem', entendimento: 'Valem como na planilha', com: 'Andressa' },
  { id: 'R19', tema: 'Plano de expansão: R$ 2.800/1.500 da planilha ou R$ 1.700/800 do e-mail', entendimento: 'E-mail de 07/12', com: 'Andressa' },
  { id: 'R20', tema: 'Supervisor 60% do plano de expansão e do Gasbom', entendimento: '60% do que cada consultor recebeu no mês', com: 'Andressa' },
  { id: 'R21', tema: 'Canais 902 (vinculado PAD) e 903 (independente) são padronizada e não padronizada', entendimento: '902 = padronizada, 903 = não padronizada, 908 = vasilhame', com: 'Fábio' },
];

// ---------- vendedor interno ----------
export interface EntradaInterno {
  /** volume faturado da base no mês (un), sem descontar devolução */
  volumeBase: Partial<Record<ProdutoRev, number>>;
  metaBaseP13: number; metaBaseIndKg: number;
  /** comissão de vasilhame vendido pelo interno, já pela faixa de preço (planilha de controle) */
  vasilhame: { p13: number; p20p45: number };
  padronizacoes: { direto: number; terceiro: number };
}
export function calcInterno(e: EntradaInterno, p: ParamsRev = PARAMS_REV) {
  const passos: string[] = []; const cat: Record<string, number> = {};
  let porUn = 0;
  for (const prod of ['P2', 'P5', 'P13', 'P20', 'P45', 'P90'] as ProdutoRev[]) {
    const q = e.volumeBase[prod] ?? 0; if (!q) continue;
    const v = q * p.internoPorUn[prod]; porUn += v;
    passos.push(`${prod}: ${num(q)} un × ${brl(p.internoPorUn[prod])} = ${brl(v)}`);
  }
  cat['Comissão por unidade'] = r2(porUn);
  const volP13 = (e.volumeBase.P2 ?? 0) + (e.volumeBase.P5 ?? 0) + (e.volumeBase.P13 ?? 0);
  const kgInd = (e.volumeBase.P20 ?? 0) * 20 + (e.volumeBase.P45 ?? 0) * 45;
  const bP13 = e.metaBaseP13 > 0 && volP13 >= e.metaBaseP13 ? p.internoBonusP13 : 0;
  const bInd = e.metaBaseIndKg > 0 && kgInd >= e.metaBaseIndKg ? p.internoBonusInd : 0;
  passos.push(`Bônus P13: ${num(volP13)} de ${num(e.metaBaseP13)} un (${pct(e.metaBaseP13 ? volP13 / e.metaBaseP13 : 0)}) → ${brl(bP13)}`);
  passos.push(`Bônus Industrial: ${num(kgInd)} de ${num(e.metaBaseIndKg)} kg (${pct(e.metaBaseIndKg ? kgInd / e.metaBaseIndKg : 0)}) → ${brl(bInd)}`);
  cat['Bônus de meta P13'] = bP13; cat['Bônus de meta Industrial'] = bInd;
  cat['Vasilhame vendido'] = r2(e.vasilhame.p13 + e.vasilhame.p20p45);
  passos.push(`Vasilhame: P13 ${brl(e.vasilhame.p13)} + P20/P45 ${brl(e.vasilhame.p20p45)} (faixas de preço)`);
  const pad = e.padronizacoes.direto * p.padronizacaoDireto + e.padronizacoes.terceiro * p.padronizacaoTerceiro;
  cat['Padronização de loja'] = pad;
  passos.push(`Padronização: ${e.padronizacoes.direto} direto × ${brl(p.padronizacaoDireto)} + ${e.padronizacoes.terceiro} terceiro × ${brl(p.padronizacaoTerceiro)} = ${brl(pad)}`);
  const total = r2(Object.values(cat).reduce((a, b) => a + b, 0));
  return { categorias: cat, totalSemDSR: total, volP13, kgInd, passos };
}

// ---------- consultor de expansão ----------
export interface EntradaConsultor {
  /** volume da carteira (Representante 2) por produto e tipo de loja, em unidades */
  volume: Partial<Record<ProdutoRev, { pad: number; nao: number }>>;
  meta: Partial<Record<'P13' | 'P20' | 'P45' | 'P90', number>>;
  expansoes: { classe: 'I' | 'II' | 'III+' }[];
  nnLojas: number;
}
export function calcConsultor(e: EntradaConsultor, p: ParamsRev = PARAMS_REV) {
  const passos: string[] = []; const cat: Record<string, number> = {}; const superada: Record<string, boolean> = {};
  const agr: Record<string, { pad: number; nao: number }> = {};
  for (const [prod, v] of Object.entries(e.volume) as [ProdutoRev, { pad: number; nao: number }][]) {
    const k = comoP13(prod) as 'P13' | 'P20' | 'P45' | 'P90';
    agr[k] ??= { pad: 0, nao: 0 }; agr[k].pad += v.pad; agr[k].nao += v.nao;
  }
  let vol = 0;
  for (const k of ['P13', 'P20', 'P45', 'P90'] as const) {
    const v = agr[k]; if (!v) continue;
    const total = v.pad + v.nao, meta = e.meta[k] ?? 0;
    const sup = k === 'P90' ? false : meta > 0 && total >= meta; // P90 paga igual nas duas colunas
    superada[k] = sup; const i = sup ? 1 : 0; const t = p.consultorPorUn[k];
    const val = v.pad * t.pad[i] + v.nao * t.nao[i]; vol += val;
    passos.push(`${k}: ${num(total)} un ${k === 'P90' ? '' : `de meta ${num(meta)} (${sup ? 'superada' : 'não atingida'}): `}padronizada ${num(v.pad)} × ${brl(t.pad[i])} + não padronizada ${num(v.nao)} × ${brl(t.nao[i])} = ${brl(val)}`);
  }
  cat['Comissão por unidade'] = r2(vol);
  const exp = e.expansoes.reduce((s, x) => s + (x.classe === 'III+' ? p.expansaoClasseIII : p.expansaoClasseI_II), 0);
  cat['Expansão da rede'] = exp; cat['Novos negócios (grupo N.N)'] = e.nnLojas * p.nnPorLoja;
  if (exp) passos.push(`Expansão: ${e.expansoes.length} loja(s) = ${brl(exp)}`);
  if (e.nnLojas) passos.push(`N.N: ${e.nnLojas} × ${brl(p.nnPorLoja)} = ${brl(e.nnLojas * p.nnPorLoja)}`);
  const total = r2(Object.values(cat).reduce((a, b) => a + b, 0));
  return { categorias: cat, totalSemDSR: total, superada, passos };
}

/** Meta individual do consultor: meta da base × média da participação dos clientes dele (jan–ago),
 *  arredondada para inteiros pelo maior resto, de modo que a soma feche com a meta da base. */
export function distribuirMeta(metaBase: number, participacoes: number[]) {
  const soma = participacoes.reduce((a, b) => a + b, 0) || 1;
  const brutos = participacoes.map(x => (metaBase * x) / soma);
  const base = brutos.map(Math.floor);
  let resto = Math.round(metaBase) - base.reduce((a, b) => a + b, 0);
  const ordem = brutos.map((b, i) => ({ i, r: b - Math.floor(b) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of ordem) { if (resto <= 0) break; base[o.i]++; resto--; }
  return base;
}

// ---------- supervisor ----------
export const indiceFaixa = (ating: number) => (ating < 0.9 ? 0 : ating < 1 ? 1 : ating < 1.1 ? 2 : 3);
export function faixaDaBase(volP13Mes: number, kgIndMes: number, p: ParamsRev = PARAMS_REV): 1 | 2 {
  return volP13Mes > p.supervisor.limiteP13 && kgIndMes > p.supervisor.limiteIndKg ? 2 : 1;
}
export interface EntradaSupervisor {
  faixa: 1 | 2;
  metaVolP13: number; realVolP13: number; metaVolIndKg: number; realVolIndKg: number;
  /** lucro bruto: P13 = un × 13 kg × margem/kg; Industrial = kg × margem/kg (margem vem da Controladoria até o dia 10) */
  metaLbP13: number; realLbP13: number; metaLbInd: number; realLbInd: number;
  vasilhame: number; planoExpansao: number; gasbom: number;
}
export function lucroBrutoP13(un: number, margemKg: number) { return r2(un * 13 * margemKg); }
export function lucroBrutoInd(kg: number, margemKg: number) { return r2(kg * margemKg); }
export function calcSupervisor(e: EntradaSupervisor, p: ParamsRev = PARAMS_REV) {
  const f = e.faixa === 1 ? p.supervisor.faixa1 : p.supervisor.faixa2;
  const itens: { nome: string; ating: number; valor: number }[] = [];
  const mk = (nome: string, real: number, meta: number, tab: number[]) => {
    const ating = meta > 0 ? real / meta : 0; const valor = tab[indiceFaixa(ating)];
    itens.push({ nome, ating, valor }); return valor;
  };
  mk('Volume P13', e.realVolP13, e.metaVolP13, f.p13);
  mk('Volume Industrial', e.realVolIndKg, e.metaVolIndKg, f.ind);
  mk('Lucro bruto P13', e.realLbP13, e.metaLbP13, f.p13);
  mk('Lucro bruto Industrial', e.realLbInd, e.metaLbInd, f.ind);
  const cat: Record<string, number> = {};
  for (const i of itens) cat[i.nome] = i.valor;
  cat['Venda de vasilhame'] = e.vasilhame; cat['Plano de expansão'] = e.planoExpansao; cat['Reativação Gasbom'] = e.gasbom;
  const total = r2(Object.values(cat).reduce((a, b) => a + b, 0));
  const passos = [`Faixa ${e.faixa} da base`, ...itens.map(i => `${i.nome}: atingimento ${pct(i.ating)} → ${brl(i.valor)}`)];
  return { categorias: cat, totalSemDSR: total, itens, passos };
}

/** DSR: percentual da localidade no mês do pagamento, sobre o total sem DSR. */
export function aplicarDSR(totalSemDSR: number, dsrPct: number) {
  const dsr = r2(totalSemDSR * dsrPct);
  return { dsr, total: r2(totalSemDSR + dsr), passos: [`${brl(totalSemDSR)} × ${pct(dsrPct, 2)} = ${brl(dsr)} de DSR; total ${brl(r2(totalSemDSR + dsr))}`] };
}

// ---------- vasilhame (tabela vigência 08/2023; a confirmar, R18) ----------
/** Vendedor: P13 por faixa de preço de venda (comissão por cilindro). */
export function comissaoVasilhameP13Vendedor(preco: number) {
  return preco < 120 ? 0.2 : preco < 125 ? 0.4 : preco < 130 ? 0.7 : 1;
}
export function comissaoVasilhameP13Supervisor(preco: number) {
  return preco < 120 ? 0.2 : preco < 130 ? 0.35 : 0.7;
}
export function comissaoVasilhameP20(preco: number) { return preco < 601 ? 1.2 : preco < 635 ? 2.1 : 4; }
export function comissaoVasilhameP45(preco: number) { return preco < 421 ? 1.2 : preco <= 450 ? 3.2 : 5; }
