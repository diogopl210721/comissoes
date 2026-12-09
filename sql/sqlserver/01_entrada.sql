-- Consigaz Comissões · contrato de dados (tabelas de entrada)
-- Gerado em 09/12/2026 a partir de integracao/contrato.py. Não edite à mão.
-- A TI alimenta estas tabelas a partir do Salesforce, do TOTVS e do RH (view, ETL, API ou arquivo).
-- A plataforma só lê. Carga completa ou incremental: as chaves primárias evitam duplicidade.
IF SCHEMA_ID('entrada') IS NULL EXEC('CREATE SCHEMA entrada');
GO

-- Regionais de venda · origem: RH / Comercial · Fase 1
IF OBJECT_ID('entrada.regionais') IS NULL
CREATE TABLE entrada.regionais (
  id nvarchar(20) NOT NULL,
  nome nvarchar(80) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Bases / filiais · origem: TOTVS (estabelecimentos) · Fase 1
IF OBJECT_ID('entrada.bases') IS NULL
CREATE TABLE entrada.bases (
  id nvarchar(20) NOT NULL,
  nome nvarchar(80) NOT NULL,
  uf nvarchar(2) NOT NULL,
  regional_id nvarchar(20) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Equipes comerciais · origem: RH / Comercial · Fase 1
IF OBJECT_ID('entrada.equipes') IS NULL
CREATE TABLE entrada.equipes (
  id nvarchar(20) NOT NULL,
  nome nvarchar(80) NOT NULL,
  modulo nvarchar(3) NOT NULL,
  base_id nvarchar(20) NULL,
  regional_id nvarchar(20) NOT NULL,
  supervisor_matricula nvarchar(20) NOT NULL,
  posicoes int NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Profissionais e usuários · origem: RH (folha) + Salesforce User + TOTVS ESCD0114 · Fase 1
IF OBJECT_ID('entrada.profissionais') IS NULL
CREATE TABLE entrada.profissionais (
  matricula nvarchar(20) NOT NULL,
  nome nvarchar(120) NOT NULL,
  cargo nvarchar(20) NOT NULL,
  modulo nvarchar(3) NULL,
  titulo nvarchar(80) NOT NULL,
  base_id nvarchar(20) NULL,
  regional_id nvarchar(20) NULL,
  equipe_id nvarchar(20) NULL,
  localidade nvarchar(60) NULL,
  usuario_salesforce nvarchar(40) NULL,
  codigo_representante nvarchar(20) NULL,
  email nvarchar(120) NOT NULL,
  ativo bit NOT NULL,
  data_desligamento date NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (matricula)
);
GO

-- Clientes (contas) · origem: Salesforce Account · Fase 1
IF OBJECT_ID('entrada.contas') IS NULL
CREATE TABLE entrada.contas (
  id nvarchar(40) NOT NULL,
  codigo_cliente_totvs nvarchar(20) NULL,
  nome nvarchar(160) NOT NULL,
  documento nvarchar(20) NOT NULL,
  segmento nvarchar(20) NOT NULL,
  tipo_registro nvarchar(20) NULL,
  endereco nvarchar(200) NOT NULL,
  cep nvarchar(9) NOT NULL,
  cidade nvarchar(80) NOT NULL,
  base_id nvarchar(20) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Captações (vendas novas) · origem: Salesforce Opportunity / objeto de captação + NF do TOTVS · Fase 1
IF OBJECT_ID('entrada.captacoes') IS NULL
CREATE TABLE entrada.captacoes (
  id nvarchar(40) NOT NULL,
  conta_id nvarchar(40) NOT NULL,
  vendedor_salesforce nvarchar(40) NOT NULL,
  recipiente nvarchar(20) NOT NULL,
  quantidade int NOT NULL,
  consumo_kg_mes decimal(14,4) NOT NULL,
  contrato_meses int NOT NULL,
  nova_captacao bit NOT NULL,
  nf_numero nvarchar(20) NULL,
  nf_data date NULL,
  assinado bit NOT NULL,
  data_assinatura date NULL,
  criado_em date NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Ordens de serviço · origem: TOTVS ESOS0301 / ESOS0306 · Fase 1
IF OBJECT_ID('entrada.ordens_servico') IS NULL
CREATE TABLE entrada.ordens_servico (
  numero nvarchar(20) NOT NULL,
  codigo_cliente nvarchar(20) NOT NULL,
  motivo int NOT NULL,
  situacao nvarchar(20) NOT NULL,
  data_conclusao date NULL,
  item nvarchar(80) NOT NULL,
  recipiente nvarchar(20) NULL,
  quantidade int NOT NULL,
  codigo_representante nvarchar(20) NOT NULL,
  endereco_entrega nvarchar(200) NULL,
  cep nvarchar(9) NULL,
  qt_retorno int NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (numero)
);
GO

-- Acordos comerciais (peças e serviços de condomínio) · origem: TOTVS ESOS0306 · Fase 1
IF OBJECT_ID('entrada.acordos') IS NULL
CREATE TABLE entrada.acordos (
  numero nvarchar(20) NOT NULL,
  codigo_cliente nvarchar(20) NOT NULL,
  situacao nvarchar(20) NOT NULL,
  data_conclusao date NULL,
  valor_servico decimal(14,4) NOT NULL,
  codigo_representante nvarchar(20) NOT NULL,
  parcelas int NULL,
  desconto_pct decimal(14,4) NULL,
  os_numero nvarchar(20) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (numero)
);
GO

-- Representantes · origem: TOTVS ESCD0114 · Fase 1
IF OBJECT_ID('entrada.representantes') IS NULL
CREATE TABLE entrada.representantes (
  codigo nvarchar(20) NOT NULL,
  nome nvarchar(120) NOT NULL,
  ativo bit NOT NULL,
  departamento nvarchar(20) NOT NULL,
  codigo_supervisor nvarchar(20) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (codigo)
);
GO

-- Peças e serviços · origem: Salesforce Opportunity (peças/serviços) · Fase 1
IF OBJECT_ID('entrada.oportunidades_pecas') IS NULL
CREATE TABLE entrada.oportunidades_pecas (
  id nvarchar(40) NOT NULL,
  conta_id nvarchar(40) NOT NULL,
  vendedor_salesforce nvarchar(40) NOT NULL,
  descricao nvarchar(200) NOT NULL,
  valor decimal(14,4) NOT NULL,
  desconto_pct decimal(14,4) NOT NULL,
  parcelas int NOT NULL,
  proposta nvarchar(40) NOT NULL,
  data_fechamento date NOT NULL,
  os_numero nvarchar(20) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Ocorrências (Cases) · origem: Salesforce Case · Fase 1
IF OBJECT_ID('entrada.ocorrencias') IS NULL
CREATE TABLE entrada.ocorrencias (
  id nvarchar(40) NOT NULL,
  numero nvarchar(20) NOT NULL,
  conta_id nvarchar(40) NOT NULL,
  proprietario_salesforce nvarchar(40) NOT NULL,
  tipo nvarchar(20) NOT NULL,
  abertura date NOT NULL,
  conclusao date NULL,
  no_prazo bit NOT NULL,
  recipiente nvarchar(20) NULL,
  quantidade int NULL,
  base_kg decimal(14,4) NULL,
  preco_kg decimal(14,4) NULL,
  valor decimal(14,4) NULL,
  consumo_kg_mes decimal(14,4) NULL,
  cliente_original nvarchar(160) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (id)
);
GO

-- Ocorrências no prazo por equipe · origem: Salesforce Case (consolidado) · Fase 1
IF OBJECT_ID('entrada.ocorrencias_equipe') IS NULL
CREATE TABLE entrada.ocorrencias_equipe (
  equipe_id nvarchar(20) NOT NULL,
  competencia nvarchar(7) NOT NULL,
  pct_no_prazo decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (equipe_id, competencia)
);
GO

-- Percentual de DSR por localidade · origem: RH (calendário) · Fase 1
IF OBJECT_ID('entrada.dsr_localidade') IS NULL
CREATE TABLE entrada.dsr_localidade (
  localidade nvarchar(60) NOT NULL,
  competencia nvarchar(7) NOT NULL,
  pct_dsr decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (localidade, competencia)
);
GO

-- Posições (vagas) por equipe e mês · origem: Comercial (cadastro na plataforma) · Fase 1
IF OBJECT_ID('entrada.posicoes_equipe') IS NULL
CREATE TABLE entrada.posicoes_equipe (
  equipe_id nvarchar(20) NOT NULL,
  competencia nvarchar(7) NOT NULL,
  posicoes int NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (equipe_id, competencia)
);
GO

-- Transferências entre equipes · origem: Comercial (cadastro) · Fase 1
IF OBJECT_ID('entrada.transferencias_equipe') IS NULL
CREATE TABLE entrada.transferencias_equipe (
  matricula nvarchar(20) NOT NULL,
  equipe_origem nvarchar(20) NOT NULL,
  equipe_destino nvarchar(20) NOT NULL,
  vigencia nvarchar(7) NOT NULL,
  observacao nvarchar(200) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (matricula, vigencia)
);
GO

-- Pagamentos já feitos antes da plataforma (carga inicial do livro) · origem: Livro atual (planilha) · Fase 1
IF OBJECT_ID('entrada.pagamentos_historicos') IS NULL
CREATE TABLE entrada.pagamentos_historicos (
  tipo nvarchar(20) NOT NULL,
  chave_origem nvarchar(200) NOT NULL,
  parcela nvarchar(5) NOT NULL,
  competencia nvarchar(7) NOT NULL,
  codigo_cliente nvarchar(20) NULL,
  endereco nvarchar(200) NULL,
  cep nvarchar(9) NULL,
  recipiente nvarchar(20) NULL,
  ocorrencia nvarchar(20) NULL,
  proposta nvarchar(40) NULL,
  os_numero nvarchar(20) NULL,
  acordo nvarchar(20) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (tipo, chave_origem, parcela)
);
GO

-- Capacidade dos recipientes · origem: TOTVS (cadastro de itens) · Fase 1
IF OBJECT_ID('entrada.recipientes') IS NULL
CREATE TABLE entrada.recipientes (
  codigo nvarchar(20) NOT NULL,
  capacidade_kg decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (codigo)
);
GO

-- Faturamento por representante · origem: TOTVS · Fase 2
IF OBJECT_ID('entrada.faturamento') IS NULL
CREATE TABLE entrada.faturamento (
  codigo_representante nvarchar(20) NOT NULL,
  competencia nvarchar(7) NOT NULL,
  kg decimal(14,4) NOT NULL,
  valor decimal(14,4) NOT NULL,
  custo decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (codigo_representante, competencia)
);
GO

-- Metas de lucro bruto (Pós-Vendas) · origem: Controladoria · Fase 2
IF OBJECT_ID('entrada.metas_pv') IS NULL
CREATE TABLE entrada.metas_pv (
  matricula nvarchar(20) NOT NULL,
  competencia nvarchar(7) NOT NULL,
  meta_lucro_bruto decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (matricula, competencia)
);
GO

-- Vendas da Revenda (relatório ESFT0015, agregadas) · origem: TOTVS it-nota-fisc + nota-fiscal (ESFT0015) · Fase 2
IF OBJECT_ID('entrada.vendas_revenda') IS NULL
CREATE TABLE entrada.vendas_revenda (
  competencia nvarchar(7) NOT NULL,
  cod_estabel nvarchar(20) NOT NULL,
  cod_cliente nvarchar(20) NOT NULL,
  cod_rep nvarchar(20) NOT NULL,
  cod_rep2 nvarchar(20) NULL,
  cod_canal nvarchar(10) NOT NULL,
  item nvarchar(40) NOT NULL,
  quantidade decimal(14,4) NOT NULL,
  valor decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (competencia, cod_estabel, cod_cliente, cod_rep, cod_canal, item)
);
GO

-- Equipe da Revenda por base: quem é supervisor, vendedor interno ou consultor de expansão · origem: Comercial / RH (cadastro) · Fase 2
IF OBJECT_ID('entrada.revenda_equipe') IS NULL
CREATE TABLE entrada.revenda_equipe (
  cod_estabel nvarchar(20) NOT NULL,
  cod_rep nvarchar(20) NOT NULL,
  funcao nvarchar(12) NOT NULL CHECK (funcao IN ('supervisor','interno','consultor')),
  nome nvarchar(120) NOT NULL,
  matricula nvarchar(20) NULL,
  ativo bit NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (cod_estabel, cod_rep)
);
GO

-- Matriz de metas da Revenda por base e mês, mais a margem realizada da Controladoria · origem: Matriz / Comercial (metas) e Controladoria (margem até o dia 10) · Fase 2
IF OBJECT_ID('entrada.revenda_metas') IS NULL
CREATE TABLE entrada.revenda_metas (
  competencia nvarchar(7) NOT NULL,
  cod_estabel nvarchar(20) NOT NULL,
  meta_p13 decimal(14,4) NOT NULL,
  meta_p20 decimal(14,4) NULL,
  meta_p45 decimal(14,4) NULL,
  meta_ind_kg decimal(14,4) NULL,
  lb_orcado_p13 decimal(14,4) NOT NULL,
  lb_orcado_ind decimal(14,4) NOT NULL,
  margem_real_p13 decimal(14,4) NULL,
  margem_real_ind decimal(14,4) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (competencia, cod_estabel)
);
GO

-- Meta individual de cada consultor de expansão por mês (un) · origem: Matriz / supervisor (meta da base × participação jan–ago) · Fase 2
IF OBJECT_ID('entrada.revenda_metas_consultor') IS NULL
CREATE TABLE entrada.revenda_metas_consultor (
  competencia nvarchar(7) NOT NULL,
  cod_rep nvarchar(20) NOT NULL,
  meta_p13 decimal(14,4) NOT NULL,
  meta_p20 decimal(14,4) NULL,
  meta_p45 decimal(14,4) NULL,
  meta_p90 decimal(14,4) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (competencia, cod_rep)
);
GO

-- Lançamentos manuais da Revenda conferidos pelo supervisor (vasilhame, padronização, expansão, N.N, Gasbom) · origem: Supervisor da Revenda (planilha de controle e book fotográfico) · Fase 2
IF OBJECT_ID('entrada.revenda_lancamentos') IS NULL
CREATE TABLE entrada.revenda_lancamentos (
  competencia nvarchar(7) NOT NULL,
  cod_rep nvarchar(20) NOT NULL,
  tipo nvarchar(30) NOT NULL CHECK (tipo IN ('vasilhame','padronizacao_direto','padronizacao_terceiro','expansao','nn','gasbom')),
  seq decimal(14,4) NOT NULL,
  quantidade decimal(14,4) NULL,
  valor decimal(14,4) NULL,
  classe nvarchar(5) NULL CHECK (classe IN ('I','II','III+')),
  cliente nvarchar(120) NULL,
  observacao nvarchar(300) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (competencia, cod_rep, tipo, seq)
);
GO

-- Equipe de Licitações: quem recebe como Analista, Assistente ou Supervisora · origem: RH / Licitações · Fase 2
IF OBJECT_ID('entrada.licitacao_equipe') IS NULL
CREATE TABLE entrada.licitacao_equipe (
  matricula nvarchar(20) NOT NULL,
  nome nvarchar(120) NOT NULL,
  papel nvarchar(12) NOT NULL CHECK (papel IN ('analista','assistente','supervisora')),
  localidade nvarchar(60) NULL,
  ativo bit NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (matricula)
);
GO

-- Parâmetros do mês de Licitações (Tabela e objetivo) · origem: Licitações / Controladoria · Fase 2
IF OBJECT_ID('entrada.licitacao_mes') IS NULL
CREATE TABLE entrada.licitacao_mes (
  competencia nvarchar(7) NOT NULL,
  tabela decimal(14,4) NOT NULL,
  objetivo_kg decimal(14,4) NOT NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (competencia)
);
GO

-- Contratos de Licitações do mês (uma linha por contrato e bloco) · origem: Licitações (planilha de comissões) · Fase 2
IF OBJECT_ID('entrada.licitacao_contratos') IS NULL
CREATE TABLE entrada.licitacao_contratos (
  competencia nvarchar(7) NOT NULL,
  bloco nvarchar(12) NOT NULL CHECK (bloco IN ('novo','renovacao','dispensa','reajuste','pecas')),
  seq decimal(14,4) NOT NULL,
  cod_cliente nvarchar(20) NULL,
  cliente nvarchar(120) NOT NULL,
  tipo nvarchar(10) NULL CHECK (tipo IN ('granel','cilindros')),
  preco decimal(14,4) NULL,
  b190 decimal(14,4) NULL,
  b500 decimal(14,4) NULL,
  b1000 decimal(14,4) NULL,
  b2000 decimal(14,4) NULL,
  b4000 decimal(14,4) NULL,
  p13 decimal(14,4) NULL,
  p20 decimal(14,4) NULL,
  p45 decimal(14,4) NULL,
  p90 decimal(14,4) NULL,
  vigencia_meses decimal(14,4) NULL,
  preco_anterior decimal(14,4) NULL,
  preco_majorado decimal(14,4) NULL,
  consumo_restante_kg decimal(14,4) NULL,
  valor decimal(14,4) NULL,
  nf nvarchar(30) NULL,
  descricao nvarchar(300) NULL,
  carregado_em datetime2 NOT NULL DEFAULT sysdatetime(),
  PRIMARY KEY (competencia, bloco, seq)
);
GO
