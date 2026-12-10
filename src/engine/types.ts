// Tipos centrais da plataforma. Os dois blocos "SF" e "Totvs" imitam a estrutura
// dos sistemas de origem; trocar o simulador pela integração real muda só esses blocos.

export type Modulo = 'COM' | 'PV';
export type Cargo = 'presidente' | 'gg' | 'regional' | 'supervisor' | 'consultor' | 'admin';
export type Segmento = 'Empresa' | 'Condomínio' | 'Pessoa Física';
export type Classificacao = 'liberado' | 'atencao' | 'bloqueado';

export interface Regional { id: string; nome: string }
export interface Base { id: string; nome: string; uf: string; regionalId: string }
export interface Equipe {
  id: string; nome: string; modulo: Modulo; baseId?: string; regionalId: string;
  supervisorId: string; posicoes: number;
}
export interface RegManual { autor?: string | null; data?: string }
export interface DadosManuais {
  /** carteira: `${codEstabel}|${codCliente}` -> Representante 2 (consultor) */
  carteira?: Record<string, RegManual & { codRep2: string }>;
  /** equipe da Revenda: `${codEstabel}|${codRep}` */
  equipeRev?: Record<string, RegManual & { codEstabel: string; codRep: string; funcao: import('./revenda').FuncaoRev; nome: string; matricula?: string | null }>;
  /** matriz de metas e margem: `${competencia}|${codEstabel}` */
  metasRev?: Record<string, RegManual & { competencia: string; codEstabel: string; metaP13: number; metaP20: number; metaP45: number; metaIndKg: number | null; lbOrcadoP13: number; lbOrcadoInd: number; margemRealP13: number | null; margemRealInd: number | null }>;
  /** DSR: localidade -> competência do pagamento -> fração */
  dsr?: Record<string, Record<string, number>>;
  /** equipe de Licitações: matrícula */
  equipeLic?: Record<string, RegManual & { matricula: string; nome: string; papel: 'analista' | 'assistente' | 'supervisora'; localidade?: string | null }>;
}

export interface Profissional {
  id: string; nome: string; matricula: string | null; cargo: Cargo; modulo?: Modulo;
  baseId?: string; regionalId?: string; equipeId?: string;
  codSF?: string; codTotvs?: string; ativo: boolean; email: string; desligado?: boolean;
  titulo: string;
  localidade?: string;
}

// ---------- Salesforce (simulado) ----------
export interface SFConta {
  id: string; codTotvs: string | null; nome: string; documento: string; segmento: Segmento;
  tipoRegistro?: 'Coletivo' | 'Conta Sim'; cidade: string; baseId: string; endereco: string; cep: string;
}
export interface SFCaptacao {
  id: string; contaId: string; vendedorSF: string; recipiente: string; qtd: number; consumo: number;
  contratoMeses: number; nf: string | null; dataNf: string | null; assinado: boolean;
  dataAssinatura: string | null; novaCaptacao: boolean; criadoEm: string; sync: boolean;
}
export interface SFOportunidade {
  id: string; contaId: string; ownerSF: string; tipo: 'pecas'; descricao: string; valor: number;
  desconto: number; parcelas: number; proposta: string; fechamento: string; osRef: string | null; sync: boolean;
}
export type TipoOcorrencia =
  | 'transferencia' | 'reativacao' | 'consumo_extra' | 'indicacao'
  | 'fid_contasim' | 'fid_pitstop' | 'fid_granel' | 'comodato' | 'atendimento';
export interface SFOcorrencia {
  id: string; numero: string; contaId: string; ownerSF: string; tipo: TipoOcorrencia;
  abertura: string; conclusao: string | null; noPrazo: boolean;
  recipiente?: string | null; qtd?: number; baseKg?: number; precoKg?: number; valor?: number; sync: boolean;
  consumoKgMes?: number; clienteOriginal?: string | null;
  /** consumo extra: tancagem anterior (a comissão é sobre nova − anterior) */
  tancagemAnterior?: number;
  /** retirada de inativos: motivo (troca de fornecedor não gera comissão) */
  motivoRetirada?: string;
  /** fidelização: exige contrato assinado e instalação concluída */
  contratoAssinado?: boolean; instalacaoConcluida?: boolean;
  /** reativação: dias sem consumo antes de voltar (inativo = 4 meses) */
  diasSemConsumo?: number;
}

