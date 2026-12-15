// Módulo LIC (Licitações). Regras deduzidas da planilha "Comissões Modelo Area de licitação" e do
// fechamento de novembro/2026 (Analista, Assistente e Supervisora). Funções puras: devolvem valor +
// passos em português. Valores SEM DSR; o DSR entra no final sobre o total (mesmo padrão da Revenda).
// Regras que a planilha não deixa claras ficam em PENDENCIAS_LIC ("a confirmar") e nunca são inventadas.
import { aplicarDSR } from './revenda';

export type PapelLic = 'analista' | 'assistente' | 'supervisora';

const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const pct = (v: number, d = 2) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';

/** Percentuais por papel. Assistente = percentual do Analista (novos/renovação) × fator M1 (15%). */
export interface ParamsLic {
  novosAlto: number; novosBaixo: number; renovacao: number; dispensas: number; reajuste: number; pecas: number;
}
export const FATOR_ASSISTENTE = 0.15;
export const PARAMS_LIC: Record<PapelLic, ParamsLic> = {
  analista:    { novosAlto: 0.04,  novosBaixo: 0.02,  renovacao: 0.015,  dispensas: 0.005,  reajuste: 0.05,  pecas: 0.02 },
  assistente:  { novosAlto: 0.08 * FATOR_ASSISTENTE, novosBaixo: 0.04 * FATOR_ASSISTENTE, renovacao: 0.03 * FATOR_ASSISTENTE, dispensas: 0.0016, reajuste: 0.015, pecas: 0.015 },
  supervisora: { novosAlto: 0.048, novosBaixo: 0.024, renovacao: 0.018,  dispensas: 0.006,  reajuste: 0.10,  pecas: 0.02 },
};
/** Cliente novo só paga a faixa alta quando o preço é ≥ 55% da Tabela. */
export const LIMITE_PRECO_TABELA = 0.55;
/** Capacidade (kg) de cada tamanho de tanque a granel. */
export const CAPACIDADE_TANQUE = { b190: 190, b500: 500, b1000: 1000, b2000: 2000, b4000: 4000 } as const;
export type Tanque = keyof typeof CAPACIDADE_TANQUE;
/** Peso (kg) de cada cilindro. */
export const PESO_CILINDRO = { p13: 13, p20: 20, p45: 45, p90: 90 } as const;

export interface ItemGranel { codigo?: string; cliente: string; preco: number; tanques: Partial<Record<Tanque, number>> }
export interface ItemCilindro { codigo?: string; cliente: string; preco: number; vigenciaMeses?: number; p13?: number; p20?: number; p45?: number; p90?: number }
export interface ItemReajuste { codigo?: string; cliente: string; precoAnterior: number; precoMajorado: number; consumoRestanteKg: number }
export interface ItemPecas { codigo?: string; cliente: string; nf?: string; valor: number; descricao?: string }

export interface EntradaLic {
  papel: PapelLic;
  /** preço de Tabela (R$/kg) do mês */
  tabela: number;
  /** objetivo de volume do mês (kg): só informativo */
  objetivoKg: number;
  novosGranel?: ItemGranel[]; novosCilindros?: ItemCilindro[];
  renovGranel?: ItemGranel[]; renovCilindros?: ItemCilindro[];
  dispensasGranel?: ItemGranel[]; dispensasCilindros?: ItemCilindro[];
  reajustes?: ItemReajuste[]; pecas?: ItemPecas[];
}

export const kgGranel = (t: Partial<Record<Tanque, number>>) =>
  (Object.keys(CAPACIDADE_TANQUE) as Tanque[]).reduce((s, k) => s + (t[k] ?? 0) * CAPACIDADE_TANQUE[k], 0);

/** kg de cilindros ÷ vigência (meses) ÷ 4 (planilha: (P20×20+P45×45+P90×90+P13×13)/vigência/4). Dispensa não divide pela vigência. */
export function kgCilindros(c: ItemCilindro, dividePelaVigencia: boolean): number | null {
  const kg = (c.p13 ?? 0) * 13 + (c.p20 ?? 0) * 20 + (c.p45 ?? 0) * 45 + (c.p90 ?? 0) * 90;
  if (!dividePelaVigencia) return kg / 4;
  if (!c.vigenciaMeses || c.vigenciaMeses <= 0) return null;
  return kg / c.vigenciaMeses / 4;
}

