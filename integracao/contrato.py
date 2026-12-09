# Especificação única do contrato de dados. Gera:
#   sql/postgres/01_entrada.sql, sql/sqlserver/01_entrada.sql, 02_plataforma.sql (os dois)
#   docs/Contrato de dados - Consigaz Comissões.xlsx
# Uso: python3 integracao/contrato.py
import os, datetime
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI)

def T(n=120): return ('txt', n)
INT=('int',); NUM=('num',); DATA=('data',); DH=('datahora',); BOOL=('bool',)
PG = {'txt': lambda n: f'varchar({n})', 'int': lambda: 'integer', 'num': lambda: 'numeric(14,4)', 'data': lambda: 'date', 'datahora': lambda: 'timestamptz', 'bool': lambda: 'boolean'}
MS = {'txt': lambda n: f'nvarchar({n})', 'int': lambda: 'int', 'num': lambda: 'decimal(14,4)', 'data': lambda: 'date', 'datahora': lambda: 'datetime2', 'bool': lambda: 'bit'}
TXT_TIPO = {'txt': lambda n: f'Texto ({n})', 'int': lambda: 'Inteiro', 'num': lambda: 'Decimal', 'data': lambda: 'Data', 'datahora': lambda: 'Data e hora', 'bool': lambda: 'Sim/Não'}

