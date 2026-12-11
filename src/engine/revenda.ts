// Módulo REV (Revenda). Regras do e-mail de 07/12/2026 (Gerência de Desenvolvimento de
// Negócios) e do documento "Processo de Comissão – Revenda Canoas" (09/12/2026).
// Todos os valores são calculados SEM DSR; o DSR entra no final sobre o total.
// Funções puras, no mesmo padrão de calculos.ts: devolvem valor + passos em português.
// Regras ainda sem resposta da Gerência ficam marcadas em PENDENCIAS_REV ("a confirmar").
import { r2 } from './calendario';

export type ProdutoRev = 'P2' | 'P5' | 'P13' | 'P20' | 'P45' | 'P90';
export type TipoLoja = 'padronizada' | 'nao_padronizada' | 'vasilhame';

const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Taxa por unidade: mostra todas as casas (R$ 0,055), para a conta do extrato fechar à mão. */
const taxa = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const num = (v: number) => v.toLocaleString('pt-BR');
const pct = (v: number, d = 1) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';

/** Itens do ESFT0015 → produto (documento do Fábio, etapa 2). Vazios ficam em ITENS_VASILHAME. */
export const ITEM_PRODUTO: Record<string, ProdutoRev> = {
  'GC0013': 'P13', 'GC0020': 'P20', 'GC0045': 'P45',
};
/** Cilindro vazio: P13 = PI0008 (documento do Fábio) e P0013.000 (planilha de vasilhame do supervisor Tiago, out/2026);
 *  P45 = P0045.000. Os demais códigos (P20, P90) estão na tabela de itens do TOTVS e ainda não foram informados. */
export const ITENS_VASILHAME: Record<string, ProdutoRev> = { 'PI0008': 'P13', 'P0013.000': 'P13', 'P0045.000': 'P45' };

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
  /** true quando o Representante 2 foi completado pelo administrador */
  rep2Manual?: boolean;
}

export interface ApuracaoVolumes {
  /** volume total da base (un), sem vasilhame */
  base: Partial<Record<ProdutoRev, number>>;
  /** volume da carteira de cada Representante 2, por produto e tipo de loja */
  porRep2: Record<string, Partial<Record<ProdutoRev, { pad: number; nao: number }>>>;
  /** vasilhame vendido (canal 908 ou item de cilindro vazio), por produto de cilindro */
  vasilhame: Partial<Record<ProdutoRev, number>>;
  /** linhas de vasilhame com o preço unitário da nota: base da comissão do supervisor por faixa de preço */
  vasilhameLinhas: { codRep: string; codRep2?: string; codCliente: string; produto: ProdutoRev; quantidade: number; precoUnit: number | null }[];
  /** o que não pôde ser classificado: nunca é somado por palpite */
  semClassificacao: { itens: Record<string, number>; canais: Record<string, number>; semRep2: number };
}

