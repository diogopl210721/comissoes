// Regras puras, uma função por regra. Cada uma devolve o valor e os passos da conta
// em português, que viram a memória de cálculo. Testadas em calculos.test.ts.
import type { Params, Segmento, FaixaLB } from './types';
import { r2 } from './calendario';

const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v: number, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number, d = 0) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
export const fmt = { brl, num, pct };

export type SituacaoCaptacao = 'Captação Completa' | 'Captação c/ Pendência' | 'Receber Diferença Ass.' | 'Captação em outra linha';

export interface EntradaCaptacao {
  recipiente: string; qtd: number; consumo: number; contratoMeses: number;
  segmento: Segmento; situacao: SituacaoCaptacao;
}
export interface ModoCalculo { planilha?: boolean }

export function calcCaptacao(e: EntradaCaptacao, p: Params, modo: ModoCalculo = {}) {
  const c = p.com;
  const cap = p.recipientes[e.recipiente];
  const passos: string[] = [];
  if (cap == null) {
    return { valor: 0, kg: 0, giro: 0, kgRanking: 0, base: 0, adicional: 0, foraTabela: true,
      passos: [`Recipiente ${e.recipiente} não está na tabela de recipientes`] };
  }
  const kg = cap * e.qtd;
  const giro = kg > 0 ? e.consumo / kg : 0;
  const giroBaixo = kg > c.kgLimiteGiro && giro < c.giroMinimo;
  const u = giroBaixo ? kg * c.reducaoGiroBaixo : kg;
  passos.push(`Kg = ${num(cap)} kg (${e.recipiente}) × ${e.qtd} = ${num(kg)} kg`);
  passos.push(`Giro = consumo ${num(e.consumo)} kg ÷ ${num(kg)} kg = ${num(giro, 2)}`);
  if (giroBaixo) passos.push(`Giro abaixo de ${num(c.giroMinimo, 1)} com mais de ${num(c.kgLimiteGiro)} kg: considera ${pct(c.reducaoGiroBaixo)} = ${num(u)} kg`);

  const metade = e.situacao === 'Captação c/ Pendência' || e.situacao === 'Receber Diferença Ass.';
  const fatorAnos = e.contratoMeses / 12;
  const base = (fatorAnos * c.fatorBase * (metade ? u / 2 : u));
  passos.push(`Base = ${e.contratoMeses} meses ÷ 12 × ${num(c.fatorBase, 2)} × ${num(metade ? u / 2 : u)} kg${metade ? ' (50%)' : ''} = ${brl(base)}`);

  const cond = e.segmento === 'Condomínio';
  let adicional = 0;
  let motivoAd = '';
  if (e.situacao === 'Captação em outra linha') {
    if (giroBaixo && modo.planilha) { adicional = cond ? c.adReduzidoCond : c.adReduzidoDemais; motivoAd = 'planilha paga adicional em outra linha com giro baixo'; }
    else if (giroBaixo) { adicional = c.adOutraLinhaGiroBaixo; motivoAd = 'outra linha com giro baixo (parâmetro)'; }
    else { adicional = 0; motivoAd = 'outra linha não recebe adicional de cliente novo'; }
  } else if (giroBaixo || metade) {
    adicional = cond ? c.adReduzidoCond : c.adReduzidoDemais;
    motivoAd = giroBaixo ? 'giro baixo' : 'pagamento de 50%';
  } else {
    adicional = cond ? c.adCompletaCond : c.adCompletaDemais;
    motivoAd = 'captação completa';
  }
  passos.push(`Adicional de cliente novo (${cond ? 'condomínio' : e.segmento.toLowerCase()}, ${motivoAd}) = ${brl(adicional)}`);
  const valor = r2(base + adicional);
  passos.push(`Comissão = ${brl(base)} + ${brl(adicional)} = ${brl(valor)}`);
  const kgRanking = e.situacao === 'Receber Diferença Ass.' ? 0 : u;
  return { valor, kg, giro, kgRanking, base: r2(base), adicional, giroBaixo, foraTabela: false, passos };
}