# (coluna, tipo, obrigatório, descrição, origem sugerida, exemplo)
TABELAS = [
 ('regionais', 'Regionais de venda', 'RH / Comercial', 'Fase 1', ['id'], [
   ('id', T(20), True, 'Código da regional', 'Cadastro interno', 'R1'),
   ('nome', T(80), True, 'Nome da regional', 'Cadastro interno', 'Regional 1 · SP/PR')]),
 ('bases', 'Bases / filiais', 'TOTVS (estabelecimentos)', 'Fase 1', ['id'], [
   ('id', T(20), True, 'Código da filial', 'TOTVS', 'ARA'),
   ('nome', T(80), True, 'Nome da base', 'TOTVS', 'Araucária'),
   ('uf', T(2), True, 'Estado', 'TOTVS', 'PR'),
   ('regional_id', T(20), True, 'Regional da base (regionais.id)', 'Cadastro interno', 'R1')]),
 ('equipes', 'Equipes comerciais', 'RH / Comercial', 'Fase 1', ['id'], [
   ('id', T(20), True, 'Código da equipe', 'Cadastro interno', 'COM-ARA'),
   ('nome', T(80), True, 'Nome da equipe', 'Cadastro interno', 'Comercial Araucária'),
   ('modulo', T(3), True, "Módulo: 'COM' (Comercial) ou 'PV' (Pós-Vendas)", 'Cadastro interno', 'COM'),
   ('base_id', T(20), False, 'Base da equipe (bases.id)', 'Cadastro interno', 'ARA'),
   ('regional_id', T(20), True, 'Regional (regionais.id)', 'Cadastro interno', 'R1'),
   ('supervisor_matricula', T(20), True, 'Matrícula do supervisor', 'RH', '1101'),
   ('posicoes', INT, True, 'Número de posições (vagas) da equipe: define a meta da equipe', 'Comercial', '3')]),
 ('profissionais', 'Profissionais e usuários', 'RH (folha) + Salesforce User + TOTVS ESCD0114', 'Fase 1', ['matricula'], [
   ('matricula', T(20), True, 'Matrícula na folha (identificador único na plataforma)', 'RH', '2321'),
   ('nome', T(120), True, 'Nome completo', 'RH', 'Gustavo Pereira'),
   ('cargo', T(20), True, "Perfil: consultor, supervisor, regional, gg (gerente geral), presidente, admin", 'RH + regra de acesso', 'consultor'),
   ('modulo', T(3), False, "Área: 'COM' ou 'PV' (vazio para diretoria/admin)", 'RH', 'COM'),
   ('titulo', T(80), True, 'Cargo como aparece na tela', 'RH', 'Consultor(a) Comercial · Araucária'),
   ('base_id', T(20), False, 'Base (bases.id)', 'RH', 'ARA'),
   ('regional_id', T(20), False, 'Regional (regionais.id)', 'RH', 'R1'),
   ('equipe_id', T(20), False, 'Equipe (equipes.id)', 'RH', 'COM-ARA'),
   ('localidade', T(60), False, 'Localidade no Quadro RH (define o % de DSR)', 'RH Quadro', 'Araucária-PR'),
   ('usuario_salesforce', T(40), False, 'Id ou apelido do usuário no Salesforce (liga as vendas à matrícula)', 'Salesforce User', '005Hs00000AbCdE'),
   ('codigo_representante', T(20), False, 'Código do representante no TOTVS (liga as OS à matrícula)', 'TOTVS ESCD0114', '4102'),
   ('email', T(120), True, 'E-mail corporativo (login)', 'RH / AD', 'gustavo.pereira@consigaz.com.br'),
   ('ativo', BOOL, True, 'Ativo na folha', 'RH', '1'),
   ('data_desligamento', DATA, False, 'Data de desligamento, se houver', 'RH', '')]),
 ('contas', 'Clientes (contas)', 'Salesforce Account', 'Fase 1', ['id'], [
   ('id', T(40), True, 'Id da conta no Salesforce', 'Salesforce Account.Id', '001Hs00000XyZ12'),
   ('codigo_cliente_totvs', T(20), False, 'Código do cliente no TOTVS (sem ele não há cruzamento com a OS)', 'Salesforce (campo de integração)', '30215'),
   ('nome', T(160), True, 'Razão social / nome', 'Salesforce', 'Condomínio Residencial Mirante Sul'),
   ('documento', T(20), True, 'CNPJ ou CPF (só números)', 'Salesforce', '12345678000190'),
   ('segmento', T(20), True, "'Empresa', 'Condomínio' ou 'Pessoa Física' (define o adicional)", 'Salesforce', 'Condomínio'),
   ('tipo_registro', T(20), False, "Tipo de registro: 'Coletivo' ou 'Conta Sim'", 'Salesforce RecordType', 'Coletivo'),
   ('endereco', T(200), True, 'Logradouro e número (usado na trava de duplicidade)', 'Salesforce', 'Rua das Araucárias, 120'),
   ('cep', T(9), True, 'CEP', 'Salesforce', '83705-000'),
   ('cidade', T(80), True, 'Cidade', 'Salesforce', 'Araucária'),
   ('base_id', T(20), True, 'Base que atende o cliente (bases.id)', 'Salesforce / TOTVS', 'ARA')]),
 ('captacoes', 'Captações (vendas novas)', 'Salesforce Opportunity / objeto de captação + NF do TOTVS', 'Fase 1', ['id'], [
   ('id', T(40), True, 'Id da captação no Salesforce', 'Salesforce', '006Hs00000Cap01'),
   ('conta_id', T(40), True, 'Conta (contas.id)', 'Salesforce', '001Hs00000XyZ12'),
   ('vendedor_salesforce', T(40), True, 'Usuário vendedor (profissionais.usuario_salesforce)', 'Salesforce Owner', '005Hs00000AbCdE'),
   ('recipiente', T(20), True, 'Equipamento: P13, P20, P45, P190 ou tanque (recipientes.codigo)', 'Salesforce', 'P190'),
   ('quantidade', INT, True, 'Quantidade de recipientes', 'Salesforce', '2'),
   ('consumo_kg_mes', NUM, True, 'Consumo previsto em kg/mês (calcula o giro)', 'Salesforce', '450'),
   ('contrato_meses', INT, True, 'Prazo do contrato em meses', 'Salesforce', '36'),
   ('nova_captacao', BOOL, True, '1 = cliente novo; 0 = captação em outra linha', 'Salesforce', '1'),
   ('nf_numero', T(20), False, 'Número da nota fiscal (sem NF a comissão fica bloqueada)', 'TOTVS faturamento', '185522'),
   ('nf_data', DATA, False, 'Data de emissão da NF', 'TOTVS faturamento', '2026-11-18'),
   ('assinado', BOOL, True, 'Contrato assinado (sem assinatura paga 50% e a diferença depois)', 'Salesforce / contratos', '1'),
   ('data_assinatura', DATA, False, 'Data da assinatura', 'Salesforce / contratos', '2026-11-19'),
   ('criado_em', DATA, True, 'Data de criação da captação', 'Salesforce', '2026-11-12')]),
 ('ordens_servico', 'Ordens de serviço', 'TOTVS ESOS0301 / ESOS0306', 'Fase 1', ['numero'], [
   ('numero', T(20), True, 'Número da OS', 'TOTVS', '771204'),
   ('codigo_cliente', T(20), True, 'Código do cliente TOTVS (contas.codigo_cliente_totvs)', 'TOTVS', '30215'),
   ('motivo', INT, True, 'Código do motivo da OS', 'TOTVS', '12'),
   ('situacao', T(20), True, "'Aberta', 'Atendida' ou 'Executada'", 'TOTVS', 'Atendida'),
   ('data_conclusao', DATA, False, 'Data de conclusão (a comissão é paga no mês da conclusão)', 'TOTVS', '2026-11-21'),
   ('item', T(80), True, "Item da OS. Instalação de captação começa com 'Tanque' (ou mapear motivos)", 'TOTVS', 'Tanque P190 · instalação'),
   ('recipiente', T(20), False, 'Equipamento instalado (recipientes.codigo)', 'TOTVS', 'P190'),
   ('quantidade', INT, True, 'Quantidade', 'TOTVS', '2'),
   ('codigo_representante', T(20), True, 'Representante da OS (profissionais.codigo_representante)', 'TOTVS', '4102'),
   ('endereco_entrega', T(200), False, 'Endereço de entrega da OS (captação única por endereço)', 'TOTVS ESOS0301', 'Rua das Araucárias, 120 Galpão 2'),
   ('cep', T(9), False, 'CEP da entrega', 'TOTVS ESOS0301', '83705-000'),
   ('qt_retorno', INT, False, 'Quantidade de retorno', 'TOTVS ESOS0301', '0')]),
 ('acordos', 'Acordos comerciais (peças e serviços de condomínio)', 'TOTVS ESOS0306', 'Fase 1', ['numero'], [
   ('numero', T(20), True, 'Número do acordo (vira o Nº da proposta)', 'TOTVS ESOS0306', 'AC70012'),
   ('codigo_cliente', T(20), True, 'Código do cliente TOTVS', 'TOTVS ESOS0306', '30215'),
   ('situacao', T(20), True, "'Aberta', 'Atendida' ou 'Cancelada' (só 'Atendida' gera comissão)", 'TOTVS ESOS0306', 'Atendida'),
   ('data_conclusao', DATA, False, 'Data de conclusão', 'TOTVS ESOS0306', '2026-11-14'),
   ('valor_servico', NUM, True, 'Valor do serviço (R$)', 'TOTVS ESOS0306', '1250.00'),
   ('codigo_representante', T(20), True, 'Representante', 'TOTVS ESOS0306', '4102'),
   ('parcelas', INT, False, 'Parcelas (vazio = considera 1)', 'TOTVS ESOS0306', ''),
   ('desconto_pct', NUM, False, 'Desconto em fração (vazio = considera 0%)', 'TOTVS ESOS0306', ''),
   ('os_numero', T(20), False, 'OS relacionada (evita pagar duas vezes com o Salesforce)', 'TOTVS', '')]),
 ('representantes', 'Representantes', 'TOTVS ESCD0114', 'Fase 1', ['codigo'], [
   ('codigo', T(20), True, 'Código do representante', 'TOTVS', '4102'),
   ('nome', T(120), True, 'Nome', 'TOTVS', 'Gustavo Pereira'),
   ('ativo', BOOL, True, 'Ativo no TOTVS', 'TOTVS', '1'),
   ('departamento', T(20), True, "'Comercial' ou 'Pós-Vendas'", 'TOTVS', 'Comercial'),
   ('codigo_supervisor', T(20), False, 'Representante do supervisor', 'TOTVS', '4100')]),
 ('oportunidades_pecas', 'Peças e serviços', 'Salesforce Opportunity (peças/serviços)', 'Fase 1', ['id'], [
   ('id', T(40), True, 'Id da oportunidade', 'Salesforce', '006Hs00000Pec01'),
   ('conta_id', T(40), True, 'Conta (contas.id)', 'Salesforce', '001Hs00000XyZ12'),
   ('vendedor_salesforce', T(40), True, 'Usuário vendedor', 'Salesforce Owner', '005Hs00000AbCdE'),
   ('descricao', T(200), True, 'Descrição', 'Salesforce', 'Troca de regulador e mangueiras'),
   ('valor', NUM, True, 'Valor da venda (R$)', 'Salesforce', '1664.40'),
   ('desconto_pct', NUM, True, 'Desconto concedido, em fração (0,15 = 15%)', 'Salesforce', '0'),
   ('parcelas', INT, True, 'Número de parcelas', 'Salesforce', '3'),
   ('proposta', T(40), True, 'Número da proposta', 'Salesforce', 'PR-2026-0912'),
   ('data_fechamento', DATA, True, 'Data de fechamento (ganha)', 'Salesforce', '2026-11-16'),
   ('os_numero', T(20), False, 'OS relacionada (ordens_servico.numero)', 'Salesforce / TOTVS', '771300')]),
 ('ocorrencias', 'Ocorrências (Cases)', 'Salesforce Case', 'Fase 1', ['id'], [
   ('id', T(40), True, 'Id do Case', 'Salesforce', '500Hs00000Oc001'),
   ('numero', T(20), True, 'Número da ocorrência', 'Salesforce CaseNumber', '00184521'),
   ('conta_id', T(40), True, 'Conta (contas.id)', 'Salesforce', '001Hs00000XyZ12'),
   ('proprietario_salesforce', T(40), True, 'Usuário proprietário', 'Salesforce Owner', '005Hs00000AbCdE'),
   ('tipo', T(20), True, 'transferencia (Fase 1); reativacao, consumo_extra, indicacao, fid_contasim, fid_pitstop, fid_granel, comodato, atendimento (Fase 2)', 'Salesforce', 'transferencia'),
   ('abertura', DATA, True, 'Data de abertura', 'Salesforce', '2026-11-03'),
   ('conclusao', DATA, False, 'Data de conclusão', 'Salesforce', '2026-11-17'),
   ('no_prazo', BOOL, True, 'Concluída dentro do prazo (SLA)', 'Salesforce', '1'),
   ('recipiente', T(20), False, 'Equipamento (transferências)', 'Salesforce', 'P45'),
   ('quantidade', INT, False, 'Quantidade (transferências)', 'Salesforce', '4'),
   ('base_kg', NUM, False, 'Kg base (Pós-Vendas)', 'Salesforce', ''),
   ('preco_kg', NUM, False, 'Preço por kg (Pós-Vendas)', 'Salesforce', ''),
   ('valor', NUM, False, 'Valor (Pós-Vendas)', 'Salesforce', ''),
   ('consumo_kg_mes', NUM, False, 'Consumo mensal do cliente (reativação: 20% a partir de 5.000 kg/mês)', 'Salesforce / TOTVS', ''),
   ('cliente_original', T(160), False, 'Campo "Cliente original" da ocorrência (localiza o equipamento do transferido)', 'Salesforce', '')]),
 ('ocorrencias_equipe', 'Ocorrências no prazo por equipe', 'Salesforce Case (consolidado)', 'Fase 1', ['equipe_id', 'competencia'], [
   ('equipe_id', T(20), True, 'Equipe (equipes.id)', 'Consolidado', 'COM-ARA'),
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Consolidado', '2026-11'),
   ('pct_no_prazo', NUM, True, 'Percentual no prazo, em fração (0,95 = 95%)', 'Consolidado', '0.95')]),
 ('dsr_localidade', 'Percentual de DSR por localidade', 'RH (calendário)', 'Fase 1', ['localidade', 'competencia'], [
   ('localidade', T(60), True, 'Localidade (igual a profissionais.localidade)', 'RH', 'Araucária-PR'),
   ('competencia', T(7), True, 'Mês da comissão AAAA-MM (o % vem do calendário do mês seguinte)', 'RH', '2026-11'),
   ('pct_dsr', NUM, True, 'Percentual de DSR em fração (0,3043 = 30,43%)', 'RH', '0.3043')]),
 ('posicoes_equipe', 'Posições (vagas) por equipe e mês', 'Comercial (cadastro na plataforma)', 'Fase 1', ['equipe_id', 'competencia'], [
   ('equipe_id', T(20), True, 'Equipe', 'Comercial', 'COM-ARA'),
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Comercial', '2026-11'),
   ('posicoes', INT, True, 'Número de posições (meta da equipe = posições × 3.000 kg)', 'Comercial', '3')]),
 ('transferencias_equipe', 'Transferências entre equipes', 'Comercial (cadastro)', 'Fase 1', ['matricula', 'vigencia'], [
   ('matricula', T(20), True, 'Matrícula do consultor', 'Comercial', '2321'),
   ('equipe_origem', T(20), True, 'Equipe de origem', 'Comercial', 'COM-BAR'),
   ('equipe_destino', T(20), True, 'Equipe de destino', 'Comercial', 'COM-ARA'),
   ('vigencia', T(7), True, 'Mês a partir do qual vale (AAAA-MM)', 'Comercial', '2026-10'),
   ('observacao', T(200), False, 'Observação para os rankings', 'Comercial', '')]),
 ('pagamentos_historicos', 'Pagamentos já feitos antes da plataforma (carga inicial do livro)', 'Livro atual (planilha)', 'Fase 1', ['tipo', 'chave_origem', 'parcela'], [
   ('tipo', T(20), True, "'captacao', 'transferido', 'pecas' ou 'acordo'", 'Livro atual', 'captacao'),
   ('chave_origem', T(200), True, 'Identificador do item pago (nº ocorrência, proposta, acordo ou cód. cliente + recipiente)', 'Livro atual', '30215|B190'),
   ('parcela', T(5), True, "'1/1', '1/2' ou '2/2'", 'Livro atual', '1/1'),
   ('competencia', T(7), True, 'Mês em que foi pago', 'Livro atual', '2026-05'),
   ('codigo_cliente', T(20), False, 'Cliente TOTVS (captação)', 'Livro atual', '30215'),
   ('endereco', T(200), False, 'Endereço de entrega (captação)', 'Livro atual', 'Rua das Araucárias, 120'),
   ('cep', T(9), False, 'CEP (captação)', 'Livro atual', '83705-000'),
   ('recipiente', T(20), False, 'Equipamento (captação)', 'Livro atual', 'B190'),
   ('ocorrencia', T(20), False, 'Nº da ocorrência (transferido)', 'Livro atual', ''),
   ('proposta', T(40), False, 'Nº da proposta (peças)', 'Livro atual', ''),
   ('os_numero', T(20), False, 'OS (peças)', 'Livro atual', ''),
   ('acordo', T(20), False, 'Nº do acordo ESOS0306', 'Livro atual', '')]),
 ('recipientes', 'Capacidade dos recipientes', 'TOTVS (cadastro de itens)', 'Fase 1', ['codigo'], [
   ('codigo', T(20), True, 'Código do recipiente', 'TOTVS', 'P190'),
   ('capacidade_kg', NUM, True, 'Capacidade em kg', 'TOTVS', '190')]),
 ('faturamento', 'Faturamento por representante', 'TOTVS', 'Fase 2', ['codigo_representante', 'competencia'], [
   ('codigo_representante', T(20), True, 'Representante', 'TOTVS', '5201'),
   ('competencia', T(7), True, 'Mês AAAA-MM', 'TOTVS', '2026-11'),
   ('kg', NUM, True, 'Kg faturados', 'TOTVS', '35000'),
   ('valor', NUM, True, 'Valor faturado (R$)', 'TOTVS', '280000'),
   ('custo', NUM, True, 'Custo (R$)', 'TOTVS', '210000')]),
 ('metas_pv', 'Metas de lucro bruto (Pós-Vendas)', 'Controladoria', 'Fase 2', ['matricula', 'competencia'], [
   ('matricula', T(20), True, 'Matrícula', 'Controladoria', '2401'),
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Controladoria', '2026-11'),
   ('meta_lucro_bruto', NUM, True, 'Meta de lucro bruto (R$)', 'Controladoria', '70000')]),
 ('vendas_revenda', 'Vendas da Revenda (relatório ESFT0015, agregadas)', 'TOTVS it-nota-fisc + nota-fiscal (ESFT0015)', 'Fase 2', ['competencia', 'cod_estabel', 'cod_cliente', 'cod_rep', 'cod_canal', 'item'], [
   ('competencia', T(7), True, 'Mês AAAA-MM (data de emissão da nota)', 'TOTVS dt-emis-nota', '2026-10'),
   ('cod_estabel', T(20), True, 'Estabelecimento (base)', 'TOTVS cod-estabel', 'CAN'),
   ('cod_cliente', T(20), True, 'Código do cliente TOTVS', 'TOTVS cod-emitente', '30215'),
   ('cod_rep', T(20), True, 'Representante 1 (vendedor da nota)', 'TOTVS nota-fiscal.cod-rep', '7001'),
   ('cod_rep2', T(20), False, 'Representante 2 (carteira do consultor de expansão); origem ainda a confirmar', 'TOTVS (a confirmar)', '91001'),
   ('cod_canal', T(10), True, "Canal de venda: 902 vinculado PAD, 903 independente, 908 venda de vasilhames", 'TOTVS nota-fiscal.cod-canal-venda', '902'),
   ('item', T(40), True, 'Código do item (comparado em maiúsculas)', 'TOTVS it-nota-fisc.it-codigo', 'GC0013'),
   ('quantidade', NUM, True, 'Quantidade faturada (primeira posição de qt-faturada), sem notas canceladas', 'TOTVS it-nota-fisc.qt-faturada', '480'),
   ('valor', NUM, True, 'Valor total dos itens (R$)', 'TOTVS it-nota-fisc.vl-tot-item', '56640.00')]),
 ('revenda_equipe', 'Equipe da Revenda por base: quem é supervisor, vendedor interno ou consultor de expansão', 'Comercial / RH (cadastro)', 'Fase 2', ['cod_estabel', 'cod_rep'], [
   ('cod_estabel', T(20), True, 'Estabelecimento (base) da Revenda', 'TOTVS cod-estabel', '006'),
   ('cod_rep', T(20), True, 'Código do representante no TOTVS (o mesmo do Representante 2 do ESFT0015 para consultores)', 'TOTVS repres.cod-rep', '91001'),
   ('funcao', T(12), True, "supervisor, interno (vendedor interno) ou consultor (consultor de expansão)", 'Comercial', 'consultor'),
   ('nome', T(120), True, 'Nome completo', 'RH', 'Nome do consultor'),
   ('matricula', T(20), False, 'Matrícula na folha (vai para o Quadro RH)', 'RH', '333'),
   ('ativo', BOOL, False, 'Ativo na equipe (vazio = ativo)', 'RH', '1')]),
 ('revenda_metas', 'Matriz de metas da Revenda por base e mês, mais a margem realizada da Controladoria', 'Matriz / Comercial (metas) e Controladoria (margem até o dia 10)', 'Fase 2', ['competencia', 'cod_estabel'], [
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Matriz', '2026-10'),
   ('cod_estabel', T(20), True, 'Estabelecimento (base)', 'TOTVS', '006'),
   ('meta_p13', NUM, True, 'Meta de volume de P13 da base (un)', 'Matriz', '89642'),
   ('meta_p20', NUM, False, 'Meta de volume de P20 da base (un)', 'Matriz', '1300'),
   ('meta_p45', NUM, False, 'Meta de volume de P45 da base (un)', 'Matriz', '1462'),
   ('meta_ind_kg', NUM, False, 'Meta Industrial da base em kg (vazio = P20 × 20 + P45 × 45)', 'Matriz', '91790'),
   ('lb_orcado_p13', NUM, True, 'Lucro bruto orçado de P13 (R$)', 'Matriz', '1794632.84'),
   ('lb_orcado_ind', NUM, True, 'Lucro bruto orçado do Industrial (R$)', 'Matriz', '184497.90'),
   ('margem_real_p13', NUM, False, 'Margem realizada de P13 (R$/kg), da Controladoria até o dia 10', 'Controladoria', '1.53'),
   ('margem_real_ind', NUM, False, 'Margem realizada do Industrial (R$/kg), da Controladoria até o dia 10', 'Controladoria', '1.71')]),
 ('revenda_metas_consultor', 'Meta individual de cada consultor de expansão por mês (un)', 'Matriz / supervisor (meta da base × participação jan–ago)', 'Fase 2', ['competencia', 'cod_rep'], [
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Comercial', '2026-10'),
   ('cod_rep', T(20), True, 'Código do representante (consultor)', 'TOTVS', '91001'),
   ('meta_p13', NUM, True, 'Meta de P13 (un)', 'Comercial', '29107'),
   ('meta_p20', NUM, False, 'Meta de P20 (un)', 'Comercial', '364'),
   ('meta_p45', NUM, False, 'Meta de P45 (un)', 'Comercial', '501'),
   ('meta_p90', NUM, False, 'Meta de P90 (un)', 'Comercial', '0')]),
 ('revenda_lancamentos', 'Lançamentos manuais da Revenda conferidos pelo supervisor (vasilhame, padronização, expansão, N.N, Gasbom)', 'Supervisor da Revenda (planilha de controle e book fotográfico)', 'Fase 2', ['competencia', 'cod_rep', 'tipo', 'seq'], [
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Supervisor', '2026-10'),
   ('cod_rep', T(20), True, 'Quem recebe (código do representante)', 'Supervisor', '91002'),
   ('tipo', T(30), True, "vasilhame (valor), padronizacao_direto, padronizacao_terceiro, expansao (com classe), nn ou gasbom (quantidade de lojas)", 'Supervisor', 'expansao'),
   ('seq', NUM, True, 'Número da linha (1, 2, 3...)', 'Supervisor', '1'),
   ('quantidade', NUM, False, 'Quantidade de lojas (padronização, expansão, N.N, Gasbom)', 'Supervisor', '1'),
   ('valor', NUM, False, 'Valor em R$ (vasilhame vendido, já pela faixa de preço)', 'Supervisor', '444.40'),
   ('classe', T(5), False, "Expansão: classe do cliente (I, II ou III+)", 'Supervisor', 'III+'),
   ('cliente', T(120), False, 'Cliente ou loja (conferência)', 'Supervisor', 'Loja exemplo'),
   ('observacao', T(300), False, 'Observação', 'Supervisor', 'Contrato assinado em 12/10')]),
 ('licitacao_equipe', 'Equipe de Licitações: quem recebe como Analista, Assistente ou Supervisora', 'RH / Licitações', 'Fase 2', ['matricula'], [
   ('matricula', T(20), True, 'Matrícula na folha', 'RH', '24'),
   ('nome', T(120), True, 'Nome completo', 'RH', 'Nome da analista'),
   ('papel', T(12), True, 'analista, assistente ou supervisora', 'Licitações', 'analista'),
   ('localidade', T(60), False, 'Localidade para o DSR (como em dsr_localidade)', 'RH', 'Barueri-SP'),
   ('ativo', BOOL, False, 'Ativo (vazio = ativo)', 'RH', '1')]),
 ('licitacao_mes', 'Parâmetros do mês de Licitações (Tabela e objetivo)', 'Licitações / Controladoria', 'Fase 2', ['competencia'], [
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Licitações', '2026-11'),
   ('tabela', NUM, True, 'Preço de Tabela (R$/kg); define a faixa de 55%', 'Licitações', '25'),
   ('objetivo_kg', NUM, True, 'Objetivo de volume do mês (kg), informativo', 'Licitações', '10000')]),
 ('licitacao_contratos', 'Contratos de Licitações do mês (uma linha por contrato e bloco)', 'Licitações (planilha de comissões)', 'Fase 2', ['competencia', 'bloco', 'seq'], [
   ('competencia', T(7), True, 'Mês AAAA-MM', 'Licitações', '2026-11'),
   ('bloco', T(12), True, 'novo, renovacao, dispensa, reajuste ou pecas', 'Licitações', 'renovacao'),
   ('seq', NUM, True, 'Número da linha dentro do bloco', 'Licitações', '1'),
   ('cod_cliente', T(20), False, 'Código do cliente TOTVS', 'TOTVS', '423280'),
   ('cliente', T(120), True, 'Nome do cliente', 'Licitações', 'Cliente exemplo'),
   ('tipo', T(10), False, 'granel ou cilindros (novo, renovacao, dispensa)', 'Licitações', 'granel'),
   ('preco', NUM, False, 'Preço (R$/kg)', 'Licitações', '4.70'),
   ('b190', NUM, False, 'Tanques de 190 kg', 'Licitações', '16'),
   ('b500', NUM, False, 'Tanques de 500 kg', 'Licitações', '0'),
   ('b1000', NUM, False, 'Tanques de 1000 kg', 'Licitações', '0'),
   ('b2000', NUM, False, 'Tanques de 2000 kg', 'Licitações', '0'),
   ('b4000', NUM, False, 'Tanques de 4000 kg', 'Licitações', '0'),
   ('p13', NUM, False, 'Cilindros P13', 'Licitações', '0'),
   ('p20', NUM, False, 'Cilindros P20', 'Licitações', '0'),
   ('p45', NUM, False, 'Cilindros P45', 'Licitações', '640'),
   ('p90', NUM, False, 'Cilindros P90', 'Licitações', '0'),
   ('vigencia_meses', NUM, False, 'Vigência do contrato (meses); obrigatória para cilindros de novo e renovação', 'Licitações', '12'),
   ('preco_anterior', NUM, False, 'Reajuste: preço anterior (R$/kg)', 'Licitações', '5.00'),
   ('preco_majorado', NUM, False, 'Reajuste: preço majorado (R$/kg)', 'Licitações', '5.50'),
   ('consumo_restante_kg', NUM, False, 'Reajuste: consumo restante no contrato (kg)', 'Licitações', '2000'),
   ('valor', NUM, False, 'Peças e serviços: valor (R$)', 'Licitações', '5100'),
   ('nf', T(30), False, 'Peças e serviços: nota fiscal', 'TOTVS', '51985'),
   ('descricao', T(300), False, 'Peças e serviços: descrição', 'Licitações', 'Venda de peças')]),
]