export interface ResultadoLic {
  categorias: Record<'Clientes novos' | 'Clientes renovação' | 'Clientes dispensas' | 'Ação de reajustes' | 'Peças e serviços', number>;
  kgNovos: number;
  /** % do objetivo atingido (informativo) */
  atingido: number;
  totalSemDSR: number;
  passos: string[];
}

/** Comissão de uma linha de contrato (kg × preço × %). */
const linha = (kg: number, preco: number, p: number) => kg * preco * p;

export function calcLicitacao(e: EntradaLic): ResultadoLic {
  const P = PARAMS_LIC[e.papel];
  const limite = e.tabela * LIMITE_PRECO_TABELA;
  const passos: string[] = [];
  const nome = { analista: 'Analista', assistente: 'Assistente', supervisora: 'Supervisora' }[e.papel];
  passos.push(`${nome}: Tabela ${brl(e.tabela)}/kg; cliente novo paga a faixa alta (${pct(P.novosAlto)}) com preço ≥ ${brl(limite)} (${pct(LIMITE_PRECO_TABELA, 0)} da Tabela), senão ${pct(P.novosBaixo)}.`);

  const bloco = (titulo: string, granel: ItemGranel[], cil: ItemCilindro[], taxa: (preco: number) => number, vig: boolean) => {
    let kgTotal = 0, total = 0;
    for (const g of granel) {
      const kg = kgGranel(g.tanques), p = taxa(g.preco), v = linha(kg, g.preco, p);
      kgTotal += kg; total += v;
      passos.push(`${titulo} · ${g.cliente} (granel): ${num(kg)} kg × ${brl(g.preco)} × ${pct(p)} = ${brl(v)}.`);
    }
    for (const c of cil) {
      const kg = kgCilindros(c, vig);
      if (kg === null) { passos.push(`${titulo} · ${c.cliente} (cilindros): sem vigência informada, NÃO calculado.`); continue; }
      const p = taxa(c.preco), v = linha(kg, c.preco, p);
      kgTotal += kg; total += v;
      passos.push(`${titulo} · ${c.cliente} (cilindros): ${num(kg)} kg${vig ? ` (por mês, vigência ${c.vigenciaMeses})` : ''} × ${brl(c.preco)} × ${pct(p)} = ${brl(v)}.`);
    }
    return { kgTotal, total };
  };

  const novos = bloco('Novo', e.novosGranel ?? [], e.novosCilindros ?? [], pr => pr + 1e-9 >= limite ? P.novosAlto : P.novosBaixo, true);
  const renov = bloco('Renovação', e.renovGranel ?? [], e.renovCilindros ?? [], () => P.renovacao, true);
  const disp = bloco('Dispensa', e.dispensasGranel ?? [], e.dispensasCilindros ?? [], () => P.dispensas, false);

  let reaj = 0;
  for (const r of e.reajustes ?? []) {
    const v = (r.precoMajorado - r.precoAnterior) * r.consumoRestanteKg * P.reajuste;
    reaj += v;
    passos.push(`Reajuste · ${r.cliente}: (${brl(r.precoMajorado)} − ${brl(r.precoAnterior)}) × ${num(r.consumoRestanteKg)} kg × ${pct(P.reajuste)} = ${brl(v)}.`);
  }
  let pecas = 0;
  for (const p of e.pecas ?? []) {
    const v = p.valor * P.pecas;
    pecas += v;
    passos.push(`Peças e serviços · ${p.cliente}${p.nf ? ` (NF ${p.nf})` : ''}: ${brl(p.valor)} × ${pct(P.pecas)} = ${brl(v)}.`);
  }

  const categorias = { 'Clientes novos': novos.total, 'Clientes renovação': renov.total, 'Clientes dispensas': disp.total, 'Ação de reajustes': reaj, 'Peças e serviços': pecas };
  const totalSemDSR = novos.total + renov.total + disp.total + reaj + pecas;
  const atingido = e.objetivoKg > 0 ? novos.kgTotal / e.objetivoKg : 0;
  passos.push(`Total sem DSR: ${brl(totalSemDSR)}. Volume de novos ${num(novos.kgTotal)} kg = ${pct(atingido, 1)} do objetivo de ${num(e.objetivoKg)} kg (informativo, não altera o valor).`);
  return { categorias, kgNovos: novos.kgTotal, atingido, totalSemDSR, passos };
}

