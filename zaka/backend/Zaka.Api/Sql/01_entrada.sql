-- Consigaz Comissões · contrato de dados (tabelas de entrada)
-- Gerado em 09/12/2026 a partir de integracao/contrato.py. Não edite à mão.
-- A TI alimenta estas tabelas a partir do Salesforce, do TOTVS e do RH (view, ETL, API ou arquivo).
-- A plataforma só lê. Carga completa ou incremental: as chaves primárias evitam duplicidade.
create schema if not exists entrada;

-- Regionais de venda · origem: RH / Comercial · Fase 1
create table if not exists entrada.regionais (
  id varchar(20) not null,
  nome varchar(80) not null,
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.regionais.id is 'Código da regional';
comment on column entrada.regionais.nome is 'Nome da regional';

-- Bases / filiais · origem: TOTVS (estabelecimentos) · Fase 1
create table if not exists entrada.bases (
  id varchar(20) not null,
  nome varchar(80) not null,
  uf varchar(2) not null,
  regional_id varchar(20) not null,
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.bases.id is 'Código da filial';
comment on column entrada.bases.nome is 'Nome da base';
comment on column entrada.bases.uf is 'Estado';
comment on column entrada.bases.regional_id is 'Regional da base (regionais.id)';

-- Equipes comerciais · origem: RH / Comercial · Fase 1
create table if not exists entrada.equipes (
  id varchar(20) not null,
  nome varchar(80) not null,
  modulo varchar(3) not null,
  base_id varchar(20),
  regional_id varchar(20) not null,
  supervisor_matricula varchar(20) not null,
  posicoes integer not null,
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.equipes.id is 'Código da equipe';
comment on column entrada.equipes.nome is 'Nome da equipe';
comment on column entrada.equipes.modulo is 'Módulo: ''COM'' (Comercial) ou ''PV'' (Pós-Vendas)';
comment on column entrada.equipes.base_id is 'Base da equipe (bases.id)';
comment on column entrada.equipes.regional_id is 'Regional (regionais.id)';
comment on column entrada.equipes.supervisor_matricula is 'Matrícula do supervisor';
comment on column entrada.equipes.posicoes is 'Número de posições (vagas) da equipe: define a meta da equipe';

-- Profissionais e usuários · origem: RH (folha) + Salesforce User + TOTVS ESCD0114 · Fase 1
create table if not exists entrada.profissionais (
  matricula varchar(20) not null,
  nome varchar(120) not null,
  cargo varchar(20) not null,
  modulo varchar(3),
  titulo varchar(80) not null,
  base_id varchar(20),
  regional_id varchar(20),
  equipe_id varchar(20),
  localidade varchar(60),
  usuario_salesforce varchar(40),
  codigo_representante varchar(20),
  email varchar(120) not null,
  ativo boolean not null,
  data_desligamento date,
  carregado_em timestamptz not null default now(),
  primary key (matricula)
);
comment on column entrada.profissionais.matricula is 'Matrícula na folha (identificador único na plataforma)';
comment on column entrada.profissionais.nome is 'Nome completo';
comment on column entrada.profissionais.cargo is 'Perfil: consultor, supervisor, regional, gg (gerente geral), presidente, admin';
comment on column entrada.profissionais.modulo is 'Área: ''COM'' ou ''PV'' (vazio para diretoria/admin)';
comment on column entrada.profissionais.titulo is 'Cargo como aparece na tela';
comment on column entrada.profissionais.base_id is 'Base (bases.id)';
comment on column entrada.profissionais.regional_id is 'Regional (regionais.id)';
comment on column entrada.profissionais.equipe_id is 'Equipe (equipes.id)';
comment on column entrada.profissionais.localidade is 'Localidade no Quadro RH (define o % de DSR)';
comment on column entrada.profissionais.usuario_salesforce is 'Id ou apelido do usuário no Salesforce (liga as vendas à matrícula)';
comment on column entrada.profissionais.codigo_representante is 'Código do representante no TOTVS (liga as OS à matrícula)';
comment on column entrada.profissionais.email is 'E-mail corporativo (login)';
comment on column entrada.profissionais.ativo is 'Ativo na folha';
comment on column entrada.profissionais.data_desligamento is 'Data de desligamento, se houver';

-- Clientes (contas) · origem: Salesforce Account · Fase 1
create table if not exists entrada.contas (
  id varchar(40) not null,
  codigo_cliente_totvs varchar(20),
  nome varchar(160) not null,
  documento varchar(20) not null,
  segmento varchar(20) not null,
  tipo_registro varchar(20),
  endereco varchar(200) not null,
  cep varchar(9) not null,
  cidade varchar(80) not null,
  base_id varchar(20) not null,
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.contas.id is 'Id da conta no Salesforce';
comment on column entrada.contas.codigo_cliente_totvs is 'Código do cliente no TOTVS (sem ele não há cruzamento com a OS)';
comment on column entrada.contas.nome is 'Razão social / nome';
comment on column entrada.contas.documento is 'CNPJ ou CPF (só números)';
comment on column entrada.contas.segmento is '''Empresa'', ''Condomínio'' ou ''Pessoa Física'' (define o adicional)';
comment on column entrada.contas.tipo_registro is 'Tipo de registro: ''Coletivo'' ou ''Conta Sim''';
comment on column entrada.contas.endereco is 'Logradouro e número (usado na trava de duplicidade)';
comment on column entrada.contas.cep is 'CEP';
comment on column entrada.contas.cidade is 'Cidade';
comment on column entrada.contas.base_id is 'Base que atende o cliente (bases.id)';

-- Captações (vendas novas) · origem: Salesforce Opportunity / objeto de captação + NF do TOTVS · Fase 1
create table if not exists entrada.captacoes (
  id varchar(40) not null,
  conta_id varchar(40) not null,
  vendedor_salesforce varchar(40) not null,
  recipiente varchar(20) not null,
  quantidade integer not null,
  consumo_kg_mes numeric(14,4) not null,
  contrato_meses integer not null,
  nova_captacao boolean not null,
  nf_numero varchar(20),
  nf_data date,
  assinado boolean not null,
  data_assinatura date,
  criado_em date not null,
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.captacoes.id is 'Id da captação no Salesforce';
comment on column entrada.captacoes.conta_id is 'Conta (contas.id)';
comment on column entrada.captacoes.vendedor_salesforce is 'Usuário vendedor (profissionais.usuario_salesforce)';
comment on column entrada.captacoes.recipiente is 'Equipamento: P13, P20, P45, P190 ou tanque (recipientes.codigo)';
comment on column entrada.captacoes.quantidade is 'Quantidade de recipientes';
comment on column entrada.captacoes.consumo_kg_mes is 'Consumo previsto em kg/mês (calcula o giro)';
comment on column entrada.captacoes.contrato_meses is 'Prazo do contrato em meses';
comment on column entrada.captacoes.nova_captacao is '1 = cliente novo; 0 = captação em outra linha';
comment on column entrada.captacoes.nf_numero is 'Número da nota fiscal (sem NF a comissão fica bloqueada)';
comment on column entrada.captacoes.nf_data is 'Data de emissão da NF';
comment on column entrada.captacoes.assinado is 'Contrato assinado (sem assinatura paga 50% e a diferença depois)';
comment on column entrada.captacoes.data_assinatura is 'Data da assinatura';
comment on column entrada.captacoes.criado_em is 'Data de criação da captação';

-- Ordens de serviço · origem: TOTVS ESOS0301 / ESOS0306 · Fase 1
create table if not exists entrada.ordens_servico (
  numero varchar(20) not null,
  codigo_cliente varchar(20) not null,
  motivo integer not null,
  situacao varchar(20) not null,
  data_conclusao date,
  item varchar(80) not null,
  recipiente varchar(20),
  quantidade integer not null,
  codigo_representante varchar(20) not null,
  endereco_entrega varchar(200),
  cep varchar(9),
  qt_retorno integer,
  carregado_em timestamptz not null default now(),
  primary key (numero)
);
comment on column entrada.ordens_servico.numero is 'Número da OS';
comment on column entrada.ordens_servico.codigo_cliente is 'Código do cliente TOTVS (contas.codigo_cliente_totvs)';
comment on column entrada.ordens_servico.motivo is 'Código do motivo da OS';
comment on column entrada.ordens_servico.situacao is '''Aberta'', ''Atendida'' ou ''Executada''';
comment on column entrada.ordens_servico.data_conclusao is 'Data de conclusão (a comissão é paga no mês da conclusão)';
comment on column entrada.ordens_servico.item is 'Item da OS. Instalação de captação começa com ''Tanque'' (ou mapear motivos)';
comment on column entrada.ordens_servico.recipiente is 'Equipamento instalado (recipientes.codigo)';
comment on column entrada.ordens_servico.quantidade is 'Quantidade';
comment on column entrada.ordens_servico.codigo_representante is 'Representante da OS (profissionais.codigo_representante)';
comment on column entrada.ordens_servico.endereco_entrega is 'Endereço de entrega da OS (captação única por endereço)';
comment on column entrada.ordens_servico.cep is 'CEP da entrega';
comment on column entrada.ordens_servico.qt_retorno is 'Quantidade de retorno';

-- Acordos comerciais (peças e serviços de condomínio) · origem: TOTVS ESOS0306 · Fase 1
create table if not exists entrada.acordos (
  numero varchar(20) not null,
  codigo_cliente varchar(20) not null,
  situacao varchar(20) not null,
  data_conclusao date,
  valor_servico numeric(14,4) not null,
  codigo_representante varchar(20) not null,
  parcelas integer,
  desconto_pct numeric(14,4),
  os_numero varchar(20),
  carregado_em timestamptz not null default now(),
  primary key (numero)
);
comment on column entrada.acordos.numero is 'Número do acordo (vira o Nº da proposta)';
comment on column entrada.acordos.codigo_cliente is 'Código do cliente TOTVS';
comment on column entrada.acordos.situacao is '''Aberta'', ''Atendida'' ou ''Cancelada'' (só ''Atendida'' gera comissão)';
comment on column entrada.acordos.data_conclusao is 'Data de conclusão';
comment on column entrada.acordos.valor_servico is 'Valor do serviço (R$)';
comment on column entrada.acordos.codigo_representante is 'Representante';
comment on column entrada.acordos.parcelas is 'Parcelas (vazio = considera 1)';
comment on column entrada.acordos.desconto_pct is 'Desconto em fração (vazio = considera 0%)';
comment on column entrada.acordos.os_numero is 'OS relacionada (evita pagar duas vezes com o Salesforce)';

-- Representantes · origem: TOTVS ESCD0114 · Fase 1
create table if not exists entrada.representantes (
  codigo varchar(20) not null,
  nome varchar(120) not null,
  ativo boolean not null,
  departamento varchar(20) not null,
  codigo_supervisor varchar(20),
  carregado_em timestamptz not null default now(),
  primary key (codigo)
);
comment on column entrada.representantes.codigo is 'Código do representante';
comment on column entrada.representantes.nome is 'Nome';
comment on column entrada.representantes.ativo is 'Ativo no TOTVS';
comment on column entrada.representantes.departamento is '''Comercial'' ou ''Pós-Vendas''';
comment on column entrada.representantes.codigo_supervisor is 'Representante do supervisor';

-- Peças e serviços · origem: Salesforce Opportunity (peças/serviços) · Fase 1
create table if not exists entrada.oportunidades_pecas (
  id varchar(40) not null,
  conta_id varchar(40) not null,
  vendedor_salesforce varchar(40) not null,
  descricao varchar(200) not null,
  valor numeric(14,4) not null,
  desconto_pct numeric(14,4) not null,
  parcelas integer not null,
  proposta varchar(40) not null,
  data_fechamento date not null,
  os_numero varchar(20),
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.oportunidades_pecas.id is 'Id da oportunidade';
comment on column entrada.oportunidades_pecas.conta_id is 'Conta (contas.id)';
comment on column entrada.oportunidades_pecas.vendedor_salesforce is 'Usuário vendedor';
comment on column entrada.oportunidades_pecas.descricao is 'Descrição';
comment on column entrada.oportunidades_pecas.valor is 'Valor da venda (R$)';
comment on column entrada.oportunidades_pecas.desconto_pct is 'Desconto concedido, em fração (0,15 = 15%)';
comment on column entrada.oportunidades_pecas.parcelas is 'Número de parcelas';
comment on column entrada.oportunidades_pecas.proposta is 'Número da proposta';
comment on column entrada.oportunidades_pecas.data_fechamento is 'Data de fechamento (ganha)';
comment on column entrada.oportunidades_pecas.os_numero is 'OS relacionada (ordens_servico.numero)';

-- Ocorrências (Cases) · origem: Salesforce Case · Fase 1
create table if not exists entrada.ocorrencias (
  id varchar(40) not null,
  numero varchar(20) not null,
  conta_id varchar(40) not null,
  proprietario_salesforce varchar(40) not null,
  tipo varchar(20) not null,
  abertura date not null,
  conclusao date,
  no_prazo boolean not null,
  recipiente varchar(20),
  quantidade integer,
  base_kg numeric(14,4),
  preco_kg numeric(14,4),
  valor numeric(14,4),
  consumo_kg_mes numeric(14,4),
  cliente_original varchar(160),
  carregado_em timestamptz not null default now(),
  primary key (id)
);
comment on column entrada.ocorrencias.id is 'Id do Case';
comment on column entrada.ocorrencias.numero is 'Número da ocorrência';
comment on column entrada.ocorrencias.conta_id is 'Conta (contas.id)';
comment on column entrada.ocorrencias.proprietario_salesforce is 'Usuário proprietário';
comment on column entrada.ocorrencias.tipo is 'transferencia (Fase 1); reativacao, consumo_extra, indicacao, fid_contasim, fid_pitstop, fid_granel, comodato, atendimento (Fase 2)';
comment on column entrada.ocorrencias.abertura is 'Data de abertura';
comment on column entrada.ocorrencias.conclusao is 'Data de conclusão';
comment on column entrada.ocorrencias.no_prazo is 'Concluída dentro do prazo (SLA)';
comment on column entrada.ocorrencias.recipiente is 'Equipamento (transferências)';
comment on column entrada.ocorrencias.quantidade is 'Quantidade (transferências)';
comment on column entrada.ocorrencias.base_kg is 'Kg base (Pós-Vendas)';
comment on column entrada.ocorrencias.preco_kg is 'Preço por kg (Pós-Vendas)';
comment on column entrada.ocorrencias.valor is 'Valor (Pós-Vendas)';
comment on column entrada.ocorrencias.consumo_kg_mes is 'Consumo mensal do cliente (reativação: 20% a partir de 5.000 kg/mês)';
comment on column entrada.ocorrencias.cliente_original is 'Campo "Cliente original" da ocorrência (localiza o equipamento do transferido)';

-- Ocorrências no prazo por equipe · origem: Salesforce Case (consolidado) · Fase 1
create table if not exists entrada.ocorrencias_equipe (
  equipe_id varchar(20) not null,
  competencia varchar(7) not null,
  pct_no_prazo numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (equipe_id, competencia)
);
comment on column entrada.ocorrencias_equipe.equipe_id is 'Equipe (equipes.id)';
comment on column entrada.ocorrencias_equipe.competencia is 'Mês AAAA-MM';
comment on column entrada.ocorrencias_equipe.pct_no_prazo is 'Percentual no prazo, em fração (0,95 = 95%)';

-- Percentual de DSR por localidade · origem: RH (calendário) · Fase 1
create table if not exists entrada.dsr_localidade (
  localidade varchar(60) not null,
  competencia varchar(7) not null,
  pct_dsr numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (localidade, competencia)
);
comment on column entrada.dsr_localidade.localidade is 'Localidade (igual a profissionais.localidade)';
comment on column entrada.dsr_localidade.competencia is 'Mês da comissão AAAA-MM (o % vem do calendário do mês seguinte)';
comment on column entrada.dsr_localidade.pct_dsr is 'Percentual de DSR em fração (0,3043 = 30,43%)';

-- Posições (vagas) por equipe e mês · origem: Comercial (cadastro na plataforma) · Fase 1
create table if not exists entrada.posicoes_equipe (
  equipe_id varchar(20) not null,
  competencia varchar(7) not null,
  posicoes integer not null,
  carregado_em timestamptz not null default now(),
  primary key (equipe_id, competencia)
);
comment on column entrada.posicoes_equipe.equipe_id is 'Equipe';
comment on column entrada.posicoes_equipe.competencia is 'Mês AAAA-MM';
comment on column entrada.posicoes_equipe.posicoes is 'Número de posições (meta da equipe = posições × 3.000 kg)';

-- Transferências entre equipes · origem: Comercial (cadastro) · Fase 1
create table if not exists entrada.transferencias_equipe (
  matricula varchar(20) not null,
  equipe_origem varchar(20) not null,
  equipe_destino varchar(20) not null,
  vigencia varchar(7) not null,
  observacao varchar(200),
  carregado_em timestamptz not null default now(),
  primary key (matricula, vigencia)
);
comment on column entrada.transferencias_equipe.matricula is 'Matrícula do consultor';
comment on column entrada.transferencias_equipe.equipe_origem is 'Equipe de origem';
comment on column entrada.transferencias_equipe.equipe_destino is 'Equipe de destino';
comment on column entrada.transferencias_equipe.vigencia is 'Mês a partir do qual vale (AAAA-MM)';
comment on column entrada.transferencias_equipe.observacao is 'Observação para os rankings';

-- Pagamentos já feitos antes da plataforma (carga inicial do livro) · origem: Livro atual (planilha) · Fase 1
create table if not exists entrada.pagamentos_historicos (
  tipo varchar(20) not null,
  chave_origem varchar(200) not null,
  parcela varchar(5) not null,
  competencia varchar(7) not null,
  codigo_cliente varchar(20),
  endereco varchar(200),
  cep varchar(9),
  recipiente varchar(20),
  ocorrencia varchar(20),
  proposta varchar(40),
  os_numero varchar(20),
  acordo varchar(20),
  carregado_em timestamptz not null default now(),
  primary key (tipo, chave_origem, parcela)
);
comment on column entrada.pagamentos_historicos.tipo is '''captacao'', ''transferido'', ''pecas'' ou ''acordo''';
comment on column entrada.pagamentos_historicos.chave_origem is 'Identificador do item pago (nº ocorrência, proposta, acordo ou cód. cliente + recipiente)';
comment on column entrada.pagamentos_historicos.parcela is '''1/1'', ''1/2'' ou ''2/2''';
comment on column entrada.pagamentos_historicos.competencia is 'Mês em que foi pago';
comment on column entrada.pagamentos_historicos.codigo_cliente is 'Cliente TOTVS (captação)';
comment on column entrada.pagamentos_historicos.endereco is 'Endereço de entrega (captação)';
comment on column entrada.pagamentos_historicos.cep is 'CEP (captação)';
comment on column entrada.pagamentos_historicos.recipiente is 'Equipamento (captação)';
comment on column entrada.pagamentos_historicos.ocorrencia is 'Nº da ocorrência (transferido)';
comment on column entrada.pagamentos_historicos.proposta is 'Nº da proposta (peças)';
comment on column entrada.pagamentos_historicos.os_numero is 'OS (peças)';
comment on column entrada.pagamentos_historicos.acordo is 'Nº do acordo ESOS0306';

-- Capacidade dos recipientes · origem: TOTVS (cadastro de itens) · Fase 1
create table if not exists entrada.recipientes (
  codigo varchar(20) not null,
  capacidade_kg numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (codigo)
);
comment on column entrada.recipientes.codigo is 'Código do recipiente';
comment on column entrada.recipientes.capacidade_kg is 'Capacidade em kg';

-- Faturamento por representante · origem: TOTVS · Fase 2
create table if not exists entrada.faturamento (
  codigo_representante varchar(20) not null,
  competencia varchar(7) not null,
  kg numeric(14,4) not null,
  valor numeric(14,4) not null,
  custo numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (codigo_representante, competencia)
);
comment on column entrada.faturamento.codigo_representante is 'Representante';
comment on column entrada.faturamento.competencia is 'Mês AAAA-MM';
comment on column entrada.faturamento.kg is 'Kg faturados';
comment on column entrada.faturamento.valor is 'Valor faturado (R$)';
comment on column entrada.faturamento.custo is 'Custo (R$)';

-- Metas de lucro bruto (Pós-Vendas) · origem: Controladoria · Fase 2
create table if not exists entrada.metas_pv (
  matricula varchar(20) not null,
  competencia varchar(7) not null,
  meta_lucro_bruto numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (matricula, competencia)
);
comment on column entrada.metas_pv.matricula is 'Matrícula';
comment on column entrada.metas_pv.competencia is 'Mês AAAA-MM';
comment on column entrada.metas_pv.meta_lucro_bruto is 'Meta de lucro bruto (R$)';

-- Vendas da Revenda (relatório ESFT0015, agregadas) · origem: TOTVS it-nota-fisc + nota-fiscal (ESFT0015) · Fase 2
create table if not exists entrada.vendas_revenda (
  competencia varchar(7) not null,
  cod_estabel varchar(20) not null,
  cod_cliente varchar(20) not null,
  cod_rep varchar(20) not null,
  cod_rep2 varchar(20),
  cod_canal varchar(10) not null,
  item varchar(40) not null,
  quantidade numeric(14,4) not null,
  valor numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (competencia, cod_estabel, cod_cliente, cod_rep, cod_canal, item)
);
comment on column entrada.vendas_revenda.competencia is 'Mês AAAA-MM (data de emissão da nota)';
comment on column entrada.vendas_revenda.cod_estabel is 'Estabelecimento (base)';
comment on column entrada.vendas_revenda.cod_cliente is 'Código do cliente TOTVS';
comment on column entrada.vendas_revenda.cod_rep is 'Representante 1 (vendedor da nota)';
comment on column entrada.vendas_revenda.cod_rep2 is 'Representante 2 (carteira do consultor de expansão); origem ainda a confirmar';
comment on column entrada.vendas_revenda.cod_canal is 'Canal de venda: 902 vinculado PAD, 903 independente, 908 venda de vasilhames';
comment on column entrada.vendas_revenda.item is 'Código do item (comparado em maiúsculas)';
comment on column entrada.vendas_revenda.quantidade is 'Quantidade faturada (primeira posição de qt-faturada), sem notas canceladas';
comment on column entrada.vendas_revenda.valor is 'Valor total dos itens (R$)';

-- Equipe da Revenda por base: quem é supervisor, vendedor interno ou consultor de expansão · origem: Comercial / RH (cadastro) · Fase 2
create table if not exists entrada.revenda_equipe (
  cod_estabel varchar(20) not null,
  cod_rep varchar(20) not null,
  funcao varchar(12) not null check (funcao in ('supervisor','interno','consultor')),
  nome varchar(120) not null,
  matricula varchar(20),
  ativo boolean,
  carregado_em timestamptz not null default now(),
  primary key (cod_estabel, cod_rep)
);
comment on column entrada.revenda_equipe.cod_estabel is 'Estabelecimento (base) da Revenda';
comment on column entrada.revenda_equipe.cod_rep is 'Código do representante no TOTVS (o mesmo do Representante 2 do ESFT0015 para consultores)';
comment on column entrada.revenda_equipe.funcao is 'supervisor, interno (vendedor interno) ou consultor (consultor de expansão)';
comment on column entrada.revenda_equipe.nome is 'Nome completo';
comment on column entrada.revenda_equipe.matricula is 'Matrícula na folha (vai para o Quadro RH)';
comment on column entrada.revenda_equipe.ativo is 'Ativo na equipe (vazio = ativo)';

-- Matriz de metas da Revenda por base e mês, mais a margem realizada da Controladoria · origem: Matriz / Comercial (metas) e Controladoria (margem até o dia 10) · Fase 2
create table if not exists entrada.revenda_metas (
  competencia varchar(7) not null,
  cod_estabel varchar(20) not null,
  meta_p13 numeric(14,4) not null,
  meta_p20 numeric(14,4),
  meta_p45 numeric(14,4),
  meta_ind_kg numeric(14,4),
  lb_orcado_p13 numeric(14,4) not null,
  lb_orcado_ind numeric(14,4) not null,
  margem_real_p13 numeric(14,4),
  margem_real_ind numeric(14,4),
  carregado_em timestamptz not null default now(),
  primary key (competencia, cod_estabel)
);
comment on column entrada.revenda_metas.competencia is 'Mês AAAA-MM';
comment on column entrada.revenda_metas.cod_estabel is 'Estabelecimento (base)';
comment on column entrada.revenda_metas.meta_p13 is 'Meta de volume de P13 da base (un)';
comment on column entrada.revenda_metas.meta_p20 is 'Meta de volume de P20 da base (un)';
comment on column entrada.revenda_metas.meta_p45 is 'Meta de volume de P45 da base (un)';
comment on column entrada.revenda_metas.meta_ind_kg is 'Meta Industrial da base em kg (vazio = P20 × 20 + P45 × 45)';
comment on column entrada.revenda_metas.lb_orcado_p13 is 'Lucro bruto orçado de P13 (R$)';
comment on column entrada.revenda_metas.lb_orcado_ind is 'Lucro bruto orçado do Industrial (R$)';
comment on column entrada.revenda_metas.margem_real_p13 is 'Margem realizada de P13 (R$/kg), da Controladoria até o dia 10';
comment on column entrada.revenda_metas.margem_real_ind is 'Margem realizada do Industrial (R$/kg), da Controladoria até o dia 10';

-- Meta individual de cada consultor de expansão por mês (un) · origem: Matriz / supervisor (meta da base × participação jan–ago) · Fase 2
create table if not exists entrada.revenda_metas_consultor (
  competencia varchar(7) not null,
  cod_rep varchar(20) not null,
  meta_p13 numeric(14,4) not null,
  meta_p20 numeric(14,4),
  meta_p45 numeric(14,4),
  meta_p90 numeric(14,4),
  carregado_em timestamptz not null default now(),
  primary key (competencia, cod_rep)
);
comment on column entrada.revenda_metas_consultor.competencia is 'Mês AAAA-MM';
comment on column entrada.revenda_metas_consultor.cod_rep is 'Código do representante (consultor)';
comment on column entrada.revenda_metas_consultor.meta_p13 is 'Meta de P13 (un)';
comment on column entrada.revenda_metas_consultor.meta_p20 is 'Meta de P20 (un)';
comment on column entrada.revenda_metas_consultor.meta_p45 is 'Meta de P45 (un)';
comment on column entrada.revenda_metas_consultor.meta_p90 is 'Meta de P90 (un)';

-- Lançamentos manuais da Revenda conferidos pelo supervisor (vasilhame, padronização, expansão, N.N, Gasbom) · origem: Supervisor da Revenda (planilha de controle e book fotográfico) · Fase 2
create table if not exists entrada.revenda_lancamentos (
  competencia varchar(7) not null,
  cod_rep varchar(20) not null,
  tipo varchar(30) not null check (tipo in ('vasilhame','padronizacao_direto','padronizacao_terceiro','expansao','nn','gasbom')),
  seq numeric(14,4) not null,
  quantidade numeric(14,4),
  valor numeric(14,4),
  classe varchar(5) check (classe in ('I','II','III+')),
  cliente varchar(120),
  observacao varchar(300),
  carregado_em timestamptz not null default now(),
  primary key (competencia, cod_rep, tipo, seq)
);
comment on column entrada.revenda_lancamentos.competencia is 'Mês AAAA-MM';
comment on column entrada.revenda_lancamentos.cod_rep is 'Quem recebe (código do representante)';
comment on column entrada.revenda_lancamentos.tipo is 'vasilhame (valor), padronizacao_direto, padronizacao_terceiro, expansao (com classe), nn ou gasbom (quantidade de lojas)';
comment on column entrada.revenda_lancamentos.seq is 'Número da linha (1, 2, 3...)';
comment on column entrada.revenda_lancamentos.quantidade is 'Quantidade de lojas (padronização, expansão, N.N, Gasbom)';
comment on column entrada.revenda_lancamentos.valor is 'Valor em R$ (vasilhame vendido, já pela faixa de preço)';
comment on column entrada.revenda_lancamentos.classe is 'Expansão: classe do cliente (I, II ou III+)';
comment on column entrada.revenda_lancamentos.cliente is 'Cliente ou loja (conferência)';
comment on column entrada.revenda_lancamentos.observacao is 'Observação';

-- Equipe de Licitações: quem recebe como Analista, Assistente ou Supervisora · origem: RH / Licitações · Fase 2
create table if not exists entrada.licitacao_equipe (
  matricula varchar(20) not null,
  nome varchar(120) not null,
  papel varchar(12) not null check (papel in ('analista','assistente','supervisora')),
  localidade varchar(60),
  ativo boolean,
  carregado_em timestamptz not null default now(),
  primary key (matricula)
);
comment on column entrada.licitacao_equipe.matricula is 'Matrícula na folha';
comment on column entrada.licitacao_equipe.nome is 'Nome completo';
comment on column entrada.licitacao_equipe.papel is 'analista, assistente ou supervisora';
comment on column entrada.licitacao_equipe.localidade is 'Localidade para o DSR (como em dsr_localidade)';
comment on column entrada.licitacao_equipe.ativo is 'Ativo (vazio = ativo)';

-- Parâmetros do mês de Licitações (Tabela e objetivo) · origem: Licitações / Controladoria · Fase 2
create table if not exists entrada.licitacao_mes (
  competencia varchar(7) not null,
  tabela numeric(14,4) not null,
  objetivo_kg numeric(14,4) not null,
  carregado_em timestamptz not null default now(),
  primary key (competencia)
);
comment on column entrada.licitacao_mes.competencia is 'Mês AAAA-MM';
comment on column entrada.licitacao_mes.tabela is 'Preço de Tabela (R$/kg); define a faixa de 55%';
comment on column entrada.licitacao_mes.objetivo_kg is 'Objetivo de volume do mês (kg), informativo';

-- Contratos de Licitações do mês (uma linha por contrato e bloco) · origem: Licitações (planilha de comissões) · Fase 2
create table if not exists entrada.licitacao_contratos (
  competencia varchar(7) not null,
  bloco varchar(12) not null check (bloco in ('novo','renovacao','dispensa','reajuste','pecas')),
  seq numeric(14,4) not null,
  cod_cliente varchar(20),
  cliente varchar(120) not null,
  tipo varchar(10) check (tipo in ('granel','cilindros')),
  preco numeric(14,4),
  b190 numeric(14,4),
  b500 numeric(14,4),
  b1000 numeric(14,4),
  b2000 numeric(14,4),
  b4000 numeric(14,4),
  p13 numeric(14,4),
  p20 numeric(14,4),
  p45 numeric(14,4),
  p90 numeric(14,4),
  vigencia_meses numeric(14,4),
  preco_anterior numeric(14,4),
  preco_majorado numeric(14,4),
  consumo_restante_kg numeric(14,4),
  valor numeric(14,4),
  nf varchar(30),
  descricao varchar(300),
  carregado_em timestamptz not null default now(),
  primary key (competencia, bloco, seq)
);
comment on column entrada.licitacao_contratos.competencia is 'Mês AAAA-MM';
comment on column entrada.licitacao_contratos.bloco is 'novo, renovacao, dispensa, reajuste ou pecas';
comment on column entrada.licitacao_contratos.seq is 'Número da linha dentro do bloco';
comment on column entrada.licitacao_contratos.cod_cliente is 'Código do cliente TOTVS';
comment on column entrada.licitacao_contratos.cliente is 'Nome do cliente';
comment on column entrada.licitacao_contratos.tipo is 'granel ou cilindros (novo, renovacao, dispensa)';
comment on column entrada.licitacao_contratos.preco is 'Preço (R$/kg)';
comment on column entrada.licitacao_contratos.b190 is 'Tanques de 190 kg';
comment on column entrada.licitacao_contratos.b500 is 'Tanques de 500 kg';
comment on column entrada.licitacao_contratos.b1000 is 'Tanques de 1000 kg';
comment on column entrada.licitacao_contratos.b2000 is 'Tanques de 2000 kg';
comment on column entrada.licitacao_contratos.b4000 is 'Tanques de 4000 kg';
comment on column entrada.licitacao_contratos.p13 is 'Cilindros P13';
comment on column entrada.licitacao_contratos.p20 is 'Cilindros P20';
comment on column entrada.licitacao_contratos.p45 is 'Cilindros P45';
comment on column entrada.licitacao_contratos.p90 is 'Cilindros P90';
comment on column entrada.licitacao_contratos.vigencia_meses is 'Vigência do contrato (meses); obrigatória para cilindros de novo e renovação';
comment on column entrada.licitacao_contratos.preco_anterior is 'Reajuste: preço anterior (R$/kg)';
comment on column entrada.licitacao_contratos.preco_majorado is 'Reajuste: preço majorado (R$/kg)';
comment on column entrada.licitacao_contratos.consumo_restante_kg is 'Reajuste: consumo restante no contrato (kg)';
comment on column entrada.licitacao_contratos.valor is 'Peças e serviços: valor (R$)';
comment on column entrada.licitacao_contratos.nf is 'Peças e serviços: nota fiscal';
comment on column entrada.licitacao_contratos.descricao is 'Peças e serviços: descrição';
