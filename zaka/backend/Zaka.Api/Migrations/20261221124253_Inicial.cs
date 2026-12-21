using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Zaka.Api.Migrations
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "entrada");

            migrationBuilder.EnsureSchema(
                name: "plataforma");

            migrationBuilder.CreateTable(
                name: "acordos",
                schema: "entrada",
                columns: table => new
                {
                    numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Número do acordo (vira o Nº da proposta)"),
                    codigo_cliente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do cliente TOTVS"),
                    situacao = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "'Aberta', 'Atendida' ou 'Cancelada' (só 'Atendida' gera comissão)"),
                    data_conclusao = table.Column<DateOnly>(type: "date", nullable: true, comment: "Data de conclusão"),
                    valor_servico = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Valor do serviço (R$)"),
                    codigo_representante = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Representante"),
                    parcelas = table.Column<int>(type: "integer", nullable: true, comment: "Parcelas (vazio = considera 1)"),
                    desconto_pct = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Desconto em fração (vazio = considera 0%)"),
                    os_numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "OS relacionada (evita pagar duas vezes com o Salesforce)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("acordos_pkey", x => x.numero);
                });

            migrationBuilder.CreateTable(
                name: "bases",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código da filial"),
                    nome = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false, comment: "Nome da base"),
                    uf = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false, comment: "Estado"),
                    regional_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Regional da base (regionais.id)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("bases_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "captacoes",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Id da captação no Salesforce"),
                    conta_id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Conta (contas.id)"),
                    vendedor_salesforce = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Usuário vendedor (profissionais.usuario_salesforce)"),
                    recipiente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Equipamento: P13, P20, P45, P190 ou tanque (recipientes.codigo)"),
                    quantidade = table.Column<int>(type: "integer", nullable: false, comment: "Quantidade de recipientes"),
                    consumo_kg_mes = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Consumo previsto em kg/mês (calcula o giro)"),
                    contrato_meses = table.Column<int>(type: "integer", nullable: false, comment: "Prazo do contrato em meses"),
                    nova_captacao = table.Column<bool>(type: "boolean", nullable: false, comment: "1 = cliente novo; 0 = captação em outra linha"),
                    nf_numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Número da nota fiscal (sem NF a comissão fica bloqueada)"),
                    nf_data = table.Column<DateOnly>(type: "date", nullable: true, comment: "Data de emissão da NF"),
                    assinado = table.Column<bool>(type: "boolean", nullable: false, comment: "Contrato assinado (sem assinatura paga 50% e a diferença depois)"),
                    data_assinatura = table.Column<DateOnly>(type: "date", nullable: true, comment: "Data da assinatura"),
                    criado_em = table.Column<DateOnly>(type: "date", nullable: false, comment: "Data de criação da captação"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("captacoes_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "cargas",
                schema: "plataforma",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    linhas = table.Column<int>(type: "integer", nullable: false),
                    dados = table.Column<string>(type: "text", nullable: false),
                    lida_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("cargas_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "contas",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Id da conta no Salesforce"),
                    codigo_cliente_totvs = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Código do cliente no TOTVS (sem ele não há cruzamento com a OS)"),
                    nome = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false, comment: "Razão social / nome"),
                    documento = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "CNPJ ou CPF (só números)"),
                    segmento = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "'Empresa', 'Condomínio' ou 'Pessoa Física' (define o adicional)"),
                    tipo_registro = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Tipo de registro: 'Coletivo' ou 'Conta Sim'"),
                    endereco = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false, comment: "Logradouro e número (usado na trava de duplicidade)"),
                    cep = table.Column<string>(type: "character varying(9)", maxLength: 9, nullable: false, comment: "CEP"),
                    cidade = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false, comment: "Cidade"),
                    base_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Base que atende o cliente (bases.id)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("contas_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "dsr_localidade",
                schema: "entrada",
                columns: table => new
                {
                    localidade = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false, comment: "Localidade (igual a profissionais.localidade)"),
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês da comissão AAAA-MM (o % vem do calendário do mês seguinte)"),
                    pct_dsr = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Percentual de DSR em fração (0,3043 = 30,43%)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("dsr_localidade_pkey", x => new { x.localidade, x.competencia });
                });

            migrationBuilder.CreateTable(
                name: "equipes",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código da equipe"),
                    nome = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false, comment: "Nome da equipe"),
                    modulo = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false, comment: "Módulo: 'COM' (Comercial) ou 'PV' (Pós-Vendas)"),
                    base_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Base da equipe (bases.id)"),
                    regional_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Regional (regionais.id)"),
                    supervisor_matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Matrícula do supervisor"),
                    posicoes = table.Column<int>(type: "integer", nullable: false, comment: "Número de posições (vagas) da equipe: define a meta da equipe"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("equipes_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "eventos",
                schema: "plataforma",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    sala = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false, defaultValueSql: "'producao'::character varying"),
                    uid = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    tipo = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    dados = table.Column<string>(type: "jsonb", nullable: false, defaultValueSql: "'{}'::jsonb"),
                    autor = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("eventos_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "faturamento",
                schema: "entrada",
                columns: table => new
                {
                    codigo_representante = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Representante"),
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Kg faturados"),
                    valor = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Valor faturado (R$)"),
                    custo = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Custo (R$)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("faturamento_pkey", x => new { x.codigo_representante, x.competencia });
                });

            migrationBuilder.CreateTable(
                name: "licitacao_contratos",
                schema: "entrada",
                columns: table => new
                {
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    bloco = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false, comment: "novo, renovacao, dispensa, reajuste ou pecas"),
                    seq = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Número da linha dentro do bloco"),
                    cod_cliente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Código do cliente TOTVS"),
                    cliente = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false, comment: "Nome do cliente"),
                    tipo = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true, comment: "granel ou cilindros (novo, renovacao, dispensa)"),
                    preco = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Preço (R$/kg)"),
                    b190 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Tanques de 190 kg"),
                    b500 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Tanques de 500 kg"),
                    b1000 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Tanques de 1000 kg"),
                    b2000 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Tanques de 2000 kg"),
                    b4000 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Tanques de 4000 kg"),
                    p13 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Cilindros P13"),
                    p20 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Cilindros P20"),
                    p45 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Cilindros P45"),
                    p90 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Cilindros P90"),
                    vigencia_meses = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Vigência do contrato (meses); obrigatória para cilindros de novo e renovação"),
                    preco_anterior = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Reajuste: preço anterior (R$/kg)"),
                    preco_majorado = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Reajuste: preço majorado (R$/kg)"),
                    consumo_restante_kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Reajuste: consumo restante no contrato (kg)"),
                    valor = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Peças e serviços: valor (R$)"),
                    nf = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true, comment: "Peças e serviços: nota fiscal"),
                    descricao = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true, comment: "Peças e serviços: descrição"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("licitacao_contratos_pkey", x => new { x.competencia, x.bloco, x.seq });
                });

            migrationBuilder.CreateTable(
                name: "licitacao_equipe",
                schema: "entrada",
                columns: table => new
                {
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Matrícula na folha"),
                    nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false, comment: "Nome completo"),
                    papel = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false, comment: "analista, assistente ou supervisora"),
                    localidade = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true, comment: "Localidade para o DSR (como em dsr_localidade)"),
                    ativo = table.Column<bool>(type: "boolean", nullable: true, comment: "Ativo (vazio = ativo)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("licitacao_equipe_pkey", x => x.matricula);
                });

            migrationBuilder.CreateTable(
                name: "licitacao_mes",
                schema: "entrada",
                columns: table => new
                {
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    tabela = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Preço de Tabela (R$/kg); define a faixa de 55%"),
                    objetivo_kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Objetivo de volume do mês (kg), informativo"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("licitacao_mes_pkey", x => x.competencia);
                });

            migrationBuilder.CreateTable(
                name: "metas_pv",
                schema: "entrada",
                columns: table => new
                {
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Matrícula"),
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    meta_lucro_bruto = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Meta de lucro bruto (R$)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("metas_pv_pkey", x => new { x.matricula, x.competencia });
                });

            migrationBuilder.CreateTable(
                name: "ocorrencias",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Id do Case"),
                    numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Número da ocorrência"),
                    conta_id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Conta (contas.id)"),
                    proprietario_salesforce = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Usuário proprietário"),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "transferencia (Fase 1); reativacao, consumo_extra, indicacao, fid_contasim, fid_pitstop, fid_granel, comodato, atendimento (Fase 2)"),
                    abertura = table.Column<DateOnly>(type: "date", nullable: false, comment: "Data de abertura"),
                    conclusao = table.Column<DateOnly>(type: "date", nullable: true, comment: "Data de conclusão"),
                    no_prazo = table.Column<bool>(type: "boolean", nullable: false, comment: "Concluída dentro do prazo (SLA)"),
                    recipiente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Equipamento (transferências)"),
                    quantidade = table.Column<int>(type: "integer", nullable: true, comment: "Quantidade (transferências)"),
                    base_kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Kg base (Pós-Vendas)"),
                    preco_kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Preço por kg (Pós-Vendas)"),
                    valor = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Valor (Pós-Vendas)"),
                    consumo_kg_mes = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Consumo mensal do cliente (reativação: 20% a partir de 5.000 kg/mês)"),
                    cliente_original = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true, comment: "Campo \"Cliente original\" da ocorrência (localiza o equipamento do transferido)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("ocorrencias_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "ocorrencias_equipe",
                schema: "entrada",
                columns: table => new
                {
                    equipe_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Equipe (equipes.id)"),
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    pct_no_prazo = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Percentual no prazo, em fração (0,95 = 95%)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("ocorrencias_equipe_pkey", x => new { x.equipe_id, x.competencia });
                });

            migrationBuilder.CreateTable(
                name: "oportunidades_pecas",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Id da oportunidade"),
                    conta_id = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Conta (contas.id)"),
                    vendedor_salesforce = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Usuário vendedor"),
                    descricao = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false, comment: "Descrição"),
                    valor = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Valor da venda (R$)"),
                    desconto_pct = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Desconto concedido, em fração (0,15 = 15%)"),
                    parcelas = table.Column<int>(type: "integer", nullable: false, comment: "Número de parcelas"),
                    proposta = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Número da proposta"),
                    data_fechamento = table.Column<DateOnly>(type: "date", nullable: false, comment: "Data de fechamento (ganha)"),
                    os_numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "OS relacionada (ordens_servico.numero)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("oportunidades_pecas_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "ordens_servico",
                schema: "entrada",
                columns: table => new
                {
                    numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Número da OS"),
                    codigo_cliente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do cliente TOTVS (contas.codigo_cliente_totvs)"),
                    motivo = table.Column<int>(type: "integer", nullable: false, comment: "Código do motivo da OS"),
                    situacao = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "'Aberta', 'Atendida' ou 'Executada'"),
                    data_conclusao = table.Column<DateOnly>(type: "date", nullable: true, comment: "Data de conclusão (a comissão é paga no mês da conclusão)"),
                    item = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false, comment: "Item da OS. Instalação de captação começa com 'Tanque' (ou mapear motivos)"),
                    recipiente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Equipamento instalado (recipientes.codigo)"),
                    quantidade = table.Column<int>(type: "integer", nullable: false, comment: "Quantidade"),
                    codigo_representante = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Representante da OS (profissionais.codigo_representante)"),
                    endereco_entrega = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true, comment: "Endereço de entrega da OS (captação única por endereço)"),
                    cep = table.Column<string>(type: "character varying(9)", maxLength: 9, nullable: true, comment: "CEP da entrega"),
                    qt_retorno = table.Column<int>(type: "integer", nullable: true, comment: "Quantidade de retorno"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("ordens_servico_pkey", x => x.numero);
                });

            migrationBuilder.CreateTable(
                name: "pagamentos_historicos",
                schema: "entrada",
                columns: table => new
                {
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "'captacao', 'transferido', 'pecas' ou 'acordo'"),
                    chave_origem = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false, comment: "Identificador do item pago (nº ocorrência, proposta, acordo ou cód. cliente + recipiente)"),
                    parcela = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false, comment: "'1/1', '1/2' ou '2/2'"),
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês em que foi pago"),
                    codigo_cliente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Cliente TOTVS (captação)"),
                    endereco = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true, comment: "Endereço de entrega (captação)"),
                    cep = table.Column<string>(type: "character varying(9)", maxLength: 9, nullable: true, comment: "CEP (captação)"),
                    recipiente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Equipamento (captação)"),
                    ocorrencia = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Nº da ocorrência (transferido)"),
                    proposta = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true, comment: "Nº da proposta (peças)"),
                    os_numero = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "OS (peças)"),
                    acordo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Nº do acordo ESOS0306"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pagamentos_historicos_pkey", x => new { x.tipo, x.chave_origem, x.parcela });
                });

            migrationBuilder.CreateTable(
                name: "posicoes_equipe",
                schema: "entrada",
                columns: table => new
                {
                    equipe_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Equipe"),
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    posicoes = table.Column<int>(type: "integer", nullable: false, comment: "Número de posições (meta da equipe = posições × 3.000 kg)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("posicoes_equipe_pkey", x => new { x.equipe_id, x.competencia });
                });

            migrationBuilder.CreateTable(
                name: "profissionais",
                schema: "entrada",
                columns: table => new
                {
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Matrícula na folha (identificador único na plataforma)"),
                    nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false, comment: "Nome completo"),
                    cargo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Perfil: consultor, supervisor, regional, gg (gerente geral), presidente, admin"),
                    modulo = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: true, comment: "Área: 'COM' ou 'PV' (vazio para diretoria/admin)"),
                    titulo = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false, comment: "Cargo como aparece na tela"),
                    base_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Base (bases.id)"),
                    regional_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Regional (regionais.id)"),
                    equipe_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Equipe (equipes.id)"),
                    localidade = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true, comment: "Localidade no Quadro RH (define o % de DSR)"),
                    usuario_salesforce = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true, comment: "Id ou apelido do usuário no Salesforce (liga as vendas à matrícula)"),
                    codigo_representante = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Código do representante no TOTVS (liga as OS à matrícula)"),
                    email = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false, comment: "E-mail corporativo (login)"),
                    ativo = table.Column<bool>(type: "boolean", nullable: false, comment: "Ativo na folha"),
                    data_desligamento = table.Column<DateOnly>(type: "date", nullable: true, comment: "Data de desligamento, se houver"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("profissionais_pkey", x => x.matricula);
                });

            migrationBuilder.CreateTable(
                name: "recipientes",
                schema: "entrada",
                columns: table => new
                {
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do recipiente"),
                    capacidade_kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Capacidade em kg"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("recipientes_pkey", x => x.codigo);
                });

            migrationBuilder.CreateTable(
                name: "regionais",
                schema: "entrada",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código da regional"),
                    nome = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false, comment: "Nome da regional"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("regionais_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "representantes",
                schema: "entrada",
                columns: table => new
                {
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do representante"),
                    nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false, comment: "Nome"),
                    ativo = table.Column<bool>(type: "boolean", nullable: false, comment: "Ativo no TOTVS"),
                    departamento = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "'Comercial' ou 'Pós-Vendas'"),
                    codigo_supervisor = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Representante do supervisor"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("representantes_pkey", x => x.codigo);
                });

            migrationBuilder.CreateTable(
                name: "revenda_equipe",
                schema: "entrada",
                columns: table => new
                {
                    cod_estabel = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Estabelecimento (base) da Revenda"),
                    cod_rep = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do representante no TOTVS (o mesmo do Representante 2 do ESFT0015 para consultores)"),
                    funcao = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false, comment: "supervisor, interno (vendedor interno) ou consultor (consultor de expansão)"),
                    nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false, comment: "Nome completo"),
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Matrícula na folha (vai para o Quadro RH)"),
                    ativo = table.Column<bool>(type: "boolean", nullable: true, comment: "Ativo na equipe (vazio = ativo)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("revenda_equipe_pkey", x => new { x.cod_estabel, x.cod_rep });
                });

            migrationBuilder.CreateTable(
                name: "revenda_lancamentos",
                schema: "entrada",
                columns: table => new
                {
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    cod_rep = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Quem recebe (código do representante)"),
                    tipo = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false, comment: "vasilhame (valor), padronizacao_direto, padronizacao_terceiro, expansao (com classe), nn ou gasbom (quantidade de lojas)"),
                    seq = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Número da linha (1, 2, 3...)"),
                    quantidade = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Quantidade de lojas (padronização, expansão, N.N, Gasbom)"),
                    valor = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Valor em R$ (vasilhame vendido, já pela faixa de preço)"),
                    classe = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: true, comment: "Expansão: classe do cliente (I, II ou III+)"),
                    cliente = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true, comment: "Cliente ou loja (conferência)"),
                    observacao = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true, comment: "Observação"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("revenda_lancamentos_pkey", x => new { x.competencia, x.cod_rep, x.tipo, x.seq });
                });

            migrationBuilder.CreateTable(
                name: "revenda_metas",
                schema: "entrada",
                columns: table => new
                {
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    cod_estabel = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Estabelecimento (base)"),
                    meta_p13 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Meta de volume de P13 da base (un)"),
                    meta_p20 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Meta de volume de P20 da base (un)"),
                    meta_p45 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Meta de volume de P45 da base (un)"),
                    meta_ind_kg = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Meta Industrial da base em kg (vazio = P20 × 20 + P45 × 45)"),
                    lb_orcado_p13 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Lucro bruto orçado de P13 (R$)"),
                    lb_orcado_ind = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Lucro bruto orçado do Industrial (R$)"),
                    margem_real_p13 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Margem realizada de P13 (R$/kg), da Controladoria até o dia 10"),
                    margem_real_ind = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Margem realizada do Industrial (R$/kg), da Controladoria até o dia 10"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("revenda_metas_pkey", x => new { x.competencia, x.cod_estabel });
                });

            migrationBuilder.CreateTable(
                name: "revenda_metas_consultor",
                schema: "entrada",
                columns: table => new
                {
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM"),
                    cod_rep = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do representante (consultor)"),
                    meta_p13 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Meta de P13 (un)"),
                    meta_p20 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Meta de P20 (un)"),
                    meta_p45 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Meta de P45 (un)"),
                    meta_p90 = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: true, comment: "Meta de P90 (un)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("revenda_metas_consultor_pkey", x => new { x.competencia, x.cod_rep });
                });

            migrationBuilder.CreateTable(
                name: "transferencias_equipe",
                schema: "entrada",
                columns: table => new
                {
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Matrícula do consultor"),
                    vigencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês a partir do qual vale (AAAA-MM)"),
                    equipe_origem = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Equipe de origem"),
                    equipe_destino = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Equipe de destino"),
                    observacao = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true, comment: "Observação para os rankings"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("transferencias_equipe_pkey", x => new { x.matricula, x.vigencia });
                });

            migrationBuilder.CreateTable(
                name: "usuarios",
                schema: "plataforma",
                columns: table => new
                {
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    login = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    senha_hash = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("usuarios_pkey", x => x.matricula);
                });

            migrationBuilder.CreateTable(
                name: "vendas_revenda",
                schema: "entrada",
                columns: table => new
                {
                    competencia = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false, comment: "Mês AAAA-MM (data de emissão da nota)"),
                    cod_estabel = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Estabelecimento (base)"),
                    cod_cliente = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Código do cliente TOTVS"),
                    cod_rep = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, comment: "Representante 1 (vendedor da nota)"),
                    cod_canal = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false, comment: "Canal de venda: 902 vinculado PAD, 903 independente, 908 venda de vasilhames"),
                    item = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, comment: "Código do item (comparado em maiúsculas)"),
                    cod_rep2 = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, comment: "Representante 2 (carteira do consultor de expansão); origem ainda a confirmar"),
                    quantidade = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Quantidade faturada (primeira posição de qt-faturada), sem notas canceladas"),
                    valor = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, comment: "Valor total dos itens (R$)"),
                    carregado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("vendas_revenda_pkey", x => new { x.competencia, x.cod_estabel, x.cod_cliente, x.cod_rep, x.cod_canal, x.item });
                });

            migrationBuilder.CreateIndex(
                name: "eventos_sala_id",
                schema: "plataforma",
                table: "eventos",
                columns: new[] { "sala", "id" });

            migrationBuilder.CreateIndex(
                name: "eventos_uid_key",
                schema: "plataforma",
                table: "eventos",
                column: "uid",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "usuarios_login_key",
                schema: "plataforma",
                table: "usuarios",
                column: "login",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "acordos",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "bases",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "captacoes",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "cargas",
                schema: "plataforma");

            migrationBuilder.DropTable(
                name: "contas",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "dsr_localidade",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "equipes",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "eventos",
                schema: "plataforma");

            migrationBuilder.DropTable(
                name: "faturamento",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "licitacao_contratos",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "licitacao_equipe",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "licitacao_mes",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "metas_pv",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "ocorrencias",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "ocorrencias_equipe",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "oportunidades_pecas",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "ordens_servico",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "pagamentos_historicos",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "posicoes_equipe",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "profissionais",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "recipientes",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "regionais",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "representantes",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "revenda_equipe",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "revenda_lancamentos",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "revenda_metas",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "revenda_metas_consultor",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "transferencias_equipe",
                schema: "entrada");

            migrationBuilder.DropTable(
                name: "usuarios",
                schema: "plataforma");

            migrationBuilder.DropTable(
                name: "vendas_revenda",
                schema: "entrada");
        }
    }
}