export { aplicarDSR };

/** Linha de entrada.licitacao_contratos já no formato do dataset do servidor. */
export interface LinhaContratoLic {
  bloco: string; cliente: string; codCliente?: string; tipo?: string; preco?: number;
  tanques?: Partial<Record<Tanque, number>>; p13?: number; p20?: number; p45?: number; p90?: number; vigenciaMeses?: number;
  precoAnterior?: number; precoMajorado?: number; consumoRestanteKg?: number; valor?: number; nf?: string; descricao?: string;
}

/** Converte as linhas do banco (um mês) na entrada do cálculo. Bloco desconhecido ou sem tipo vai para `ignoradas`. */
export function montarEntradaLic(papel: PapelLic, mes: { tabela: number; objetivoKg: number }, linhas: LinhaContratoLic[]): { entrada: EntradaLic; ignoradas: string[] } {
  const e: EntradaLic = { papel, tabela: mes.tabela, objetivoKg: mes.objetivoKg, novosGranel: [], novosCilindros: [], renovGranel: [], renovCilindros: [], dispensasGranel: [], dispensasCilindros: [], reajustes: [], pecas: [] };
  const ignoradas: string[] = [];
  const dest = {
    novo: [e.novosGranel!, e.novosCilindros!], renovacao: [e.renovGranel!, e.renovCilindros!], dispensa: [e.dispensasGranel!, e.dispensasCilindros!],
  } as Record<string, [ItemGranel[], ItemCilindro[]]>;
  for (const l of linhas) {
    const id = { codigo: l.codCliente, cliente: l.cliente };
    if (l.bloco === 'reajuste') { e.reajustes!.push({ ...id, precoAnterior: l.precoAnterior ?? 0, precoMajorado: l.precoMajorado ?? 0, consumoRestanteKg: l.consumoRestanteKg ?? 0 }); continue; }
    if (l.bloco === 'pecas') { e.pecas!.push({ ...id, nf: l.nf, valor: l.valor ?? 0, descricao: l.descricao }); continue; }
    const d = dest[l.bloco];
    if (!d || (l.tipo !== 'granel' && l.tipo !== 'cilindros')) { ignoradas.push(`${l.bloco}/${l.cliente}`); continue; }
    if (l.tipo === 'granel') d[0].push({ ...id, preco: l.preco ?? 0, tanques: l.tanques ?? {} });
    else d[1].push({ ...id, preco: l.preco ?? 0, vigenciaMeses: l.vigenciaMeses || undefined, p13: l.p13, p20: l.p20, p45: l.p45, p90: l.p90 });
  }
  return { entrada: e, ignoradas };
}

export interface PendenciaLic { id: string; tema: string; entendimento: string; com: string }
export const PENDENCIAS_LIC: PendenciaLic[] = [
  { id: 'LIC1', tema: 'Cilindros em cliente novo: dividir pela vigência como na renovação?', entendimento: 'sim, (P13×13+P20×20+P45×45+P90×90) ÷ vigência ÷ 4', com: 'Supervisora' },
  { id: 'LIC2', tema: 'Percentual de reajuste de preços (Analista 5%, Assistente 1,5%, Supervisora 10%)', entendimento: 'usa os percentuais da planilha, sobre (preço majorado − anterior) × consumo restante', com: 'Supervisora' },
  { id: 'LIC3', tema: 'Dispensas: percentual fixo, sem a regra de 55% da Tabela', entendimento: 'sim; Assistente com 0,16% (valor digitado na planilha, não é 15% de nada)', com: 'Supervisora' },
  { id: 'LIC4', tema: 'Objetivo de 10.000 kg: há gatilho ou escala por atingimento?', entendimento: 'não; é só informativo (3,8% no exemplo de novembro)', com: 'Supervisora' },
  { id: 'LIC5', tema: 'Abas "HÉLIO" e "Total de Condomínios" da planilha', entendimento: 'fora do cálculo até serem explicadas', com: 'Supervisora' },
  { id: 'LIC6', tema: 'DSR da Supervisora digitado 19,233% e dos demais 19,23%', entendimento: 'DSR vem do calendário da Folha por localidade, igual para todos', com: 'RH / Folha' },
];