PLATAFORMA_PG = """-- Tabelas da própria plataforma (não vêm do Salesforce nem do TOTVS)
create schema if not exists plataforma;

-- Registro de eventos: aprovações, devoluções, mudanças de regra e auditoria.
-- O estado da plataforma é a soma destes eventos, aplicados em ordem.
create table if not exists plataforma.eventos (
  id bigint generated always as identity primary key,
  sala varchar(30) not null default 'producao',
  uid varchar(60) not null unique,
  tipo varchar(40) not null,
  dados jsonb not null default '{}'::jsonb,
  autor varchar(20),
  criado_em timestamptz not null default now()
);
create index if not exists eventos_sala_id on plataforma.eventos (sala, id);

-- Trilha de auditoria: eventos nunca são alterados nem apagados (só inseridos).
create or replace function plataforma.eventos_somente_inclusao() returns trigger language plpgsql as $$
begin
  raise exception 'plataforma.eventos é somente inclusão (trilha de auditoria)';
end $$;
drop trigger if exists eventos_somente_inclusao on plataforma.eventos;
create trigger eventos_somente_inclusao before update or delete on plataforma.eventos
  for each row execute function plataforma.eventos_somente_inclusao();

-- Cada leitura do schema entrada fica registrada com hash (permite saber com qual carga cada fechamento foi feito).
create table if not exists plataforma.cargas (
  id bigint generated always as identity primary key,
  hash varchar(64) not null,
  linhas integer not null,
  dados text not null,
  lida_em timestamptz not null default now()
);

-- Somente para o servidor de referência (login local). Em produção use o AD / Microsoft Entra.
create table if not exists plataforma.usuarios (
  matricula varchar(20) primary key,
  login varchar(120) not null unique,
  senha_hash varchar(200) not null,
  atualizado_em timestamptz not null default now()
);
"""
PLATAFORMA_MS = """-- Tabelas da própria plataforma (não vêm do Salesforce nem do TOTVS)
IF SCHEMA_ID('plataforma') IS NULL EXEC('CREATE SCHEMA plataforma');
GO
IF OBJECT_ID('plataforma.eventos') IS NULL
CREATE TABLE plataforma.eventos (
  id bigint IDENTITY(1,1) PRIMARY KEY,
  sala nvarchar(30) NOT NULL DEFAULT 'producao',
  uid nvarchar(60) NOT NULL UNIQUE,
  tipo nvarchar(40) NOT NULL,
  dados nvarchar(max) NOT NULL DEFAULT '{}',
  autor nvarchar(20) NULL,
  criado_em datetime2 NOT NULL DEFAULT sysdatetime()
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'eventos_sala_id' AND object_id = OBJECT_ID('plataforma.eventos'))
CREATE INDEX eventos_sala_id ON plataforma.eventos (sala, id);
GO
-- Trilha de auditoria: eventos nunca são alterados nem apagados (só inseridos).
CREATE OR ALTER TRIGGER plataforma.eventos_somente_inclusao ON plataforma.eventos
INSTEAD OF UPDATE, DELETE AS
BEGIN
  THROW 50001, 'plataforma.eventos é somente inclusão (trilha de auditoria)', 1;
END;
GO
IF OBJECT_ID('plataforma.cargas') IS NULL
CREATE TABLE plataforma.cargas (
  id bigint IDENTITY(1,1) PRIMARY KEY,
  hash nvarchar(64) NOT NULL,
  linhas int NOT NULL,
  dados nvarchar(max) NOT NULL,
  lida_em datetime2 NOT NULL DEFAULT sysdatetime()
);
GO
IF OBJECT_ID('plataforma.usuarios') IS NULL
CREATE TABLE plataforma.usuarios (
  matricula nvarchar(20) PRIMARY KEY,
  login nvarchar(120) NOT NULL UNIQUE,
  senha_hash nvarchar(200) NOT NULL,
  atualizado_em datetime2 NOT NULL DEFAULT sysdatetime()
);
GO
"""

