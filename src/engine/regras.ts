import type { Params, RegraVersao } from './types';

export const RECIPIENTES_PADRAO: Record<string, number> = {
  P13: 13, P20: 20, P45: 45, B100: 100, B190: 190, B500: 500, B640: 640, B1000: 1000, B2000: 2000,
  B2500: 2500, B4000: 4000, B10000: 10000, B20000: 20000, B60000: 60000,
};

export const PARAMS_PADRAO: Params = {
  com: {
    fatorBase: 0.35, kgLimiteGiro: 1000, giroMinimo: 0.7, reducaoGiroBaixo: 0.5,
    adCompletaCond: 400, adCompletaDemais: 250, adReduzidoCond: 200, adReduzidoDemais: 125,
    adOutraLinhaGiroBaixo: 0, transferidoPorKg: 0.25, metaKg: 3000, premioMetaValor: 500,
    granelMinimo: 5, granelValor: 100, pecasPctCheio: 0.2, pecasPctReduzido: 0.1, pecasMaxParcelas: 5, pecasDescontoMax: 0.2,
    supPctEquipe: 0.4, supPctPecas: 0.2, supBonusValor: 1000, supBonusMinimo: 0.93,
  },
  pv: {
    faixas: [
      { min: 0, valor: 0 }, { min: 0.9, valor: 2000 }, { min: 1.0, valor: 3000 },
      { min: 1.1, valor: 3750 }, { min: 1.2, valor: 4500 },
    ],
    ocorrenciaMinimo: 0.92, pctConsumoExtra: 0.12, pctReativacao: 0.12, pctIndicacao: 0.08,
    pctFidelizacao: 0.1, pctComodato: 0.02, supPct: 0.2,
    pctReativacaoAlta: 0.2, reativacaoKgAlta: 5000,
  },
  dsr: { modo: 'auto', manual: {} },
  recipientes: { ...RECIPIENTES_PADRAO },
};

export interface DefParametro {
  caminho: string; modulo: 'Comercial' | 'Pós-Vendas' | 'Geral'; grupo: string; nome: string;
  tipo: 'pct' | 'brl' | 'num' | 'kg'; origem: string; aguardando?: boolean;
}