export function calcTransferido(recipiente: string | null | undefined, qtd: number, p: Params, modo: ModoCalculo = {}) {
  if (!recipiente) return { valor: 0, passos: ['Equipamento não localizado: comissão fica zerada até completar'], semEquip: true };
  const cap = p.recipientes[recipiente];
  // A planilha procura em Dados!A2:B14, que exclui o B60000 (bug 5)
  if (cap == null || (modo.planilha && recipiente === 'B60000')) {
    return { valor: 0, passos: [`Recipiente ${recipiente} sem capacidade na tabela`], semEquip: false };
  }
  const valor = r2(p.com.transferidoPorKg * cap * qtd);
  return { valor, semEquip: false, passos: [`${brl(p.com.transferidoPorKg)} × ${num(cap)} kg (${recipiente}) × ${qtd} = ${brl(valor)}`] };
}

export function calcPremioMeta(kgAtingido: number, metaKg: number, p: Params) {
  if (kgAtingido >= metaKg && metaKg > 0) {
    const v = r2((kgAtingido / metaKg) * p.com.premioMetaValor);
    return { valor: v, passos: [`${num(kgAtingido)} kg ÷ ${num(metaKg)} kg × ${brl(p.com.premioMetaValor)} = ${brl(v)}`] };
  }
  return { valor: 0, passos: [`${num(kgAtingido)} kg abaixo da meta de ${num(metaKg)} kg`] };
}

export function calcPremioGranel(qtdGranel: number, p: Params) {
  if (qtdGranel >= p.com.granelMinimo) {
    const v = qtdGranel * p.com.granelValor;
    return { valor: v, passos: [`${qtdGranel} captações granel × ${brl(p.com.granelValor)} = ${brl(v)}`] };
  }
  return { valor: 0, passos: [`${qtdGranel} captações granel; mínimo de ${p.com.granelMinimo}`] };
}

export function pctPecas(desconto: number, parcelas: number, p: Params, modo: ModoCalculo = {}) {
  if (modo.planilha) return 0; // #REF! zera a comissão de peças no modelo
  if (desconto > p.com.pecasDescontoMax + 1e-9) return 0; // aditivo: desconto limitado a 20%
  return desconto === 0 && parcelas <= p.com.pecasMaxParcelas ? p.com.pecasPctCheio : p.com.pecasPctReduzido;
}
export function calcPecas(valor: number, desconto: number, parcelas: number, p: Params, modo: ModoCalculo = {}) {
  const pc = pctPecas(desconto, parcelas, p, modo);
  const v = r2(valor * pc);
  const regra = desconto > p.com.pecasDescontoMax + 1e-9 ? `com desconto de ${pct(desconto)}, acima do limite de ${pct(p.com.pecasDescontoMax)}: sem comissão`
    : desconto === 0 && parcelas <= p.com.pecasMaxParcelas ? `sem desconto e até ${p.com.pecasMaxParcelas} parcelas` : `com desconto de até ${pct(p.com.pecasDescontoMax)} ou a partir de ${p.com.pecasMaxParcelas + 1}x`;
  return { valor: v, pct: pc, passos: modo.planilha
    ? ['Planilha: fórmula do % com #REF! devolve vazio e a comissão vira 0']
    : [`${brl(valor)} ${regra}: ${pct(pc)} = ${brl(v)}`] };
}

export function calcSupervisorCom(somaABCD: number, somaE: number, pctOcorrencias: number, p: Params) {
  const eq = r2(somaABCD * p.com.supPctEquipe + somaE * p.com.supPctPecas);
  const bonus = pctOcorrencias >= p.com.supBonusMinimo ? r2(p.com.supBonusValor * pctOcorrencias) : 0;
  return {
    equipe: eq, bonus,
    passosEquipe: [
      `${pct(p.com.supPctEquipe)} × ${brl(somaABCD)} (captações, transferidos e prêmios da equipe) = ${brl(somaABCD * p.com.supPctEquipe)}`,
      `${pct(p.com.supPctPecas)} × ${brl(somaE)} (peças da equipe) = ${brl(somaE * p.com.supPctPecas)}`,
    ],
    passosBonus: [pctOcorrencias >= p.com.supBonusMinimo
      ? `${pct(pctOcorrencias, 1)} no prazo ≥ ${pct(p.com.supBonusMinimo)}: ${brl(p.com.supBonusValor)} × ${pct(pctOcorrencias, 1)} = ${brl(bonus)}`
      : `${pct(pctOcorrencias, 1)} no prazo, abaixo de ${pct(p.com.supBonusMinimo)}: sem bônus`],
  };
}