# Valores permitidos (viram CHECK no banco): evitam carga com texto fora do combinado.
CHECKS = {
    ('licitacao_contratos', 'bloco'): ['novo', 'renovacao', 'dispensa', 'reajuste', 'pecas'],
    ('licitacao_contratos', 'tipo'): ['granel', 'cilindros'],
    ('revenda_equipe', 'funcao'): ['supervisor', 'interno', 'consultor'],
    ('revenda_lancamentos', 'tipo'): ['vasilhame', 'padronizacao_direto', 'padronizacao_terceiro', 'expansao', 'nn', 'gasbom'],
    ('revenda_lancamentos', 'classe'): ['I', 'II', 'III+'],
    ('licitacao_equipe', 'papel'): ['analista', 'assistente', 'supervisora'],
}

def ddl(dial):
    M = PG if dial == 'pg' else MS
    out = [f"-- Consigaz Comissões · contrato de dados (tabelas de entrada)\n-- Gerado em {datetime.date.today():%d/%m/%Y} a partir de integracao/contrato.py. Não edite à mão.\n-- A TI alimenta estas tabelas a partir do Salesforce, do TOTVS e do RH (view, ETL, API ou arquivo).\n-- A plataforma só lê. Carga completa ou incremental: as chaves primárias evitam duplicidade.\n"]
    out.append("create schema if not exists entrada;\n" if dial == 'pg' else "IF SCHEMA_ID('entrada') IS NULL EXEC('CREATE SCHEMA entrada');\nGO\n")
    for nome, titulo, origem, fase, pk, cols in TABELAS:
        linhas = []
        for c, t, obr, desc, *_ in cols:
            tipo = M[t[0]](*t[1:])
            ck = CHECKS.get((nome, c))
            lista = ','.join(f"'{v}'" for v in ck) if ck else ''
            linhas.append((f"  {c} {tipo}{' not null' if obr else ''}" + (f" check ({c} in ({lista}))" if ck else '')) if dial == 'pg'
                          else (f"  {c} {tipo} {'NOT NULL' if obr else 'NULL'}" + (f" CHECK ({c} IN ({lista}))" if ck else '')))
        linhas.append(f"  {'carregado_em timestamptz not null default now()' if dial == 'pg' else 'carregado_em datetime2 NOT NULL DEFAULT sysdatetime()'}")
        linhas.append(f"  {'primary key' if dial == 'pg' else 'PRIMARY KEY'} ({', '.join(pk)})")
        cab = f"\n-- {titulo} · origem: {origem} · {fase}\n"
        if dial == 'pg':
            out.append(cab + f"create table if not exists entrada.{nome} (\n" + ",\n".join(linhas) + "\n);\n")
            for c, t, obr, desc, *_ in cols: out.append(f"comment on column entrada.{nome}.{c} is '{desc.replace(chr(39), chr(39)*2)}';\n")
        else:
            out.append(cab + f"IF OBJECT_ID('entrada.{nome}') IS NULL\nCREATE TABLE entrada.{nome} (\n" + ",\n".join(linhas) + "\n);\nGO\n")
    return "".join(out)