// ---------- TOTVS Datasul (simulado) ----------
export interface TotvsOS { // ESOS0301
  nr: string; codCliente: string; motivo: number; situacao: 'Aberta' | 'Atendida' | 'Executada';
  dtConclusao: string | null; item: string; recipiente: string | null; qt: number; codRepres: string; sync: boolean;
}
export interface PagoHistorico {
  tipo: 'captacao' | 'transferido' | 'pecas' | 'acordo'; comp: string; parcela?: string;
  codCliente?: string; endereco?: string; cep?: string; recipiente?: string; ocorrencia?: string; proposta?: string; os?: string; acordo?: string;
}
export interface TotvsAcordo { // ESOS0306 · acordos comerciais (peças/serviços de condomínio)
  nr: string; codCliente: string; situacao: 'Aberta' | 'Atendida' | 'Cancelada'; dtConclusao: string | null;
  valor: number; codRepres: string; parcelas?: number; desconto?: number; osRef?: string | null; sync: boolean;
}
export interface TotvsRepresentante { // ESCD0114
  cod: string; nome: string; ativo: boolean; departamento: 'Comercial' | 'Pós-Vendas'; supervisorCod: string | null;
}
export interface TotvsFaturamento { codRepres: string; mes: string; kg: number; valor: number; custo: number }

export interface Dataset {
  regionais: Regional[]; bases: Base[]; equipes: Equipe[]; profissionais: Profissional[];
  contas: SFConta[]; captacoes: SFCaptacao[]; oportunidades: SFOportunidade[]; ocorrencias: SFOcorrencia[];
  os: TotvsOS[]; representantes: TotvsRepresentante[]; faturamento: TotvsFaturamento[];
  acordos?: TotvsAcordo[];
  /** Posições (vagas) por equipe e mês; sem registro vale equipes[].posicoes */
  posicoesMes?: Record<string, Record<string, number>>;
  /** % de DSR por localidade (Quadro RH) e competência; sem registro vale o calendário */
  dsrLocalidade?: Record<string, Record<string, number>>;
  /** Pagamentos anteriores à plataforma (carga inicial do livro atual) */
  pagosHistoricos?: PagoHistorico[];
  /** Transferências entre equipes: a partir da vigência (AAAA-MM) o consultor conta na equipe de destino */
  transferenciasEquipe?: { profId: string; equipeOrigem: string; equipeDestino: string; vigencia: string; observacao?: string }[];
  metasPV: Record<string, Record<string, number>>; // profId -> comp -> meta lucro bruto
  ocorrenciasSup: Record<string, Record<string, number>>; // equipeId -> comp -> % no prazo
  /** Licitações: parâmetros do mês e contratos (entrada.licitacao_mes / licitacao_contratos) */
  licitacaoMes?: { competencia: string; tabela: number; objetivoKg: number }[];
  /** Licitações: quem recebe como analista, assistente ou supervisora (entrada.licitacao_equipe) */
  licitacaoEquipe?: { matricula: string; nome: string; papel: 'analista' | 'assistente' | 'supervisora'; localidade?: string | null; ativo?: boolean }[];
  /** Revenda: linhas do ESFT0015 (entrada.vendas_revenda) */
  vendasRevenda?: import('./revenda').LinhaVendaRev[];
  /** Revenda: equipe por base (entrada.revenda_equipe) */
  revendaEquipe?: { codEstabel: string; codRep: string; funcao: import('./revenda').FuncaoRev; nome: string; matricula?: string | null; ativo?: boolean; chave: string }[];
  /** Revenda: matriz de metas e margem da Controladoria (entrada.revenda_metas) */
  revendaMetas?: { chave: string; competencia: string; codEstabel: string; metaP13: number; metaP20: number; metaP45: number; metaIndKg: number | null; lbOrcadoP13: number; lbOrcadoInd: number; margemRealP13: number | null; margemRealInd: number | null }[];
  /** Revenda: meta individual dos consultores (entrada.revenda_metas_consultor) */
  revendaMetasConsultor?: { chave: string; competencia: string; codRep: string; P13: number; P20: number; P45: number; P90: number }[];
  /** Revenda: lançamentos manuais conferidos pelo supervisor (entrada.revenda_lancamentos) */
  revendaLancamentos?: { chave: string; competencia: string; codRep: string; tipo: import('./revenda').TipoLancRev; seq: number; quantidade: number; valor: number; classe?: string | null; cliente?: string | null; observacao?: string | null }[];
  licitacaoContratos?: (import('./licitacao').LinhaContratoLic & { competencia: string; seq: number })[];
  /** Dados completados pelo administrador na tela "Dados a completar". Só valem onde a fonte (TOTVS, tabela) não trouxe o dado. */
  manual?: DadosManuais;
  recipientes?: Record<string, number>; // código -> capacidade em kg (quando vem da fonte real)
}

