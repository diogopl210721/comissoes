using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class ComissoesDb : DbContext
{
    public ComissoesDb(DbContextOptions<ComissoesDb> options)
        : base(options)
    {
    }

    public virtual DbSet<Acordos> Acordos { get; set; }

    public virtual DbSet<Bases> Bases { get; set; }

    public virtual DbSet<Captacoes> Captacoes { get; set; }

    public virtual DbSet<Cargas> Cargas { get; set; }

    public virtual DbSet<Contas> Contas { get; set; }

    public virtual DbSet<DsrLocalidade> DsrLocalidade { get; set; }

    public virtual DbSet<Equipes> Equipes { get; set; }

    public virtual DbSet<Eventos> Eventos { get; set; }

    public virtual DbSet<Faturamento> Faturamento { get; set; }

    public virtual DbSet<LicitacaoContratos> LicitacaoContratos { get; set; }

    public virtual DbSet<LicitacaoEquipe> LicitacaoEquipe { get; set; }

    public virtual DbSet<LicitacaoMes> LicitacaoMes { get; set; }

    public virtual DbSet<MetasPv> MetasPv { get; set; }

    public virtual DbSet<Ocorrencias> Ocorrencias { get; set; }

    public virtual DbSet<OcorrenciasEquipe> OcorrenciasEquipe { get; set; }

    public virtual DbSet<OportunidadesPecas> OportunidadesPecas { get; set; }

    public virtual DbSet<OrdensServico> OrdensServico { get; set; }

    public virtual DbSet<PagamentosHistoricos> PagamentosHistoricos { get; set; }

    public virtual DbSet<PosicoesEquipe> PosicoesEquipe { get; set; }

    public virtual DbSet<Profissionais> Profissionais { get; set; }

    public virtual DbSet<Recipientes> Recipientes { get; set; }

    public virtual DbSet<Regionais> Regionais { get; set; }

    public virtual DbSet<Representantes> Representantes { get; set; }

    public virtual DbSet<RevendaEquipe> RevendaEquipe { get; set; }

    public virtual DbSet<RevendaLancamentos> RevendaLancamentos { get; set; }

    public virtual DbSet<RevendaMetas> RevendaMetas { get; set; }

    public virtual DbSet<RevendaMetasConsultor> RevendaMetasConsultor { get; set; }

    public virtual DbSet<TransferenciasEquipe> TransferenciasEquipe { get; set; }

    public virtual DbSet<Usuarios> Usuarios { get; set; }

    public virtual DbSet<VendasRevenda> VendasRevenda { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Acordos>(entity =>
        {
            entity.HasKey(e => e.Numero).HasName("acordos_pkey");

            entity.ToTable("acordos", "entrada");

            entity.Property(e => e.Numero)
                .HasMaxLength(20)
                .HasComment("Número do acordo (vira o Nº da proposta)")
                .HasColumnName("numero");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.CodigoCliente)
                .HasMaxLength(20)
                .HasComment("Código do cliente TOTVS")
                .HasColumnName("codigo_cliente");
            entity.Property(e => e.CodigoRepresentante)
                .HasMaxLength(20)
                .HasComment("Representante")
                .HasColumnName("codigo_representante");
            entity.Property(e => e.DataConclusao)
                .HasComment("Data de conclusão")
                .HasColumnName("data_conclusao");
            entity.Property(e => e.DescontoPct)
                .HasPrecision(14, 4)
                .HasComment("Desconto em fração (vazio = considera 0%)")
                .HasColumnName("desconto_pct");
            entity.Property(e => e.OsNumero)
                .HasMaxLength(20)
                .HasComment("OS relacionada (evita pagar duas vezes com o Salesforce)")
                .HasColumnName("os_numero");
            entity.Property(e => e.Parcelas)
                .HasComment("Parcelas (vazio = considera 1)")
                .HasColumnName("parcelas");
            entity.Property(e => e.Situacao)
                .HasMaxLength(20)
                .HasComment("'Aberta', 'Atendida' ou 'Cancelada' (só 'Atendida' gera comissão)")
                .HasColumnName("situacao");
            entity.Property(e => e.ValorServico)
                .HasPrecision(14, 4)
                .HasComment("Valor do serviço (R$)")
                .HasColumnName("valor_servico");
        });

        modelBuilder.Entity<Bases>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("bases_pkey");

            entity.ToTable("bases", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(20)
                .HasComment("Código da filial")
                .HasColumnName("id");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Nome)
                .HasMaxLength(80)
                .HasComment("Nome da base")
                .HasColumnName("nome");
            entity.Property(e => e.RegionalId)
                .HasMaxLength(20)
                .HasComment("Regional da base (regionais.id)")
                .HasColumnName("regional_id");
            entity.Property(e => e.Uf)
                .HasMaxLength(2)
                .HasComment("Estado")
                .HasColumnName("uf");
        });

        modelBuilder.Entity<Captacoes>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("captacoes_pkey");

            entity.ToTable("captacoes", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(40)
                .HasComment("Id da captação no Salesforce")
                .HasColumnName("id");
            entity.Property(e => e.Assinado)
                .HasComment("Contrato assinado (sem assinatura paga 50% e a diferença depois)")
                .HasColumnName("assinado");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.ConsumoKgMes)
                .HasPrecision(14, 4)
                .HasComment("Consumo previsto em kg/mês (calcula o giro)")
                .HasColumnName("consumo_kg_mes");
            entity.Property(e => e.ContaId)
                .HasMaxLength(40)
                .HasComment("Conta (contas.id)")
                .HasColumnName("conta_id");
            entity.Property(e => e.ContratoMeses)
                .HasComment("Prazo do contrato em meses")
                .HasColumnName("contrato_meses");
            entity.Property(e => e.CriadoEm)
                .HasComment("Data de criação da captação")
                .HasColumnName("criado_em");
            entity.Property(e => e.DataAssinatura)
                .HasComment("Data da assinatura")
                .HasColumnName("data_assinatura");
            entity.Property(e => e.NfData)
                .HasComment("Data de emissão da NF")
                .HasColumnName("nf_data");
            entity.Property(e => e.NfNumero)
                .HasMaxLength(20)
                .HasComment("Número da nota fiscal (sem NF a comissão fica bloqueada)")
                .HasColumnName("nf_numero");
            entity.Property(e => e.NovaCaptacao)
                .HasComment("1 = cliente novo; 0 = captação em outra linha")
                .HasColumnName("nova_captacao");
            entity.Property(e => e.Quantidade)
                .HasComment("Quantidade de recipientes")
                .HasColumnName("quantidade");
            entity.Property(e => e.Recipiente)
                .HasMaxLength(20)
                .HasComment("Equipamento: P13, P20, P45, P190 ou tanque (recipientes.codigo)")
                .HasColumnName("recipiente");
            entity.Property(e => e.VendedorSalesforce)
                .HasMaxLength(40)
                .HasComment("Usuário vendedor (profissionais.usuario_salesforce)")
                .HasColumnName("vendedor_salesforce");
        });

        modelBuilder.Entity<Cargas>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("cargas_pkey");

            entity.ToTable("cargas", "plataforma");

            entity.Property(e => e.Id)
                .UseIdentityAlwaysColumn()
                .HasColumnName("id");
            entity.Property(e => e.Dados).HasColumnName("dados");
            entity.Property(e => e.Hash)
                .HasMaxLength(64)
                .HasColumnName("hash");
            entity.Property(e => e.LidaEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("lida_em");
            entity.Property(e => e.Linhas).HasColumnName("linhas");
        });

        modelBuilder.Entity<Contas>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("contas_pkey");

            entity.ToTable("contas", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(40)
                .HasComment("Id da conta no Salesforce")
                .HasColumnName("id");
            entity.Property(e => e.BaseId)
                .HasMaxLength(20)
                .HasComment("Base que atende o cliente (bases.id)")
                .HasColumnName("base_id");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Cep)
                .HasMaxLength(9)
                .HasComment("CEP")
                .HasColumnName("cep");
            entity.Property(e => e.Cidade)
                .HasMaxLength(80)
                .HasComment("Cidade")
                .HasColumnName("cidade");
            entity.Property(e => e.CodigoClienteTotvs)
                .HasMaxLength(20)
                .HasComment("Código do cliente no TOTVS (sem ele não há cruzamento com a OS)")
                .HasColumnName("codigo_cliente_totvs");
            entity.Property(e => e.Documento)
                .HasMaxLength(20)
                .HasComment("CNPJ ou CPF (só números)")
                .HasColumnName("documento");
            entity.Property(e => e.Endereco)
                .HasMaxLength(200)
                .HasComment("Logradouro e número (usado na trava de duplicidade)")
                .HasColumnName("endereco");
            entity.Property(e => e.Nome)
                .HasMaxLength(160)
                .HasComment("Razão social / nome")
                .HasColumnName("nome");
            entity.Property(e => e.Segmento)
                .HasMaxLength(20)
                .HasComment("'Empresa', 'Condomínio' ou 'Pessoa Física' (define o adicional)")
                .HasColumnName("segmento");
            entity.Property(e => e.TipoRegistro)
                .HasMaxLength(20)
                .HasComment("Tipo de registro: 'Coletivo' ou 'Conta Sim'")
                .HasColumnName("tipo_registro");
        });

        modelBuilder.Entity<DsrLocalidade>(entity =>
        {
            entity.HasKey(e => new { e.Localidade, e.Competencia }).HasName("dsr_localidade_pkey");

            entity.ToTable("dsr_localidade", "entrada");

            entity.Property(e => e.Localidade)
                .HasMaxLength(60)
                .HasComment("Localidade (igual a profissionais.localidade)")
                .HasColumnName("localidade");
            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês da comissão AAAA-MM (o % vem do calendário do mês seguinte)")
                .HasColumnName("competencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.PctDsr)
                .HasPrecision(14, 4)
                .HasComment("Percentual de DSR em fração (0,3043 = 30,43%)")
                .HasColumnName("pct_dsr");
        });

        modelBuilder.Entity<Equipes>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("equipes_pkey");

            entity.ToTable("equipes", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(20)
                .HasComment("Código da equipe")
                .HasColumnName("id");
            entity.Property(e => e.BaseId)
                .HasMaxLength(20)
                .HasComment("Base da equipe (bases.id)")
                .HasColumnName("base_id");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Modulo)
                .HasMaxLength(3)
                .HasComment("Módulo: 'COM' (Comercial) ou 'PV' (Pós-Vendas)")
                .HasColumnName("modulo");
            entity.Property(e => e.Nome)
                .HasMaxLength(80)
                .HasComment("Nome da equipe")
                .HasColumnName("nome");
            entity.Property(e => e.Posicoes)
                .HasComment("Número de posições (vagas) da equipe: define a meta da equipe")
                .HasColumnName("posicoes");
            entity.Property(e => e.RegionalId)
                .HasMaxLength(20)
                .HasComment("Regional (regionais.id)")
                .HasColumnName("regional_id");
            entity.Property(e => e.SupervisorMatricula)
                .HasMaxLength(20)
                .HasComment("Matrícula do supervisor")
                .HasColumnName("supervisor_matricula");
        });

        modelBuilder.Entity<Eventos>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("eventos_pkey");

            entity.ToTable("eventos", "plataforma");

            entity.HasIndex(e => new { e.Sala, e.Id }, "eventos_sala_id");

            entity.HasIndex(e => e.Uid, "eventos_uid_key").IsUnique();

            entity.Property(e => e.Id)
                .UseIdentityAlwaysColumn()
                .HasColumnName("id");
            entity.Property(e => e.Autor)
                .HasMaxLength(20)
                .HasColumnName("autor");
            entity.Property(e => e.CriadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("criado_em");
            entity.Property(e => e.Dados)
                .HasDefaultValueSql("'{}'::jsonb")
                .HasColumnType("jsonb")
                .HasColumnName("dados");
            entity.Property(e => e.Sala)
                .HasMaxLength(30)
                .HasDefaultValueSql("'producao'::character varying")
                .HasColumnName("sala");
            entity.Property(e => e.Tipo)
                .HasMaxLength(40)
                .HasColumnName("tipo");
            entity.Property(e => e.Uid)
                .HasMaxLength(60)
                .HasColumnName("uid");
        });

        modelBuilder.Entity<Faturamento>(entity =>
        {
            entity.HasKey(e => new { e.CodigoRepresentante, e.Competencia }).HasName("faturamento_pkey");

            entity.ToTable("faturamento", "entrada");

            entity.Property(e => e.CodigoRepresentante)
                .HasMaxLength(20)
                .HasComment("Representante")
                .HasColumnName("codigo_representante");
            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Custo)
                .HasPrecision(14, 4)
                .HasComment("Custo (R$)")
                .HasColumnName("custo");
            entity.Property(e => e.Kg)
                .HasPrecision(14, 4)
                .HasComment("Kg faturados")
                .HasColumnName("kg");
            entity.Property(e => e.Valor)
                .HasPrecision(14, 4)
                .HasComment("Valor faturado (R$)")
                .HasColumnName("valor");
        });

        modelBuilder.Entity<LicitacaoContratos>(entity =>
        {
            entity.HasKey(e => new { e.Competencia, e.Bloco, e.Seq }).HasName("licitacao_contratos_pkey");

            entity.ToTable("licitacao_contratos", "entrada");

            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.Bloco)
                .HasMaxLength(12)
                .HasComment("novo, renovacao, dispensa, reajuste ou pecas")
                .HasColumnName("bloco");
            entity.Property(e => e.Seq)
                .HasPrecision(14, 4)
                .HasComment("Número da linha dentro do bloco")
                .HasColumnName("seq");
            entity.Property(e => e.B1000)
                .HasPrecision(14, 4)
                .HasComment("Tanques de 1000 kg")
                .HasColumnName("b1000");
            entity.Property(e => e.B190)
                .HasPrecision(14, 4)
                .HasComment("Tanques de 190 kg")
                .HasColumnName("b190");
            entity.Property(e => e.B2000)
                .HasPrecision(14, 4)
                .HasComment("Tanques de 2000 kg")
                .HasColumnName("b2000");
            entity.Property(e => e.B4000)
                .HasPrecision(14, 4)
                .HasComment("Tanques de 4000 kg")
                .HasColumnName("b4000");
            entity.Property(e => e.B500)
                .HasPrecision(14, 4)
                .HasComment("Tanques de 500 kg")
                .HasColumnName("b500");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Cliente)
                .HasMaxLength(120)
                .HasComment("Nome do cliente")
                .HasColumnName("cliente");
            entity.Property(e => e.CodCliente)
                .HasMaxLength(20)
                .HasComment("Código do cliente TOTVS")
                .HasColumnName("cod_cliente");
            entity.Property(e => e.ConsumoRestanteKg)
                .HasPrecision(14, 4)
                .HasComment("Reajuste: consumo restante no contrato (kg)")
                .HasColumnName("consumo_restante_kg");
            entity.Property(e => e.Descricao)
                .HasMaxLength(300)
                .HasComment("Peças e serviços: descrição")
                .HasColumnName("descricao");
            entity.Property(e => e.Nf)
                .HasMaxLength(30)
                .HasComment("Peças e serviços: nota fiscal")
                .HasColumnName("nf");
            entity.Property(e => e.P13)
                .HasPrecision(14, 4)
                .HasComment("Cilindros P13")
                .HasColumnName("p13");
            entity.Property(e => e.P20)
                .HasPrecision(14, 4)
                .HasComment("Cilindros P20")
                .HasColumnName("p20");
            entity.Property(e => e.P45)
                .HasPrecision(14, 4)
                .HasComment("Cilindros P45")
                .HasColumnName("p45");
            entity.Property(e => e.P90)
                .HasPrecision(14, 4)
                .HasComment("Cilindros P90")
                .HasColumnName("p90");
            entity.Property(e => e.Preco)
                .HasPrecision(14, 4)
                .HasComment("Preço (R$/kg)")
                .HasColumnName("preco");
            entity.Property(e => e.PrecoAnterior)
                .HasPrecision(14, 4)
                .HasComment("Reajuste: preço anterior (R$/kg)")
                .HasColumnName("preco_anterior");
            entity.Property(e => e.PrecoMajorado)
                .HasPrecision(14, 4)
                .HasComment("Reajuste: preço majorado (R$/kg)")
                .HasColumnName("preco_majorado");
            entity.Property(e => e.Tipo)
                .HasMaxLength(10)
                .HasComment("granel ou cilindros (novo, renovacao, dispensa)")
                .HasColumnName("tipo");
            entity.Property(e => e.Valor)
                .HasPrecision(14, 4)
                .HasComment("Peças e serviços: valor (R$)")
                .HasColumnName("valor");
            entity.Property(e => e.VigenciaMeses)
                .HasPrecision(14, 4)
                .HasComment("Vigência do contrato (meses); obrigatória para cilindros de novo e renovação")
                .HasColumnName("vigencia_meses");
        });

        modelBuilder.Entity<LicitacaoEquipe>(entity =>
        {
            entity.HasKey(e => e.Matricula).HasName("licitacao_equipe_pkey");

            entity.ToTable("licitacao_equipe", "entrada");

            entity.Property(e => e.Matricula)
                .HasMaxLength(20)
                .HasComment("Matrícula na folha")
                .HasColumnName("matricula");
            entity.Property(e => e.Ativo)
                .HasComment("Ativo (vazio = ativo)")
                .HasColumnName("ativo");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Localidade)
                .HasMaxLength(60)
                .HasComment("Localidade para o DSR (como em dsr_localidade)")
                .HasColumnName("localidade");
            entity.Property(e => e.Nome)
                .HasMaxLength(120)
                .HasComment("Nome completo")
                .HasColumnName("nome");
            entity.Property(e => e.Papel)
                .HasMaxLength(12)
                .HasComment("analista, assistente ou supervisora")
                .HasColumnName("papel");
        });

        modelBuilder.Entity<LicitacaoMes>(entity =>
        {
            entity.HasKey(e => e.Competencia).HasName("licitacao_mes_pkey");

            entity.ToTable("licitacao_mes", "entrada");

            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.ObjetivoKg)
                .HasPrecision(14, 4)
                .HasComment("Objetivo de volume do mês (kg), informativo")
                .HasColumnName("objetivo_kg");
            entity.Property(e => e.Tabela)
                .HasPrecision(14, 4)
                .HasComment("Preço de Tabela (R$/kg); define a faixa de 55%")
                .HasColumnName("tabela");
        });

        modelBuilder.Entity<MetasPv>(entity =>
        {
            entity.HasKey(e => new { e.Matricula, e.Competencia }).HasName("metas_pv_pkey");

            entity.ToTable("metas_pv", "entrada");

            entity.Property(e => e.Matricula)
                .HasMaxLength(20)
                .HasComment("Matrícula")
                .HasColumnName("matricula");
            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.MetaLucroBruto)
                .HasPrecision(14, 4)
                .HasComment("Meta de lucro bruto (R$)")
                .HasColumnName("meta_lucro_bruto");
        });

        modelBuilder.Entity<Ocorrencias>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("ocorrencias_pkey");

            entity.ToTable("ocorrencias", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(40)
                .HasComment("Id do Case")
                .HasColumnName("id");
            entity.Property(e => e.Abertura)
                .HasComment("Data de abertura")
                .HasColumnName("abertura");
            entity.Property(e => e.BaseKg)
                .HasPrecision(14, 4)
                .HasComment("Kg base (Pós-Vendas)")
                .HasColumnName("base_kg");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.ClienteOriginal)
                .HasMaxLength(160)
                .HasComment("Campo \"Cliente original\" da ocorrência (localiza o equipamento do transferido)")
                .HasColumnName("cliente_original");
            entity.Property(e => e.Conclusao)
                .HasComment("Data de conclusão")
                .HasColumnName("conclusao");
            entity.Property(e => e.ConsumoKgMes)
                .HasPrecision(14, 4)
                .HasComment("Consumo mensal do cliente (reativação: 20% a partir de 5.000 kg/mês)")
                .HasColumnName("consumo_kg_mes");
            entity.Property(e => e.ContaId)
                .HasMaxLength(40)
                .HasComment("Conta (contas.id)")
                .HasColumnName("conta_id");
            entity.Property(e => e.NoPrazo)
                .HasComment("Concluída dentro do prazo (SLA)")
                .HasColumnName("no_prazo");
            entity.Property(e => e.Numero)
                .HasMaxLength(20)
                .HasComment("Número da ocorrência")
                .HasColumnName("numero");
            entity.Property(e => e.PrecoKg)
                .HasPrecision(14, 4)
                .HasComment("Preço por kg (Pós-Vendas)")
                .HasColumnName("preco_kg");
            entity.Property(e => e.ProprietarioSalesforce)
                .HasMaxLength(40)
                .HasComment("Usuário proprietário")
                .HasColumnName("proprietario_salesforce");
            entity.Property(e => e.Quantidade)
                .HasComment("Quantidade (transferências)")
                .HasColumnName("quantidade");
            entity.Property(e => e.Recipiente)
                .HasMaxLength(20)
                .HasComment("Equipamento (transferências)")
                .HasColumnName("recipiente");
            entity.Property(e => e.Tipo)
                .HasMaxLength(20)
                .HasComment("transferencia (Fase 1); reativacao, consumo_extra, indicacao, fid_contasim, fid_pitstop, fid_granel, comodato, atendimento (Fase 2)")
                .HasColumnName("tipo");
            entity.Property(e => e.Valor)
                .HasPrecision(14, 4)
                .HasComment("Valor (Pós-Vendas)")
                .HasColumnName("valor");
        });

        modelBuilder.Entity<OcorrenciasEquipe>(entity =>
        {
            entity.HasKey(e => new { e.EquipeId, e.Competencia }).HasName("ocorrencias_equipe_pkey");

            entity.ToTable("ocorrencias_equipe", "entrada");

            entity.Property(e => e.EquipeId)
                .HasMaxLength(20)
                .HasComment("Equipe (equipes.id)")
                .HasColumnName("equipe_id");
            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.PctNoPrazo)
                .HasPrecision(14, 4)
                .HasComment("Percentual no prazo, em fração (0,95 = 95%)")
                .HasColumnName("pct_no_prazo");
        });

        modelBuilder.Entity<OportunidadesPecas>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("oportunidades_pecas_pkey");

            entity.ToTable("oportunidades_pecas", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(40)
                .HasComment("Id da oportunidade")
                .HasColumnName("id");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.ContaId)
                .HasMaxLength(40)
                .HasComment("Conta (contas.id)")
                .HasColumnName("conta_id");
            entity.Property(e => e.DataFechamento)
                .HasComment("Data de fechamento (ganha)")
                .HasColumnName("data_fechamento");
            entity.Property(e => e.DescontoPct)
                .HasPrecision(14, 4)
                .HasComment("Desconto concedido, em fração (0,15 = 15%)")
                .HasColumnName("desconto_pct");
            entity.Property(e => e.Descricao)
                .HasMaxLength(200)
                .HasComment("Descrição")
                .HasColumnName("descricao");
            entity.Property(e => e.OsNumero)
                .HasMaxLength(20)
                .HasComment("OS relacionada (ordens_servico.numero)")
                .HasColumnName("os_numero");
            entity.Property(e => e.Parcelas)
                .HasComment("Número de parcelas")
                .HasColumnName("parcelas");
            entity.Property(e => e.Proposta)
                .HasMaxLength(40)
                .HasComment("Número da proposta")
                .HasColumnName("proposta");
            entity.Property(e => e.Valor)
                .HasPrecision(14, 4)
                .HasComment("Valor da venda (R$)")
                .HasColumnName("valor");
            entity.Property(e => e.VendedorSalesforce)
                .HasMaxLength(40)
                .HasComment("Usuário vendedor")
                .HasColumnName("vendedor_salesforce");
        });

        modelBuilder.Entity<OrdensServico>(entity =>
        {
            entity.HasKey(e => e.Numero).HasName("ordens_servico_pkey");

            entity.ToTable("ordens_servico", "entrada");

            entity.Property(e => e.Numero)
                .HasMaxLength(20)
                .HasComment("Número da OS")
                .HasColumnName("numero");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Cep)
                .HasMaxLength(9)
                .HasComment("CEP da entrega")
                .HasColumnName("cep");
            entity.Property(e => e.CodigoCliente)
                .HasMaxLength(20)
                .HasComment("Código do cliente TOTVS (contas.codigo_cliente_totvs)")
                .HasColumnName("codigo_cliente");
            entity.Property(e => e.CodigoRepresentante)
                .HasMaxLength(20)
                .HasComment("Representante da OS (profissionais.codigo_representante)")
                .HasColumnName("codigo_representante");
            entity.Property(e => e.DataConclusao)
                .HasComment("Data de conclusão (a comissão é paga no mês da conclusão)")
                .HasColumnName("data_conclusao");
            entity.Property(e => e.EnderecoEntrega)
                .HasMaxLength(200)
                .HasComment("Endereço de entrega da OS (captação única por endereço)")
                .HasColumnName("endereco_entrega");
            entity.Property(e => e.Item)
                .HasMaxLength(80)
                .HasComment("Item da OS. Instalação de captação começa com 'Tanque' (ou mapear motivos)")
                .HasColumnName("item");
            entity.Property(e => e.Motivo)
                .HasComment("Código do motivo da OS")
                .HasColumnName("motivo");
            entity.Property(e => e.QtRetorno)
                .HasComment("Quantidade de retorno")
                .HasColumnName("qt_retorno");
            entity.Property(e => e.Quantidade)
                .HasComment("Quantidade")
                .HasColumnName("quantidade");
            entity.Property(e => e.Recipiente)
                .HasMaxLength(20)
                .HasComment("Equipamento instalado (recipientes.codigo)")
                .HasColumnName("recipiente");
            entity.Property(e => e.Situacao)
                .HasMaxLength(20)
                .HasComment("'Aberta', 'Atendida' ou 'Executada'")
                .HasColumnName("situacao");
        });

        modelBuilder.Entity<PagamentosHistoricos>(entity =>
        {
            entity.HasKey(e => new { e.Tipo, e.ChaveOrigem, e.Parcela }).HasName("pagamentos_historicos_pkey");

            entity.ToTable("pagamentos_historicos", "entrada");

            entity.Property(e => e.Tipo)
                .HasMaxLength(20)
                .HasComment("'captacao', 'transferido', 'pecas' ou 'acordo'")
                .HasColumnName("tipo");
            entity.Property(e => e.ChaveOrigem)
                .HasMaxLength(200)
                .HasComment("Identificador do item pago (nº ocorrência, proposta, acordo ou cód. cliente + recipiente)")
                .HasColumnName("chave_origem");
            entity.Property(e => e.Parcela)
                .HasMaxLength(5)
                .HasComment("'1/1', '1/2' ou '2/2'")
                .HasColumnName("parcela");
            entity.Property(e => e.Acordo)
                .HasMaxLength(20)
                .HasComment("Nº do acordo ESOS0306")
                .HasColumnName("acordo");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Cep)
                .HasMaxLength(9)
                .HasComment("CEP (captação)")
                .HasColumnName("cep");
            entity.Property(e => e.CodigoCliente)
                .HasMaxLength(20)
                .HasComment("Cliente TOTVS (captação)")
                .HasColumnName("codigo_cliente");
            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês em que foi pago")
                .HasColumnName("competencia");
            entity.Property(e => e.Endereco)
                .HasMaxLength(200)
                .HasComment("Endereço de entrega (captação)")
                .HasColumnName("endereco");
            entity.Property(e => e.Ocorrencia)
                .HasMaxLength(20)
                .HasComment("Nº da ocorrência (transferido)")
                .HasColumnName("ocorrencia");
            entity.Property(e => e.OsNumero)
                .HasMaxLength(20)
                .HasComment("OS (peças)")
                .HasColumnName("os_numero");
            entity.Property(e => e.Proposta)
                .HasMaxLength(40)
                .HasComment("Nº da proposta (peças)")
                .HasColumnName("proposta");
            entity.Property(e => e.Recipiente)
                .HasMaxLength(20)
                .HasComment("Equipamento (captação)")
                .HasColumnName("recipiente");
        });

        modelBuilder.Entity<PosicoesEquipe>(entity =>
        {
            entity.HasKey(e => new { e.EquipeId, e.Competencia }).HasName("posicoes_equipe_pkey");

            entity.ToTable("posicoes_equipe", "entrada");

            entity.Property(e => e.EquipeId)
                .HasMaxLength(20)
                .HasComment("Equipe")
                .HasColumnName("equipe_id");
            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Posicoes)
                .HasComment("Número de posições (meta da equipe = posições × 3.000 kg)")
                .HasColumnName("posicoes");
        });

        modelBuilder.Entity<Profissionais>(entity =>
        {
            entity.HasKey(e => e.Matricula).HasName("profissionais_pkey");

            entity.ToTable("profissionais", "entrada");

            entity.Property(e => e.Matricula)
                .HasMaxLength(20)
                .HasComment("Matrícula na folha (identificador único na plataforma)")
                .HasColumnName("matricula");
            entity.Property(e => e.Ativo)
                .HasComment("Ativo na folha")
                .HasColumnName("ativo");
            entity.Property(e => e.BaseId)
                .HasMaxLength(20)
                .HasComment("Base (bases.id)")
                .HasColumnName("base_id");
            entity.Property(e => e.Cargo)
                .HasMaxLength(20)
                .HasComment("Perfil: consultor, supervisor, regional, gg (gerente geral), presidente, admin")
                .HasColumnName("cargo");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.CodigoRepresentante)
                .HasMaxLength(20)
                .HasComment("Código do representante no TOTVS (liga as OS à matrícula)")
                .HasColumnName("codigo_representante");
            entity.Property(e => e.DataDesligamento)
                .HasComment("Data de desligamento, se houver")
                .HasColumnName("data_desligamento");
            entity.Property(e => e.Email)
                .HasMaxLength(120)
                .HasComment("E-mail corporativo (login)")
                .HasColumnName("email");
            entity.Property(e => e.EquipeId)
                .HasMaxLength(20)
                .HasComment("Equipe (equipes.id)")
                .HasColumnName("equipe_id");
            entity.Property(e => e.Localidade)
                .HasMaxLength(60)
                .HasComment("Localidade no Quadro RH (define o % de DSR)")
                .HasColumnName("localidade");
            entity.Property(e => e.Modulo)
                .HasMaxLength(3)
                .HasComment("Área: 'COM' ou 'PV' (vazio para diretoria/admin)")
                .HasColumnName("modulo");
            entity.Property(e => e.Nome)
                .HasMaxLength(120)
                .HasComment("Nome completo")
                .HasColumnName("nome");
            entity.Property(e => e.RegionalId)
                .HasMaxLength(20)
                .HasComment("Regional (regionais.id)")
                .HasColumnName("regional_id");
            entity.Property(e => e.Titulo)
                .HasMaxLength(80)
                .HasComment("Cargo como aparece na tela")
                .HasColumnName("titulo");
            entity.Property(e => e.UsuarioSalesforce)
                .HasMaxLength(40)
                .HasComment("Id ou apelido do usuário no Salesforce (liga as vendas à matrícula)")
                .HasColumnName("usuario_salesforce");
        });

        modelBuilder.Entity<Recipientes>(entity =>
        {
            entity.HasKey(e => e.Codigo).HasName("recipientes_pkey");

            entity.ToTable("recipientes", "entrada");

            entity.Property(e => e.Codigo)
                .HasMaxLength(20)
                .HasComment("Código do recipiente")
                .HasColumnName("codigo");
            entity.Property(e => e.CapacidadeKg)
                .HasPrecision(14, 4)
                .HasComment("Capacidade em kg")
                .HasColumnName("capacidade_kg");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
        });

        modelBuilder.Entity<Regionais>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("regionais_pkey");

            entity.ToTable("regionais", "entrada");

            entity.Property(e => e.Id)
                .HasMaxLength(20)
                .HasComment("Código da regional")
                .HasColumnName("id");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Nome)
                .HasMaxLength(80)
                .HasComment("Nome da regional")
                .HasColumnName("nome");
        });

        modelBuilder.Entity<Representantes>(entity =>
        {
            entity.HasKey(e => e.Codigo).HasName("representantes_pkey");

            entity.ToTable("representantes", "entrada");

            entity.Property(e => e.Codigo)
                .HasMaxLength(20)
                .HasComment("Código do representante")
                .HasColumnName("codigo");
            entity.Property(e => e.Ativo)
                .HasComment("Ativo no TOTVS")
                .HasColumnName("ativo");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.CodigoSupervisor)
                .HasMaxLength(20)
                .HasComment("Representante do supervisor")
                .HasColumnName("codigo_supervisor");
            entity.Property(e => e.Departamento)
                .HasMaxLength(20)
                .HasComment("'Comercial' ou 'Pós-Vendas'")
                .HasColumnName("departamento");
            entity.Property(e => e.Nome)
                .HasMaxLength(120)
                .HasComment("Nome")
                .HasColumnName("nome");
        });

        modelBuilder.Entity<RevendaEquipe>(entity =>
        {
            entity.HasKey(e => new { e.CodEstabel, e.CodRep }).HasName("revenda_equipe_pkey");

            entity.ToTable("revenda_equipe", "entrada");

            entity.Property(e => e.CodEstabel)
                .HasMaxLength(20)
                .HasComment("Estabelecimento (base) da Revenda")
                .HasColumnName("cod_estabel");
            entity.Property(e => e.CodRep)
                .HasMaxLength(20)
                .HasComment("Código do representante no TOTVS (o mesmo do Representante 2 do ESFT0015 para consultores)")
                .HasColumnName("cod_rep");
            entity.Property(e => e.Ativo)
                .HasComment("Ativo na equipe (vazio = ativo)")
                .HasColumnName("ativo");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Funcao)
                .HasMaxLength(12)
                .HasComment("supervisor, interno (vendedor interno) ou consultor (consultor de expansão)")
                .HasColumnName("funcao");
            entity.Property(e => e.Matricula)
                .HasMaxLength(20)
                .HasComment("Matrícula na folha (vai para o Quadro RH)")
                .HasColumnName("matricula");
            entity.Property(e => e.Nome)
                .HasMaxLength(120)
                .HasComment("Nome completo")
                .HasColumnName("nome");
        });

        modelBuilder.Entity<RevendaLancamentos>(entity =>
        {
            entity.HasKey(e => new { e.Competencia, e.CodRep, e.Tipo, e.Seq }).HasName("revenda_lancamentos_pkey");

            entity.ToTable("revenda_lancamentos", "entrada");

            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CodRep)
                .HasMaxLength(20)
                .HasComment("Quem recebe (código do representante)")
                .HasColumnName("cod_rep");
            entity.Property(e => e.Tipo)
                .HasMaxLength(30)
                .HasComment("vasilhame (valor), padronizacao_direto, padronizacao_terceiro, expansao (com classe), nn ou gasbom (quantidade de lojas)")
                .HasColumnName("tipo");
            entity.Property(e => e.Seq)
                .HasPrecision(14, 4)
                .HasComment("Número da linha (1, 2, 3...)")
                .HasColumnName("seq");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.Classe)
                .HasMaxLength(5)
                .HasComment("Expansão: classe do cliente (I, II ou III+)")
                .HasColumnName("classe");
            entity.Property(e => e.Cliente)
                .HasMaxLength(120)
                .HasComment("Cliente ou loja (conferência)")
                .HasColumnName("cliente");
            entity.Property(e => e.Observacao)
                .HasMaxLength(300)
                .HasComment("Observação")
                .HasColumnName("observacao");
            entity.Property(e => e.Quantidade)
                .HasPrecision(14, 4)
                .HasComment("Quantidade de lojas (padronização, expansão, N.N, Gasbom)")
                .HasColumnName("quantidade");
            entity.Property(e => e.Valor)
                .HasPrecision(14, 4)
                .HasComment("Valor em R$ (vasilhame vendido, já pela faixa de preço)")
                .HasColumnName("valor");
        });

        modelBuilder.Entity<RevendaMetas>(entity =>
        {
            entity.HasKey(e => new { e.Competencia, e.CodEstabel }).HasName("revenda_metas_pkey");

            entity.ToTable("revenda_metas", "entrada");

            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CodEstabel)
                .HasMaxLength(20)
                .HasComment("Estabelecimento (base)")
                .HasColumnName("cod_estabel");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.LbOrcadoInd)
                .HasPrecision(14, 4)
                .HasComment("Lucro bruto orçado do Industrial (R$)")
                .HasColumnName("lb_orcado_ind");
            entity.Property(e => e.LbOrcadoP13)
                .HasPrecision(14, 4)
                .HasComment("Lucro bruto orçado de P13 (R$)")
                .HasColumnName("lb_orcado_p13");
            entity.Property(e => e.MargemRealInd)
                .HasPrecision(14, 4)
                .HasComment("Margem realizada do Industrial (R$/kg), da Controladoria até o dia 10")
                .HasColumnName("margem_real_ind");
            entity.Property(e => e.MargemRealP13)
                .HasPrecision(14, 4)
                .HasComment("Margem realizada de P13 (R$/kg), da Controladoria até o dia 10")
                .HasColumnName("margem_real_p13");
            entity.Property(e => e.MetaIndKg)
                .HasPrecision(14, 4)
                .HasComment("Meta Industrial da base em kg (vazio = P20 × 20 + P45 × 45)")
                .HasColumnName("meta_ind_kg");
            entity.Property(e => e.MetaP13)
                .HasPrecision(14, 4)
                .HasComment("Meta de volume de P13 da base (un)")
                .HasColumnName("meta_p13");
            entity.Property(e => e.MetaP20)
                .HasPrecision(14, 4)
                .HasComment("Meta de volume de P20 da base (un)")
                .HasColumnName("meta_p20");
            entity.Property(e => e.MetaP45)
                .HasPrecision(14, 4)
                .HasComment("Meta de volume de P45 da base (un)")
                .HasColumnName("meta_p45");
        });

        modelBuilder.Entity<RevendaMetasConsultor>(entity =>
        {
            entity.HasKey(e => new { e.Competencia, e.CodRep }).HasName("revenda_metas_consultor_pkey");

            entity.ToTable("revenda_metas_consultor", "entrada");

            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM")
                .HasColumnName("competencia");
            entity.Property(e => e.CodRep)
                .HasMaxLength(20)
                .HasComment("Código do representante (consultor)")
                .HasColumnName("cod_rep");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.MetaP13)
                .HasPrecision(14, 4)
                .HasComment("Meta de P13 (un)")
                .HasColumnName("meta_p13");
            entity.Property(e => e.MetaP20)
                .HasPrecision(14, 4)
                .HasComment("Meta de P20 (un)")
                .HasColumnName("meta_p20");
            entity.Property(e => e.MetaP45)
                .HasPrecision(14, 4)
                .HasComment("Meta de P45 (un)")
                .HasColumnName("meta_p45");
            entity.Property(e => e.MetaP90)
                .HasPrecision(14, 4)
                .HasComment("Meta de P90 (un)")
                .HasColumnName("meta_p90");
        });

        modelBuilder.Entity<TransferenciasEquipe>(entity =>
        {
            entity.HasKey(e => new { e.Matricula, e.Vigencia }).HasName("transferencias_equipe_pkey");

            entity.ToTable("transferencias_equipe", "entrada");

            entity.Property(e => e.Matricula)
                .HasMaxLength(20)
                .HasComment("Matrícula do consultor")
                .HasColumnName("matricula");
            entity.Property(e => e.Vigencia)
                .HasMaxLength(7)
                .HasComment("Mês a partir do qual vale (AAAA-MM)")
                .HasColumnName("vigencia");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.EquipeDestino)
                .HasMaxLength(20)
                .HasComment("Equipe de destino")
                .HasColumnName("equipe_destino");
            entity.Property(e => e.EquipeOrigem)
                .HasMaxLength(20)
                .HasComment("Equipe de origem")
                .HasColumnName("equipe_origem");
            entity.Property(e => e.Observacao)
                .HasMaxLength(200)
                .HasComment("Observação para os rankings")
                .HasColumnName("observacao");
        });

        modelBuilder.Entity<Usuarios>(entity =>
        {
            entity.HasKey(e => e.Matricula).HasName("usuarios_pkey");

            entity.ToTable("usuarios", "plataforma");

            entity.HasIndex(e => e.Login, "usuarios_login_key").IsUnique();

            entity.Property(e => e.Matricula)
                .HasMaxLength(20)
                .HasColumnName("matricula");
            entity.Property(e => e.AtualizadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("atualizado_em");
            entity.Property(e => e.Login)
                .HasMaxLength(120)
                .HasColumnName("login");
            entity.Property(e => e.SenhaHash)
                .HasMaxLength(200)
                .HasColumnName("senha_hash");
        });

        modelBuilder.Entity<VendasRevenda>(entity =>
        {
            entity.HasKey(e => new { e.Competencia, e.CodEstabel, e.CodCliente, e.CodRep, e.CodCanal, e.Item }).HasName("vendas_revenda_pkey");

            entity.ToTable("vendas_revenda", "entrada");

            entity.Property(e => e.Competencia)
                .HasMaxLength(7)
                .HasComment("Mês AAAA-MM (data de emissão da nota)")
                .HasColumnName("competencia");
            entity.Property(e => e.CodEstabel)
                .HasMaxLength(20)
                .HasComment("Estabelecimento (base)")
                .HasColumnName("cod_estabel");
            entity.Property(e => e.CodCliente)
                .HasMaxLength(20)
                .HasComment("Código do cliente TOTVS")
                .HasColumnName("cod_cliente");
            entity.Property(e => e.CodRep)
                .HasMaxLength(20)
                .HasComment("Representante 1 (vendedor da nota)")
                .HasColumnName("cod_rep");
            entity.Property(e => e.CodCanal)
                .HasMaxLength(10)
                .HasComment("Canal de venda: 902 vinculado PAD, 903 independente, 908 venda de vasilhames")
                .HasColumnName("cod_canal");
            entity.Property(e => e.Item)
                .HasMaxLength(40)
                .HasComment("Código do item (comparado em maiúsculas)")
                .HasColumnName("item");
            entity.Property(e => e.CarregadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnName("carregado_em");
            entity.Property(e => e.CodRep2)
                .HasMaxLength(20)
                .HasComment("Representante 2 (carteira do consultor de expansão); origem ainda a confirmar")
                .HasColumnName("cod_rep2");
            entity.Property(e => e.Quantidade)
                .HasPrecision(14, 4)
                .HasComment("Quantidade faturada (primeira posição de qt-faturada), sem notas canceladas")
                .HasColumnName("quantidade");
            entity.Property(e => e.Valor)
                .HasPrecision(14, 4)
                .HasComment("Valor total dos itens (R$)")
                .HasColumnName("valor");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