/** Transforma as linhas do ESFT0015 nos volumes que o cálculo usa. Item comparado em UPPER. */
export function apurarVolumes(linhas: LinhaVendaRev[]): ApuracaoVolumes {
  const out: ApuracaoVolumes = { base: {}, porRep2: {}, vasilhame: {}, vasilhameLinhas: [], semClassificacao: { itens: {}, canais: {}, semRep2: 0 } };
  for (const l of linhas) {
    const item = l.item.trim().toUpperCase();
    const tipo = CANAL_TIPO[l.codCanal];
    // Vasilhame = item de cilindro vazio OU canal de venda de vasilhame (documento do Fábio, etapa 1).
    if (tipo === 'vasilhame' || ITENS_VASILHAME[item]) {
      const prod = ITENS_VASILHAME[item] ?? ITEM_PRODUTO[item];
      if (!prod) { out.semClassificacao.itens[item] = (out.semClassificacao.itens[item] ?? 0) + l.quantidade; continue; }
      out.vasilhame[prod] = (out.vasilhame[prod] ?? 0) + l.quantidade;
      out.vasilhameLinhas.push({ codRep: l.codRep, codRep2: l.codRep2, codCliente: l.codCliente, produto: prod, quantidade: l.quantidade, precoUnit: l.quantidade > 0 && l.valor > 0 ? l.valor / l.quantidade : null });
      continue;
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
  /** reativação Gasbom (lojas fechadas e troca de operador): por loja, ao consultor */
  gasbomPorLoja: number;
  /** o supervisor recebe este percentual do que os consultores receberam no plano de expansão e no Gasbom */
  supPctCampanhas: number;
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
  gasbomPorLoja: 1000, supPctCampanhas: 0.6,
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
  { id: 'R22', tema: 'Faixa do supervisor por indicador', entendimento: 'P13 pela faixa do volume de P13 (até 180.000 un) e Industrial pela do volume Industrial (até 200.000 kg), como na planilha do supervisor; Canoas cai na Faixa 1 nos dois', com: 'Andressa' },
  { id: 'R23', tema: 'Comissão de vasilhame pelo preço unitário da nota', entendimento: 'Tabela de faixas de preço (vigência 08/2023) aplicada ao Vl.Unit da NF; a planilha de out/2026 tem valores unitários digitados que não seguem a tabela', com: 'Andressa' },
  { id: 'R24', tema: 'Canal de venda na nota: 999 (ex.: cliente CONSIGAZ RS, transferência entre filiais) e 0 são a maior parte das linhas de Canoas em out/2026; 902/903 são minoria', entendimento: 'Conferido no Datasul em 09/12/2026. Linhas fora de 902/903/908 entram no volume da base e aparecem nos avisos, sem ir para consultor. Confirmar se 999 (transferência) deve sair do volume e de onde o ESFT0015 tira o canal da loja', com: 'Fábio' },
  { id: 'R25', tema: 'Origem do Representante 2 (carteira do consultor)', entendimento: 'Lido de ext-emitente."cod-repres-capta" (ems2esp). Em Canoas, out/2026, os 39 clientes dos canais 902/903 se dividem entre 70056, 91110, 90407 (supervisor), 99112, 91263 e 1999 (Paolo, genérico); o Rep. 1 da nota é sempre 90091 (REVENDA)', com: 'Fábio' },
  { id: 'R26', tema: 'Botijão vendido pela Revenda (itens PA9002, PA9004, PA9005)', entendimento: 'No cadastro de itens são Botijão P-13, P-20 e P-45. Em Canoas, nov/2026, somaram cerca de 78 mil unidades nos canais 902/903 e hoje ficam fora do cálculo (nada é pago por palpite). Entram como vasilhame, com a tabela por faixa de preço?', com: 'Fábio' },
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
    passos.push(`${prod}: ${num(q)} un × ${taxa(p.internoPorUn[prod])} = ${brl(v)}`);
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
  /** lojas de reativação Gasbom (R$ 1.000 por loja) */
  gasbomLojas?: number;
  /** comissão de vasilhame vendido pelo consultor (planilha de controle, por faixa de preço) */
  vasilhame?: number;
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
    passos.push(`${k}: ${num(total)} un ${k === 'P90' ? '' : `de meta ${num(meta)} (${sup ? 'superada' : 'não atingida'}): `}padronizada ${num(v.pad)} × ${taxa(t.pad[i])} + não padronizada ${num(v.nao)} × ${taxa(t.nao[i])} = ${brl(val)}`);
  }
  cat['Comissão por unidade'] = r2(vol);
  const exp = e.expansoes.reduce((s, x) => s + (x.classe === 'III+' ? p.expansaoClasseIII : p.expansaoClasseI_II), 0);
  cat['Expansão da rede'] = exp; cat['Novos negócios (grupo N.N)'] = e.nnLojas * p.nnPorLoja;
  if (exp) passos.push(`Expansão: ${e.expansoes.length} loja(s) = ${brl(exp)}`);
  if (e.nnLojas) passos.push(`N.N: ${e.nnLojas} × ${brl(p.nnPorLoja)} = ${brl(e.nnLojas * p.nnPorLoja)}`);
  const gas = (e.gasbomLojas ?? 0) * p.gasbomPorLoja;
  if (gas) { cat['Reativação Gasbom'] = gas; passos.push(`Gasbom: ${e.gasbomLojas} loja(s) × ${brl(p.gasbomPorLoja)} = ${brl(gas)}`); }
  if (e.vasilhame) { cat['Vasilhame vendido'] = r2(e.vasilhame); passos.push(`Vasilhame vendido (planilha de controle): ${brl(e.vasilhame)}`); }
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
/** Faixa de cada indicador, como na planilha do supervisor: P13 pelo volume de P13, Industrial pelo volume Industrial. */
export function faixasDaBase(volP13Mes: number, kgIndMes: number, p: ParamsRev = PARAMS_REV): { p13: 1 | 2; ind: 1 | 2 } {
  return { p13: volP13Mes <= p.supervisor.limiteP13 ? 1 : 2, ind: kgIndMes <= p.supervisor.limiteIndKg ? 1 : 2 };
}
export interface EntradaSupervisor {
  /** 1 ou 2 para os dois indicadores, ou a faixa de cada um */
  faixa: 1 | 2 | { p13: 1 | 2; ind: 1 | 2 };
  metaVolP13: number; realVolP13: number; metaVolIndKg: number; realVolIndKg: number;
  /** lucro bruto: P13 = un × 13 kg × margem/kg; Industrial = kg × margem/kg (margem vem da Controladoria até o dia 10) */
  metaLbP13: number; realLbP13: number; metaLbInd: number; realLbInd: number;
  vasilhame: number; planoExpansao: number; gasbom: number;
}
export function lucroBrutoP13(un: number, margemKg: number) { return r2(un * 13 * margemKg); }
export function lucroBrutoInd(kg: number, margemKg: number) { return r2(kg * margemKg); }
export function calcSupervisor(e: EntradaSupervisor, p: ParamsRev = PARAMS_REV) {
  const fx = typeof e.faixa === 'number' ? { p13: e.faixa, ind: e.faixa } : e.faixa;
  const tab = (n: 1 | 2) => (n === 1 ? p.supervisor.faixa1 : p.supervisor.faixa2);
  const f = { p13: tab(fx.p13).p13, ind: tab(fx.ind).ind };
  const itens: { nome: string; ating: number; valor: number }[] = [];
  const mk = (nome: string, real: number, meta: number, tab: number[]) => {
    // Sem meta informada não há atingimento: nada é pago por palpite (achado no teste real de nov/2026, Canoas).
    if (!(meta > 0)) { itens.push({ nome, ating: NaN, valor: 0 }); return 0; }
    const ating = real / meta; const valor = tab[indiceFaixa(ating)];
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
  const passos = [fx.p13 === fx.ind ? `Faixa ${fx.p13} da base` : `Faixa ${fx.p13} no P13 e Faixa ${fx.ind} no Industrial`, ...itens.map(i => Number.isNaN(i.ating) ? `${i.nome}: meta não informada, aguardando a matriz de metas → R$ 0,00` : `${i.nome}: atingimento ${pct(i.ating)} → ${brl(i.valor)}`)];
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

/** Comissão de vasilhame do supervisor: sobre qualquer venda de vasilhame da base, pela tabela do supervisor
 *  aplicada ao preço unitário da nota (R23, a confirmar). Linha sem preço não é paga: vira aviso. */
export function vasilhameSupervisor(linhas: ApuracaoVolumes['vasilhameLinhas']) {
  let total = 0; const passos: string[] = []; let semPreco = 0;
  const unit = (prod: ProdutoRev, preco: number) => (prod === 'P20' ? comissaoVasilhameP20(preco) : prod === 'P45' ? comissaoVasilhameP45(preco) : prod === 'P13' ? comissaoVasilhameP13Supervisor(preco) : 0);
  const acc: Record<string, { q: number; v: number }> = {};
  for (const l of linhas) {
    if (l.precoUnit == null) { semPreco += l.quantidade; continue; }
    const u = unit(l.produto, l.precoUnit); const v = l.quantidade * u; total += v;
    const k = `${l.produto} a ${brl(u)}/un`; (acc[k] ??= { q: 0, v: 0 }); acc[k].q += l.quantidade; acc[k].v += v;
  }
  for (const [k, x] of Object.entries(acc)) passos.push(`Vasilhame ${k}: ${num(x.q)} un = ${brl(x.v)}`);
  if (semPreco) passos.push(`${num(semPreco)} un de vasilhame sem preço na nota: não pagas`);
  return { total: r2(total), passos, semPreco };
}

// ---------- apuração completa do mês (dados do banco ou da demonstração) ----------
export type FuncaoRev = 'interno' | 'consultor' | 'supervisor';
export type TipoLancRev = 'vasilhame' | 'padronizacao_direto' | 'padronizacao_terceiro' | 'expansao' | 'nn' | 'gasbom';
export interface DadosRevendaMes {
  competencia: string; codEstabel: string; nomeBase: string;
  linhas: LinhaVendaRev[];
  equipe: { codRep: string; funcao: FuncaoRev; nome: string; matricula?: string }[];
  /** matriz de metas da base (início do mês) + margem realizada da Controladoria (até o dia 10) */
  metas?: { metaP13: number; metaP20: number; metaP45: number; metaIndKg?: number | null; lbOrcadoP13: number; lbOrcadoInd: number; margemRealP13?: number | null; margemRealInd?: number | null };
  metasConsultor: Record<string, Partial<Record<'P13' | 'P20' | 'P45' | 'P90', number>>>;
  lancamentos: { codRep: string; tipo: TipoLancRev; quantidade: number; valor: number; classe?: string | null }[];
  /** DSR da localidade no mês do pagamento (fração); null = ainda não informado */
  dsrPct: number | null;
}
export interface PessoaRev { codRep: string; nome: string; funcao: FuncaoRev; matricula?: string; categorias: Record<string, number>; totalSemDSR: number; dsr: number; total: number; passos: string[] }

export function apurarRevendaMes(d: DadosRevendaMes, p: ParamsRev = PARAMS_REV) {
  const avisos: string[] = [];
  const vol = apurarVolumes(d.linhas);
  const base = vol.base;
  const volP13 = (base.P2 ?? 0) + (base.P5 ?? 0) + (base.P13 ?? 0);
  const kgInd = (base.P20 ?? 0) * 20 + (base.P45 ?? 0) * 45;
  const faixa = faixasDaBase(volP13, kgInd, p);
  const dsrPct = d.dsrPct ?? 0;
  if (d.dsrPct == null) avisos.push('DSR da localidade no mês do pagamento não informado (tabela dsr_localidade): totais sem DSR');
  const sc = vol.semClassificacao;
  if (sc.semRep2) avisos.push(`${num(sc.semRep2)} un sem Representante 2: contam no volume da base, mas não vão para nenhum consultor`);
  for (const [c, q] of Object.entries(sc.canais)) avisos.push(`${num(q)} un no canal ${c}, que não está na tabela de canais: fora da carteira dos consultores`);
  for (const [i, q] of Object.entries(sc.itens)) avisos.push(`${num(q)} un do item ${i}, sem produto definido: fora do cálculo`);
  const m = d.metas;
  if (!m) avisos.push('Matriz de metas da base não informada (tabela revenda_metas): bônus e faixas do supervisor ficam sem meta');
  const metaIndKg = m ? (m.metaIndKg ?? m.metaP20 * 20 + m.metaP45 * 45) : 0;
  const lanc = (cod: string, tipo: TipoLancRev) => d.lancamentos.filter(l => l.codRep === cod && l.tipo === tipo);
  const soma = (xs: { quantidade: number; valor: number }[], campo: 'quantidade' | 'valor') => xs.reduce((s, x) => s + (Number(x[campo]) || 0), 0);
  const fechar = (e: DadosRevendaMes['equipe'][number], r: { categorias: Record<string, number>; totalSemDSR: number; passos: string[] }): PessoaRev => {
    const t = aplicarDSR(r.totalSemDSR, dsrPct);
    return { codRep: e.codRep, nome: e.nome, funcao: e.funcao, matricula: e.matricula, categorias: r.categorias, totalSemDSR: r.totalSemDSR, dsr: t.dsr, total: t.total, passos: [...r.passos, ...(d.dsrPct == null ? [] : t.passos)] };
  };
  const pessoas: PessoaRev[] = [];
  const consultores = d.equipe.filter(e => e.funcao === 'consultor');
  const resCons = consultores.map(e => {
    const meta = d.metasConsultor[e.codRep] ?? {};
    if (!d.metasConsultor[e.codRep]) avisos.push(`${e.nome}: sem meta individual (tabela revenda_metas_consultor): paga como "meta não atingida"`);
    const r = calcConsultor({
      volume: vol.porRep2[e.codRep] ?? {}, meta,
      expansoes: lanc(e.codRep, 'expansao').flatMap(l => Array.from({ length: Math.max(1, Math.round(l.quantidade || 1)) }, () => ({ classe: (l.classe === 'I' || l.classe === 'II' ? l.classe : 'III+') as 'I' | 'II' | 'III+' }))),
      nnLojas: soma(lanc(e.codRep, 'nn'), 'quantidade'), gasbomLojas: soma(lanc(e.codRep, 'gasbom'), 'quantidade'),
      vasilhame: soma(lanc(e.codRep, 'vasilhame'), 'valor'),
    }, p);
    pessoas.push(fechar(e, r));
    return r;
  });
  for (const e of d.equipe.filter(x => x.funcao === 'interno')) {
    const r = calcInterno({
      volumeBase: base, metaBaseP13: m?.metaP13 ?? 0, metaBaseIndKg: metaIndKg,
      vasilhame: { p13: soma(lanc(e.codRep, 'vasilhame'), 'valor'), p20p45: 0 },
      padronizacoes: { direto: soma(lanc(e.codRep, 'padronizacao_direto'), 'quantidade'), terceiro: soma(lanc(e.codRep, 'padronizacao_terceiro'), 'quantidade') },
    }, p);
    pessoas.push(fechar(e, r));
  }
  for (const e of d.equipe.filter(x => x.funcao === 'supervisor')) {
    const temMargem = m?.margemRealP13 != null && m?.margemRealInd != null;
    if (m && !temMargem) avisos.push('Margem realizada da Controladoria ainda não informada (chega até o dia 10): o lucro bruto do supervisor fica sem atingimento');
    const vas = vasilhameSupervisor(vol.vasilhameLinhas);
    if (vas.semPreco) avisos.push(`${num(vas.semPreco)} un de vasilhame sem preço na nota: fora da comissão do supervisor`);
    const campanhas = resCons.reduce((s, r) => s + (r.categorias['Expansão da rede'] ?? 0) + (r.categorias['Novos negócios (grupo N.N)'] ?? 0), 0);
    const gasCons = resCons.reduce((s, r) => s + (r.categorias['Reativação Gasbom'] ?? 0), 0);
    const r = calcSupervisor({
      faixa, metaVolP13: m?.metaP13 ?? 0, realVolP13: volP13, metaVolIndKg: metaIndKg, realVolIndKg: kgInd,
      metaLbP13: m?.lbOrcadoP13 ?? 0, realLbP13: temMargem ? lucroBrutoP13(volP13, m!.margemRealP13!) : 0,
      metaLbInd: m?.lbOrcadoInd ?? 0, realLbInd: temMargem ? lucroBrutoInd(kgInd, m!.margemRealInd!) : 0,
      vasilhame: vas.total, planoExpansao: r2(campanhas * p.supPctCampanhas), gasbom: r2(gasCons * p.supPctCampanhas),
    }, p);
    r.passos.push(...vas.passos);
    if (campanhas) r.passos.push(`Plano de expansão: ${pct(p.supPctCampanhas, 0)} de ${brl(campanhas)} dos consultores`);
    if (gasCons) r.passos.push(`Gasbom: ${pct(p.supPctCampanhas, 0)} de ${brl(gasCons)} dos consultores`);
    pessoas.push(fechar(e, r));
  }
  if (!d.equipe.length) avisos.push('Nenhuma pessoa cadastrada na equipe da Revenda desta base (tabela revenda_equipe)');
  const ordem: Record<FuncaoRev, number> = { supervisor: 0, interno: 1, consultor: 2 };
  pessoas.sort((a, b) => ordem[a.funcao] - ordem[b.funcao] || a.nome.localeCompare(b.nome));
  return { pessoas, avisos, volumes: vol, volP13, kgInd, faixa, metaIndKg };
}

// ---------- monta o mês a partir do conjunto de dados (banco ou importação) ----------
type DsRev = Pick<import('./types').Dataset, 'vendasRevenda' | 'revendaEquipe' | 'revendaMetas' | 'revendaMetasConsultor' | 'revendaLancamentos' | 'bases' | 'dsrLocalidade' | 'manual'>;

/** DSR por localidade: a tabela da Folha vale; o que o administrador completou só entra onde ela não tem o mês. */
export function dsrComManual(ds: Pick<import('./types').Dataset, 'dsrLocalidade' | 'manual'>): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const [loc, m] of Object.entries(ds.manual?.dsr ?? {})) out[loc] = { ...m };
  for (const [loc, m] of Object.entries(ds.dsrLocalidade ?? {})) out[loc] = { ...(out[loc] ?? {}), ...m };
  return out;
}

/** Equipe da Revenda da base: a tabela revenda_equipe vale; o administrador completa quem não está nela. */
export function equipeRevendaBase(ds: DsRev, codEstabel: string) {
  const real = (ds.revendaEquipe ?? []).filter(e => e.codEstabel === codEstabel);
  const cods = new Set(real.map(e => e.codRep));
  const man = Object.values(ds.manual?.equipeRev ?? {}).filter(e => e.codEstabel === codEstabel && !cods.has(e.codRep)).map(e => ({ ...e, chave: `${e.codEstabel}|${e.codRep}`, ativo: true, manual: true as const }));
  return [...real.map(e => ({ ...e, manual: false as const })), ...man];
}

/** Carteira: o Representante 2 do TOTVS vale; o administrador completa os clientes que vieram sem ele. */
export function rep2Efetivo(ds: DsRev, l: LinhaVendaRev): { codRep2?: string; manual: boolean } {
  if (l.codRep2) return { codRep2: l.codRep2, manual: false };
  const m = ds.manual?.carteira?.[`${l.codEstabel}|${l.codCliente}`]?.codRep2;
  return m ? { codRep2: m, manual: true } : { manual: false };
}

/** Mês seguinte (AAAA-MM): o DSR é o do mês do pagamento. */
export const mesSeguinte = (comp: string) => { const [a, m] = comp.split('-').map(Number); return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`; };
const semAc = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** DSR da localidade da base no mês do pagamento. Aceita a localidade como "Canoas-RS", "Canoas" ou o código da base. */
export function dsrDaBase(ds: DsRev, codEstabel: string, competencia: string): number | null {
  const tab = dsrComManual(ds); const pag = mesSeguinte(competencia);
  const b = ds.bases.find(x => x.id === codEstabel);
  const candidatos = [b ? `${b.nome}-${b.uf}` : '', b?.nome ?? '', codEstabel].filter(Boolean).map(semAc);
  for (const [loc, meses] of Object.entries(tab)) if (candidatos.includes(semAc(loc)) && meses[pag] != null) return meses[pag];
  return null;
}

/** Meses e bases que têm vendas da Revenda carregadas (para os seletores da tela). */
export function mesesRevenda(ds: DsRev) {
  const m = new Map<string, Set<string>>();
  for (const l of ds.vendasRevenda ?? []) (m.get(l.competencia) ?? m.set(l.competencia, new Set()).get(l.competencia)!).add(l.codEstabel);
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([competencia, bases]) => ({ competencia, bases: [...bases].sort() }));
}

export function montarDadosRevenda(ds: DsRev, competencia: string, codEstabel: string): DadosRevendaMes {
  const equipe = equipeRevendaBase(ds, codEstabel).filter(e => e.ativo !== false);
  const cods = new Set(equipe.map(e => e.codRep));
  const mt = (ds.revendaMetas ?? []).find(x => x.competencia === competencia && x.codEstabel === codEstabel) ?? ds.manual?.metasRev?.[`${competencia}|${codEstabel}`];
  const b = ds.bases.find(x => x.id === codEstabel);
  return {
    competencia, codEstabel, nomeBase: b?.nome ?? codEstabel,
    linhas: (ds.vendasRevenda ?? []).filter(l => l.competencia === competencia && l.codEstabel === codEstabel).map(l => { if (l.codRep2) return l; const r = rep2Efetivo(ds, l); return r.codRep2 ? { ...l, codRep2: r.codRep2, rep2Manual: true } : l; }),
    equipe: equipe.map(e => ({ codRep: e.codRep, funcao: e.funcao, nome: e.nome, matricula: e.matricula ?? undefined })),
    metas: mt ? { metaP13: mt.metaP13, metaP20: mt.metaP20, metaP45: mt.metaP45, metaIndKg: mt.metaIndKg, lbOrcadoP13: mt.lbOrcadoP13, lbOrcadoInd: mt.lbOrcadoInd, margemRealP13: mt.margemRealP13, margemRealInd: mt.margemRealInd } : undefined,
    metasConsultor: Object.fromEntries((ds.revendaMetasConsultor ?? []).filter(x => x.competencia === competencia && cods.has(x.codRep)).map(x => [x.codRep, { P13: x.P13, P20: x.P20, P45: x.P45, P90: x.P90 }])),
    lancamentos: (ds.revendaLancamentos ?? []).filter(x => x.competencia === competencia && cods.has(x.codRep)).map(x => ({ codRep: x.codRep, tipo: x.tipo, quantidade: x.quantidade, valor: x.valor, classe: x.classe })),
    dsrPct: dsrDaBase(ds, codEstabel, competencia),
  };
}

export interface OrigemVenda { codCliente: string; produto: ProdutoRev | 'vasilhame' | '?'; tipoLoja: string; quantidade: number; valor: number; rep2Manual: boolean }
const TIPO_ROT: Record<string, string> = { padronizada: 'Loja padronizada', nao_padronizada: 'Loja não padronizada', vasilhame: 'Vasilhame' };

/**
 * De onde veio o volume de cada pessoa, cliente a cliente (para o extrato "Minha comissão").
 * Consultor: clientes da carteira dele (Representante 2). Vendedor interno: vendas em que ele é o Representante 1.
 * Supervisor: a base inteira.
 */
export function origemDaPessoa(ds: DsRev, d: DadosRevendaMes, codRep: string, funcao: FuncaoRev): OrigemVenda[] {
  const m = new Map<string, OrigemVenda>();
  for (const l of d.linhas) {
    const r2 = rep2Efetivo(ds, l);
    const minha = funcao === 'supervisor' || (funcao === 'consultor' ? r2.codRep2 === codRep : l.codRep === codRep);
    if (!minha) continue;
    const it = String(l.item ?? '').trim().toUpperCase();
    const vas = ITENS_VASILHAME[it];
    const produto = vas ? 'vasilhame' : ITEM_PRODUTO[it] ?? '?';
    const tipoLoja = TIPO_ROT[CANAL_TIPO[l.codCanal] ?? ''] ?? `Canal ${l.codCanal}`;
    const k = `${l.codCliente}|${produto}|${tipoLoja}`;
    const o = m.get(k) ?? { codCliente: l.codCliente, produto, tipoLoja, quantidade: 0, valor: 0, rep2Manual: !!l.rep2Manual || r2.manual };
    o.quantidade += l.quantidade; o.valor += l.valor || 0; m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.quantidade - a.quantidade);
}

/** Clientes da base que vieram sem Representante 2 (nem do TOTVS, nem completados): para a tela "Dados a completar". */
export function clientesSemRep2(ds: DsRev, competencia: string, codEstabel: string) {
  const m = new Map<string, { codCliente: string; quantidade: number; codRep1: string }>();
  for (const l of ds.vendasRevenda ?? []) {
    if (l.competencia !== competencia || l.codEstabel !== codEstabel || ITENS_VASILHAME[String(l.item ?? '').trim().toUpperCase()]) continue;
    if (rep2Efetivo(ds, l).codRep2) continue;
    const o = m.get(l.codCliente) ?? { codCliente: l.codCliente, quantidade: 0, codRep1: l.codRep };
    o.quantidade += l.quantidade; m.set(l.codCliente, o);
  }
  return [...m.values()].sort((a, b) => b.quantidade - a.quantidade);
}

/** Códigos de representante que aparecem nas vendas da base e não estão na equipe da Revenda. */
export function repsSemEquipe(ds: DsRev, competencia: string, codEstabel: string) {
  const eq = new Set(equipeRevendaBase(ds, codEstabel).map(e => e.codRep));
  const out = new Map<string, number>();
  for (const l of ds.vendasRevenda ?? []) {
    if (l.competencia !== competencia || l.codEstabel !== codEstabel) continue;
    for (const c of [l.codRep, l.codRep2]) if (c && !eq.has(c)) out.set(c, (out.get(c) ?? 0) + l.quantidade);
  }
  return [...out.entries()].map(([codRep, quantidade]) => ({ codRep, quantidade })).sort((a, b) => b.quantidade - a.quantidade);
}