def gravar(caminho, txt):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, 'w', encoding='utf-8') as f: f.write(txt)

gravar(f'{RAIZ}/sql/postgres/01_entrada.sql', ddl('pg'))
gravar(f'{RAIZ}/sql/sqlserver/01_entrada.sql', ddl('ms'))
gravar(f'{RAIZ}/sql/postgres/02_plataforma.sql', PLATAFORMA_PG)
gravar(f'{RAIZ}/sql/sqlserver/02_plataforma.sql', PLATAFORMA_MS)

# ---------- Dicionário em Excel ----------
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.drawing.image import Image as XLImage
from openpyxl.utils import get_column_letter as L
from PIL import Image as PImage
AZUL='003E88'; VERM='EE1B24'; ZEBRA='F8FAFC'; CINZA='64748B'; BORDA='E2E8F0'; F='Arial'
logo = f'{RAIZ}/src/assets/logo-consigaz.png'; tmp = '/tmp/logo_contrato.png'
im = PImage.open(logo); im.resize((200, int(im.height * 200 / im.width))).save(tmp)
wb = Workbook()
def cab(ws, titulo, sub, n):
    ws.sheet_view.showGridLines = False
    for c in range(1, n + 1):
        ws.cell(1, c).fill = PatternFill('solid', fgColor=AZUL); ws.cell(6, c).border = Border(bottom=Side(style='medium', color=VERM))
    ws.row_dimensions[1].height = 6; ws.row_dimensions[2].height = 40; ws.add_image(XLImage(tmp), 'A2')
    col0 = 2 if n <= 3 else max(3, n - 2)
    ws.merge_cells(start_row=2, start_column=col0, end_row=2, end_column=n)
    c = ws.cell(2, col0, f'CONTRATO DE DADOS\nversão 1 · {datetime.date.today():%d/%m/%Y}'); c.font = Font(name=F, size=9, bold=True, color=VERM); c.alignment = Alignment(horizontal='right', vertical='center', wrap_text=True)
    ws.merge_cells(start_row=3, start_column=1, end_row=3, end_column=n); t = ws.cell(3, 1, titulo); t.font = Font(name=F, size=16, bold=True, color=AZUL)
    ws.merge_cells(start_row=4, start_column=1, end_row=4, end_column=n); s = ws.cell(4, 1, sub); s.font = Font(name=F, size=10, color=CINZA); s.alignment = Alignment(wrap_text=True, vertical='top')
    ws.row_dimensions[3].height = 26; ws.row_dimensions[4].height = 30
    ws.page_setup.orientation = 'landscape'; ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.oddFooter.left.text = 'Consigaz Comissões · contrato de dados'; ws.oddFooter.right.text = 'Página &P de &N'