// ---------- Regras ----------
export interface FaixaLB { min: number; valor: number }
export interface Params {
  com: {
    fatorBase: number; kgLimiteGiro: number; giroMinimo: number; reducaoGiroBaixo: number;
    adCompletaCond: number; adCompletaDemais: number; adReduzidoCond: number; adReduzidoDemais: number;
    adOutraLinhaGiroBaixo: number; transferidoPorKg: number; metaKg: number; premioMetaValor: number;
    granelMinimo: number; granelValor: number; pecasPctCheio: number; pecasPctReduzido: number;
    pecasMaxParcelas: number; pecasDescontoMax: number; supPctEquipe: number; supPctPecas: number; supBonusValor: number; supBonusMinimo: number;
  };
  pv: {
    faixas: FaixaLB[]; ocorrenciaMinimo: number; pctConsumoExtra: number; pctReativacao: number;
    pctIndicacao: number; pctFidelizacao: number; pctComodato: number; supPct: number;
    pctReativacaoAlta: number; reativacaoKgAlta: number;
  };
  dsr: { modo: 'auto' | 'manual'; manual: Record<string, number> };
  recipientes: Record<string, number>;
}
export interface RegraVersao {
  id: string; vigenciaInicio: string; params: Params; autor: string; motivo: string; criadoEm: string;
}

// ---------- Saída do motor ----------
export interface Origem { sistema: 'Salesforce' | 'TOTVS' | 'Plataforma'; tipo: string; id: string; desc: string }
export interface Memoria { formula: string; passos: string[]; origem: Origem[] }
export type TipoLancamento =
  | 'captacao' | 'transferido' | 'premio_meta' | 'premio_granel' | 'pecas' | 'comissao_equipe' | 'bonus_ocorrencias'
  | 'lucro_bruto' | 'consumo_extra' | 'reativacao' | 'indicacao' | 'fidelizacao' | 'comodato' | 'dsr' | 'ajuste';
export interface Lancamento {
  id: string; comp: string; profId: string; equipeId: string; modulo: Modulo; tipo: TipoLancamento;
  categoria: string; chave: string; parcela: string; valor: number; kgRanking?: number; granel?: boolean;
  situacao?: string; classificacao: Classificacao; motivos: string[]; memoria: Memoria; regraVersao: string;
  clienteNome?: string; data: string; origemIds?: string[];
}
export interface ResultadoProf {
  profId: string; equipeId: string; modulo: Modulo; comp: string;
  categorias: Record<string, number>; totalSemDSR: number; dsrPct: number; dsr: number; total: number;
  kgRanking?: number; metaKg?: number; pctMeta?: number; captacoes?: number; granel?: number;
  supervisor?: boolean;
  lucroBruto?: number; metaLB?: number; pctLB?: number; atendimento?: number; bloqueados: number; atencao: number;
}
export interface ResultadoCompetencia {
  comp: string; lancamentos: Lancamento[]; resultados: ResultadoProf[]; pagosNovos: Record<string, string>;
  alertas?: { tipo: string; texto: string; profId?: string }[];
}