export function faixaLB(pctAtingido: number, faixas: FaixaLB[]) {
  const ord = [...faixas].sort((a, b) => a.min - b.min);
  let f = ord[0];
  for (const x of ord) if (pctAtingido >= x.min) f = x;
  return f;
}
export function calcLucroBrutoPV(lucro: number, meta: number, atendimento: number, p: Params) {
  const pa = meta > 0 ? lucro / meta : 0;
  const f = faixaLB(pa, p.pv.faixas);
  const g = f.valor;
  const cheio = atendimento >= p.pv.ocorrenciaMinimo;
  const j = cheio ? g : r2((g * atendimento) / p.pv.ocorrenciaMinimo);
  return {
    pctAtingido: pa, comissaoLB: g, ajustada: j,
    passos: [
      `Atingimento = ${brl(lucro)} ÷ ${brl(meta)} = ${pct(pa, 2)}`,
      `Faixa a partir de ${pct(f.min)} → ${brl(g)}`,
      cheio
        ? `Atendimento de ocorrências ${pct(atendimento, 2)} ≥ ${pct(p.pv.ocorrenciaMinimo)}: comissão cheia ${brl(j)}`
        : `Atendimento ${pct(atendimento, 2)} abaixo de ${pct(p.pv.ocorrenciaMinimo)}: ${brl(g)} × ${pct(atendimento, 2)} ÷ ${pct(p.pv.ocorrenciaMinimo)} = ${brl(j)}`,
    ],
  };
}

export function calcNovoNegocio(tipo: string, baseKg: number, precoKg: number, valorComodato: number, p: Params, extra: { condominio?: boolean; consumoKgMes?: number } = {}) {
  const pv = p.pv;
  const reatAlta = tipo === 'reativacao' && (!!extra.condominio || (extra.consumoKgMes ?? 0) >= pv.reativacaoKgAlta);
  const mapa: Record<string, [number, string]> = {
    consumo_extra: [pv.pctConsumoExtra, 'Consumo extra'], reativacao: [pv.pctReativacao, 'Reativação'],
    indicacao: [pv.pctIndicacao, 'Indicação'], fid_contasim: [pv.pctFidelizacao, 'Fidelização Conta Sim'],
    fid_pitstop: [pv.pctFidelizacao, 'Fidelização Pit Stop'], fid_granel: [pv.pctFidelizacao, 'Fidelização Cilindro/Granel'],
  };
  if (tipo === 'comodato') {
    const v = r2(valorComodato * pv.pctComodato);
    return { valor: v, nome: 'Retirada de comodato', passos: [`${brl(valorComodato)} × ${pct(pv.pctComodato)} = ${brl(v)}`] };
  }
  const [pc0, nome] = mapa[tipo];
  const pc = reatAlta ? pv.pctReativacaoAlta : pc0;
  const v = r2(baseKg * precoKg * pc);
  const passos = [`${num(baseKg)} kg × R$ ${num(precoKg, 4)}/kg × ${pct(pc)} = ${brl(v)}`];
  if (tipo === 'reativacao') passos.unshift(reatAlta ? `Reativação com ${extra.condominio ? 'cliente condomínio' : `consumo de ${num(extra.consumoKgMes ?? 0)} kg/mês`}: ${pct(pv.pctReativacaoAlta)}` : `Reativação abaixo de ${num(pv.reativacaoKgAlta)} kg/mês: ${pct(pv.pctReativacao)}`);
  return { valor: v, nome, passos };
}