def tab(ws, lin, cols, linhas, alt=30):
    for i, (h, w) in enumerate(cols, 1):
        ws.column_dimensions[L(i)].width = w
        c = ws.cell(lin, i, h); c.font = Font(name=F, size=9, bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor=AZUL); c.alignment = Alignment(vertical='center', wrap_text=True)
    ws.row_dimensions[lin].height = 28
    for k, l in enumerate(linhas):
        r = lin + 1 + k; ws.row_dimensions[r].height = alt
        for i, v in enumerate(l, 1):
            c = ws.cell(r, i, v); c.font = Font(name=F, size=9, bold=(i == 1)); c.alignment = Alignment(vertical='top', wrap_text=True); c.border = Border(bottom=Side(style='hair', color=BORDA))
            if k % 2: c.fill = PatternFill('solid', fgColor=ZEBRA)
    ws.freeze_panes = ws.cell(lin + 1, 2); ws.auto_filter.ref = f'A{lin}:{L(len(cols))}{lin + len(linhas)}'; ws.print_title_rows = f'{lin}:{lin}'

ws = wb.active; ws.title = 'Tabelas'
linhas = [[f'entrada.{n}', ti, o, fa, ', '.join(pk), len(cs), sum(1 for c in cs if c[2])] for n, ti, o, fa, pk, cs in TABELAS]
linhas.append(['plataforma.eventos', 'Eventos da plataforma (aprovações, regras, auditoria)', 'Gerada pela própria plataforma', 'Fase 1', 'id', 7, 5])
linhas.append(['plataforma.usuarios', 'Login local (só no servidor de referência)', 'Opcional: em produção usar AD / Microsoft Entra', 'Opcional', 'matricula', 4, 4])
tab(ws, 8, [('Tabela', 26), ('Conteúdo', 34), ('Origem', 40), ('Fase', 9), ('Chave primária', 26), ('Campos', 9), ('Obrigatórios', 11)], linhas, 24)
cab(ws, 'Tabelas de entrada da plataforma', 'A TI cria estas tabelas no banco dela (scripts prontos para PostgreSQL e SQL Server em sql/) e as alimenta a partir do Salesforce, do TOTVS e do RH. A plataforma só lê. O detalhe de cada campo está na aba "Campos".', 7)
ws = wb.create_sheet('Campos')
linhas = []
for n, ti, o, fa, pk, cs in TABELAS:
    for c, t, obr, desc, orig, ex in cs:
        linhas.append([f'entrada.{n}', c, TXT_TIPO[t[0]](*t[1:]), 'Sim' if obr else 'Não', 'Sim' if c in pk else '', desc, orig, ex])