// Catálogo exibido em Administração › Regras: cada parâmetro com origem documentada.
export const CATALOGO: DefParametro[] = [
  { caminho: 'com.fatorBase', modulo: 'Comercial', grupo: 'Captação', nome: 'Fator da base de cálculo', tipo: 'num', origem: 'Modelo comercial, CONSULTOR n!Q13' },
  { caminho: 'com.kgLimiteGiro', modulo: 'Comercial', grupo: 'Captação', nome: 'Kg acima do qual o giro baixo reduz', tipo: 'kg', origem: 'CONSULTOR n!U13' },
  { caminho: 'com.giroMinimo', modulo: 'Comercial', grupo: 'Captação', nome: 'Giro mínimo', tipo: 'num', origem: 'CONSULTOR n!U13 (cláusula 2.1.2)' },
  { caminho: 'com.reducaoGiroBaixo', modulo: 'Comercial', grupo: 'Captação', nome: 'Kg considerado com giro baixo', tipo: 'pct', origem: 'CONSULTOR n!U13' },
  { caminho: 'com.adCompletaCond', modulo: 'Comercial', grupo: 'Adicional de cliente novo', nome: 'Captação completa – condomínio', tipo: 'brl', origem: 'CONSULTOR n!R13' },
  { caminho: 'com.adCompletaDemais', modulo: 'Comercial', grupo: 'Adicional de cliente novo', nome: 'Captação completa – demais', tipo: 'brl', origem: 'CONSULTOR n!R13' },
  { caminho: 'com.adReduzidoCond', modulo: 'Comercial', grupo: 'Adicional de cliente novo', nome: 'Pendência / giro baixo – condomínio', tipo: 'brl', origem: 'CONSULTOR n!R13' },
  { caminho: 'com.adReduzidoDemais', modulo: 'Comercial', grupo: 'Adicional de cliente novo', nome: 'Pendência / giro baixo – demais', tipo: 'brl', origem: 'CONSULTOR n!R13' },
  { caminho: 'com.adOutraLinhaGiroBaixo', modulo: 'Comercial', grupo: 'Adicional de cliente novo', nome: 'Outra linha com giro baixo', tipo: 'brl', origem: 'Especificação: outra linha = 0 (planilha paga 125/200)', aguardando: true },
  { caminho: 'com.transferidoPorKg', modulo: 'Comercial', grupo: 'Transferidos', nome: 'Valor por kg transferido', tipo: 'brl', origem: 'CONSULTOR n!H55' },
  { caminho: 'com.metaKg', modulo: 'Comercial', grupo: 'Prêmios', nome: 'Meta mensal por posição', tipo: 'kg', origem: 'CONSULTOR n!C6' },
  { caminho: 'com.premioMetaValor', modulo: 'Comercial', grupo: 'Prêmios', nome: 'Prêmio por meta atingida', tipo: 'brl', origem: 'CONSULTOR n!R5' },
  { caminho: 'com.granelMinimo', modulo: 'Comercial', grupo: 'Prêmios', nome: 'Mínimo de captações granel', tipo: 'num', origem: 'CONSULTOR n!R6' },
  { caminho: 'com.granelValor', modulo: 'Comercial', grupo: 'Prêmios', nome: 'Prêmio por captação granel', tipo: 'brl', origem: 'CONSULTOR n!R6' },
  { caminho: 'com.pecasPctCheio', modulo: 'Comercial', grupo: 'Peças e serviços', nome: 'Sem desconto e até o limite de parcelas', tipo: 'pct', origem: 'Aditivo: nenhum desconto e até 5x = 20% (planilha M32 quebrada por #REF!)' },
  { caminho: 'com.pecasPctReduzido', modulo: 'Comercial', grupo: 'Peças e serviços', nome: 'Com desconto (até o limite) ou a partir de 6x', tipo: 'pct', origem: 'Aditivo: qualquer desconto limitado a 20% ou a partir de 6x = 10%' },
  { caminho: 'com.pecasDescontoMax', modulo: 'Comercial', grupo: 'Peças e serviços', nome: 'Desconto máximo que ainda gera comissão', tipo: 'pct', origem: 'Aditivo (Resumo Comissão Consultor): "qualquer desconto limitado a 20%"', aguardando: true },
  { caminho: 'com.pecasMaxParcelas', modulo: 'Comercial', grupo: 'Peças e serviços', nome: 'Máximo de parcelas para o % cheio', tipo: 'num', origem: 'CONSULTOR n!M32 (K<6)' },
  { caminho: 'com.supPctEquipe', modulo: 'Comercial', grupo: 'Supervisor', nome: 'Sobre captações, transferidos e prêmios da equipe', tipo: 'pct', origem: 'SUPERVISOR!G13' },
  { caminho: 'com.supPctPecas', modulo: 'Comercial', grupo: 'Supervisor', nome: 'Sobre peças da equipe', tipo: 'pct', origem: 'SUPERVISOR!H13' },
  { caminho: 'com.supBonusValor', modulo: 'Comercial', grupo: 'Supervisor', nome: 'Bônus de ocorrências (× % no prazo)', tipo: 'brl', origem: 'SUPERVISOR!I21' },
  { caminho: 'com.supBonusMinimo', modulo: 'Comercial', grupo: 'Supervisor', nome: 'Mínimo de ocorrências no prazo', tipo: 'pct', origem: 'SUPERVISOR!I21' },
  { caminho: 'pv.ocorrenciaMinimo', modulo: 'Pós-Vendas', grupo: 'Lucro bruto', nome: 'Atendimento mínimo para comissão cheia', tipo: 'pct', origem: '10 OUT!J10 (comentário do supervisor)' },
  { caminho: 'pv.pctConsumoExtra', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Consumo extra', tipo: 'pct', origem: 'Novos Negócios!P3' },
  { caminho: 'pv.pctReativacao', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Reativação (consumo abaixo de 5.000 kg/mês)', tipo: 'pct', origem: 'Aditivo cláusula 2.2.1: 12%' },
  { caminho: 'pv.pctReativacaoAlta', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Reativação (5.000 kg/mês ou mais, ou condomínio)', tipo: 'pct', origem: 'Aditivo cláusula 2.2.2: 20%' },
  { caminho: 'pv.reativacaoKgAlta', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Consumo mensal que dá direito aos 20%', tipo: 'kg', origem: 'Aditivo cláusula 2.2.2' },
  { caminho: 'pv.pctIndicacao', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Indicação', tipo: 'pct', origem: 'Cabeçalho 8%; base fictícia', aguardando: true },
  { caminho: 'pv.pctFidelizacao', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Fidelizações (Conta Sim, Pit Stop, Cilindro/Granel)', tipo: 'pct', origem: 'Cabeçalho 10%; base fictícia', aguardando: true },
  { caminho: 'pv.pctComodato', modulo: 'Pós-Vendas', grupo: 'Novos negócios', nome: 'Retirada de comodato', tipo: 'pct', origem: 'Novos Negócios!L33' },
  { caminho: 'pv.supPct', modulo: 'Pós-Vendas', grupo: 'Supervisor', nome: 'Participação do supervisor (exceto indicação)', tipo: 'pct', origem: 'Fictício', aguardando: true },
];

export function getParam(p: Params, caminho: string): number {
  return caminho.split('.').reduce((o: any, k) => o[k], p) as number;
}
export function setParam(p: Params, caminho: string, v: number): Params {
  const novo: Params = JSON.parse(JSON.stringify(p));
  const ks = caminho.split('.');
  let o: any = novo;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
  o[ks[ks.length - 1]] = v;
  return novo;
}

export const VERSAO_INICIAL: RegraVersao = {
  id: 'v1', vigenciaInicio: '2025-01', params: PARAMS_PADRAO, autor: 'Implantação',
  motivo: 'Regras do modelo comercial e do aditivo (venda de peças e instalações)', criadoEm: '2026-11-30T09:00:00',
};

export function paramsDaCompetencia(versoes: RegraVersao[], comp: string): RegraVersao {
  const ord = [...versoes].sort((a, b) => a.vigenciaInicio.localeCompare(b.vigenciaInicio) || a.criadoEm.localeCompare(b.criadoEm));
  let atual = ord[0];
  for (const v of ord) if (v.vigenciaInicio <= comp) atual = v;
  return atual;
}

/** OS que validam a captação (especificação §4.2): central e nova instalação / virada. */
export const MOTIVOS_CENTRAL = [1, 2, 3, 29, 45];
export const MOTIVO_NOVA_INSTALACAO = 46;

/** Segmento Condomínio pelo nome do cliente (especificação §4.5), com lista de exceções editável. */
export const PALAVRAS_CONDOMINIO = ['condominio', 'condominios', 'edificio', 'residencial', 'residence', 'construtora', 'incorporadora', 'incorporacoes',
  'empreendimento', 'empreendimentos', 'loteamento', 'spe', 'administradora de condominios', 'gestao condominial', 'sindico'];
export const EXCECOES_CONDOMINIO: string[] = [];
export function segmentoPeloNome(nome: string, atual: 'Empresa' | 'Condomínio' | 'Pessoa Física', excecoes = EXCECOES_CONDOMINIO) {
  if (atual === 'Condomínio') return { segmento: atual, ajustado: false };
  const n = ' ' + nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ') + ' ';
  if (excecoes.some(e => n.includes(e.toLowerCase()))) return { segmento: atual, ajustado: false };
  const achou = PALAVRAS_CONDOMINIO.find(w => n.includes(` ${w} `));
  return achou ? { segmento: 'Condomínio' as const, ajustado: true, palavra: achou } : { segmento: atual, ajustado: false };
}