tab(ws, 8, [('Tabela', 24), ('Campo', 22), ('Tipo', 13), ('Obrigatório', 11), ('Chave', 7), ('Descrição', 58), ('Origem sugerida', 28), ('Exemplo', 26)], linhas, 26)
cab(ws, 'Dicionário de campos', 'Valores Sim/Não: 1 ou 0 (true/false no PostgreSQL). Datas no formato AAAA-MM-DD. Percentuais em fração (0,15 = 15%). Valores em reais com ponto decimal no banco.', 8)
ws = wb.create_sheet('Regras de carga')
REG = [
 ('Frequência', 'Captações, ordens de serviço, peças e ocorrências: a cada 15 minutos se possível (o consultor vê a comissão no celular logo após a conclusão da OS). Cadastros: diário. Faturamento e metas: mensal.'),
 ('Carga', 'Pode ser completa (apaga e recarrega) ou incremental (upsert pela chave primária). A plataforma recalcula tudo a cada leitura, então não há efeito colateral em recarregar.'),
 ('Histórico', 'Manter pelo menos 13 meses: o painel mostra 12 meses e a trava de duplicidade precisa ver o que já foi pago.'),
 ('Exclusões', 'Registro cancelado na origem deve ser removido (ou não enviado). A plataforma não usa registros apagados.'),
 ('Chaves de ligação', 'contas.codigo_cliente_totvs = ordens_servico.codigo_cliente; profissionais.usuario_salesforce = captacoes.vendedor_salesforce; profissionais.codigo_representante = ordens_servico.codigo_representante; captacoes.recipiente = recipientes.codigo.'),
 ('Qualidade', 'Campos obrigatórios vazios não travam a carga: a plataforma marca o lançamento como "bloqueado" ou "atenção" e mostra o motivo na tela de Exceções.'),
 ('Permissões do banco', 'O usuário de banco da plataforma precisa de: SELECT nas tabelas e views do schema entrada (só leitura); SELECT e INSERT em plataforma.eventos (sem UPDATE/DELETE: é a trilha de auditoria); SELECT, INSERT e DELETE em plataforma.cargas (fotos das leituras, com retenção); SELECT em plataforma.usuarios (só no login de contingência).'),
]
tab(ws, 8, [('Tema', 22), ('Regra', 120)], REG, 42)
cab(ws, 'Regras de carga', 'Como alimentar as tabelas de entrada.', 2)
os.makedirs(f'{RAIZ}/docs', exist_ok=True)
wb.save(f'{RAIZ}/docs/Contrato de dados - Consigaz Comissões.xlsx')
print('ok', len(TABELAS), 'tabelas,', sum(len(t[5]) for t in TABELAS), 'campos')
