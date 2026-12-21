// Tipos do cálculo de comissões. Os nomes seguem a estrutura dos sistemas de origem
// (Salesforce e TOTVS) para que a carga real só troque a origem dos dados.
namespace Zaka.Api.Features.Calculo;

public sealed class Regional { public string Id { get; set; } = ""; public string Nome { get; set; } = ""; }
public sealed class Base { public string Id { get; set; } = ""; public string Nome { get; set; } = ""; public string Uf { get; set; } = ""; public string RegionalId { get; set; } = ""; }

public sealed class Equipe
{
    public string Id { get; set; } = ""; public string Nome { get; set; } = ""; public string Modulo { get; set; } = "COM";
    public string? BaseId { get; set; } public string RegionalId { get; set; } = ""; public string SupervisorId { get; set; } = "";
    public double Posicoes { get; set; }
}

public sealed class Profissional
{
    public string Id { get; set; } = ""; public string Nome { get; set; } = ""; public string? Matricula { get; set; }
    public string Cargo { get; set; } = "consultor"; public string? Modulo { get; set; }
    public string? BaseId { get; set; } public string? RegionalId { get; set; } public string? EquipeId { get; set; }
    public string? CodSF { get; set; } public string? CodTotvs { get; set; } public bool Ativo { get; set; } = true;
    public string Email { get; set; } = ""; public bool? Desligado { get; set; } public string Titulo { get; set; } = "";
    public string? Localidade { get; set; }
    public Profissional Copia() => (Profissional)MemberwiseClone();
}

public sealed class SFConta
{
    public string Id { get; set; } = ""; public string? CodTotvs { get; set; } public string Nome { get; set; } = "";
    public string Documento { get; set; } = ""; public string Segmento { get; set; } = "Empresa"; public string? TipoRegistro { get; set; }
    public string Cidade { get; set; } = ""; public string BaseId { get; set; } = ""; public string Endereco { get; set; } = ""; public string Cep { get; set; } = "";
}

public sealed class SFCaptacao
{
    public string Id { get; set; } = ""; public string ContaId { get; set; } = ""; public string VendedorSF { get; set; } = "";
    public string Recipiente { get; set; } = ""; public double Qtd { get; set; } public double Consumo { get; set; }
    public double ContratoMeses { get; set; } public string? Nf { get; set; } public string? DataNf { get; set; }
    public bool Assinado { get; set; } public string? DataAssinatura { get; set; } public bool NovaCaptacao { get; set; }
    public string CriadoEm { get; set; } = ""; public bool Sync { get; set; }
    public SFCaptacao Copia() => (SFCaptacao)MemberwiseClone();
}

public sealed class SFOportunidade
{
    public string Id { get; set; } = ""; public string ContaId { get; set; } = ""; public string OwnerSF { get; set; } = "";
    public string Tipo { get; set; } = "pecas"; public string Descricao { get; set; } = ""; public double Valor { get; set; }
    public double Desconto { get; set; } public double Parcelas { get; set; } public string Proposta { get; set; } = "";
    public string Fechamento { get; set; } = ""; public string? OsRef { get; set; } public bool Sync { get; set; }
}

public sealed class SFOcorrencia
{
    public string Id { get; set; } = ""; public string Numero { get; set; } = ""; public string ContaId { get; set; } = "";
    public string OwnerSF { get; set; } = ""; public string Tipo { get; set; } = ""; public string Abertura { get; set; } = "";
    public string? Conclusao { get; set; } public bool NoPrazo { get; set; } public string? Recipiente { get; set; }
    public double? Qtd { get; set; } public double? BaseKg { get; set; } public double? PrecoKg { get; set; } public double? Valor { get; set; }
    public bool Sync { get; set; } public double? ConsumoKgMes { get; set; } public string? ClienteOriginal { get; set; }
    public double? TancagemAnterior { get; set; } public string? MotivoRetirada { get; set; }
    public bool? ContratoAssinado { get; set; } public bool? InstalacaoConcluida { get; set; } public double? DiasSemConsumo { get; set; }
}

public sealed class TotvsOS
{
    public string Nr { get; set; } = ""; public string CodCliente { get; set; } = ""; public int Motivo { get; set; }
    public string Situacao { get; set; } = ""; public string? DtConclusao { get; set; } public string Item { get; set; } = "";
    public string? Recipiente { get; set; } public double Qt { get; set; } public string CodRepres { get; set; } = ""; public bool Sync { get; set; }
}

public sealed class PagoHistorico
{
    public string Tipo { get; set; } = ""; public string Comp { get; set; } = ""; public string? Parcela { get; set; }
    public string? CodCliente { get; set; } public string? Endereco { get; set; } public string? Cep { get; set; } public string? Recipiente { get; set; }
    public string? Ocorrencia { get; set; } public string? Proposta { get; set; } public string? Os { get; set; } public string? Acordo { get; set; }
}

public sealed class TotvsAcordo
{
    public string Nr { get; set; } = ""; public string CodCliente { get; set; } = ""; public string Situacao { get; set; } = "";
    public string? DtConclusao { get; set; } public double Valor { get; set; } public string CodRepres { get; set; } = "";
    public double? Parcelas { get; set; } public double? Desconto { get; set; } public string? OsRef { get; set; } public bool Sync { get; set; }
}

public sealed class TotvsRepresentante
{
    public string Cod { get; set; } = ""; public string Nome { get; set; } = ""; public bool Ativo { get; set; }
    public string Departamento { get; set; } = ""; public string? SupervisorCod { get; set; }
}

public sealed class TotvsFaturamento { public string CodRepres { get; set; } = ""; public string Mes { get; set; } = ""; public double Kg { get; set; } public double Valor { get; set; } public double Custo { get; set; } }

public sealed class TransferenciaEquipe
{
    public string ProfId { get; set; } = ""; public string EquipeOrigem { get; set; } = ""; public string EquipeDestino { get; set; } = "";
    public string Vigencia { get; set; } = ""; public string? Observacao { get; set; }
}

/// <summary>Tudo o que o cálculo lê das fontes, já convertido.</summary>
public sealed class Dataset
{
    public List<Regional> Regionais { get; set; } = []; public List<Base> Bases { get; set; } = []; public List<Equipe> Equipes { get; set; } = [];
    public List<Profissional> Profissionais { get; set; } = []; public List<SFConta> Contas { get; set; } = [];
    public List<SFCaptacao> Captacoes { get; set; } = []; public List<SFOportunidade> Oportunidades { get; set; } = [];
    public List<SFOcorrencia> Ocorrencias { get; set; } = []; public List<TotvsOS> Os { get; set; } = [];
    public List<TotvsRepresentante> Representantes { get; set; } = []; public List<TotvsFaturamento> Faturamento { get; set; } = [];
    public List<TotvsAcordo>? Acordos { get; set; }
    public Dictionary<string, Dictionary<string, double>>? PosicoesMes { get; set; }
    public Dictionary<string, Dictionary<string, double>>? DsrLocalidade { get; set; }
    public List<PagoHistorico>? PagosHistoricos { get; set; }
    public List<TransferenciaEquipe>? TransferenciasEquipe { get; set; }
    public Dictionary<string, Dictionary<string, double>> MetasPV { get; set; } = [];
    public Dictionary<string, Dictionary<string, double>> OcorrenciasSup { get; set; } = [];
    public List<LicitacaoMes>? LicitacaoMes { get; set; }
    public List<LicitacaoPessoa>? LicitacaoEquipe { get; set; }
    public List<LinhaContratoLic>? LicitacaoContratos { get; set; }
    public List<LinhaVendaRev>? VendasRevenda { get; set; }
    public List<RevendaEquipe>? RevendaEquipe { get; set; }
    public List<RevendaMetas>? RevendaMetas { get; set; }
    public List<RevendaMetaConsultor>? RevendaMetasConsultor { get; set; }
    public List<RevendaLancamento>? RevendaLancamentos { get; set; }
    public DadosManuais? Manual { get; set; }
    public Dictionary<string, double>? Recipientes { get; set; }
    public Dataset Copia() => (Dataset)MemberwiseClone();
}

// ---------- Regras ----------
public sealed class FaixaLB { public double Min { get; set; } public double Valor { get; set; } }
public sealed class ParamsCom
{
    public double FatorBase { get; set; } public double KgLimiteGiro { get; set; } public double GiroMinimo { get; set; } public double ReducaoGiroBaixo { get; set; }
    public double AdCompletaCond { get; set; } public double AdCompletaDemais { get; set; } public double AdReduzidoCond { get; set; } public double AdReduzidoDemais { get; set; }
    public double AdOutraLinhaGiroBaixo { get; set; } public double TransferidoPorKg { get; set; } public double MetaKg { get; set; } public double PremioMetaValor { get; set; }
    public double GranelMinimo { get; set; } public double GranelValor { get; set; } public double PecasPctCheio { get; set; } public double PecasPctReduzido { get; set; }
    public double PecasMaxParcelas { get; set; } public double PecasDescontoMax { get; set; } public double SupPctEquipe { get; set; } public double SupPctPecas { get; set; }
    public double SupBonusValor { get; set; } public double SupBonusMinimo { get; set; }
}
public sealed class ParamsPV
{
    public List<FaixaLB> Faixas { get; set; } = []; public double OcorrenciaMinimo { get; set; } public double PctConsumoExtra { get; set; }
    public double PctReativacao { get; set; } public double PctIndicacao { get; set; } public double PctFidelizacao { get; set; } public double PctComodato { get; set; }
    public double SupPct { get; set; } public double PctReativacaoAlta { get; set; } public double ReativacaoKgAlta { get; set; }
}
public sealed class ParamsDsr { public string Modo { get; set; } = "auto"; public Dictionary<string, double> Manual { get; set; } = []; }
public sealed class Params
{
    public ParamsCom Com { get; set; } = new(); public ParamsPV Pv { get; set; } = new(); public ParamsDsr Dsr { get; set; } = new();
    public Dictionary<string, double> Recipientes { get; set; } = [];
}
public sealed class RegraVersao
{
    public string Id { get; set; } = ""; public string VigenciaInicio { get; set; } = ""; public Params Params { get; set; } = new();
    public string Autor { get; set; } = ""; public string Motivo { get; set; } = ""; public string CriadoEm { get; set; } = "";
}

// ---------- Saída ----------
public sealed record Origem(string Sistema, string Tipo, string Id, string Desc);
public sealed class Memoria { public string Formula { get; set; } = ""; public List<string> Passos { get; set; } = []; public List<Origem> Origem { get; set; } = []; }

public sealed class Lancamento
{
    public string Id { get; set; } = ""; public string Comp { get; set; } = ""; public string ProfId { get; set; } = ""; public string? EquipeId { get; set; }
    public string Modulo { get; set; } = "COM"; public string Tipo { get; set; } = ""; public string Categoria { get; set; } = ""; public string Chave { get; set; } = "";
    public string Parcela { get; set; } = "1/1"; public double Valor { get; set; } public double? KgRanking { get; set; } public bool? Granel { get; set; }
    public string? Situacao { get; set; } public string Classificacao { get; set; } = "liberado"; public List<string> Motivos { get; set; } = [];
    public Memoria Memoria { get; set; } = new(); public string RegraVersao { get; set; } = ""; public string? ClienteNome { get; set; }
    public string Data { get; set; } = ""; public List<string>? OrigemIds { get; set; }
}

public sealed class ResultadoProf
{
    public string ProfId { get; set; } = ""; public string? EquipeId { get; set; } public string Modulo { get; set; } = "COM"; public string Comp { get; set; } = "";
    public Dictionary<string, double> Categorias { get; set; } = []; public double TotalSemDSR { get; set; } public double DsrPct { get; set; }
    public double Dsr { get; set; } public double Total { get; set; } public double? KgRanking { get; set; } public double? MetaKg { get; set; } public double? PctMeta { get; set; }
    public double? Captacoes { get; set; } public double? Granel { get; set; } public bool? Supervisor { get; set; }
    public double? LucroBruto { get; set; } public double? MetaLB { get; set; } public double? PctLB { get; set; } public double? Atendimento { get; set; }
    public double Bloqueados { get; set; } public double Atencao { get; set; }
}

public sealed record Alerta(string Tipo, string Texto, string? ProfId = null);

public sealed class ResultadoCompetencia
{
    public string Comp { get; set; } = ""; public List<Lancamento> Lancamentos { get; set; } = []; public List<ResultadoProf> Resultados { get; set; } = [];
    public Dictionary<string, string> PagosNovos { get; set; } = []; public List<Alerta> Alertas { get; set; } = [];
}

// ---------- Revenda e Licitações ----------
public sealed class LinhaVendaRev
{
    public string Competencia { get; set; } = ""; public string CodEstabel { get; set; } = ""; public string CodCliente { get; set; } = "";
    public string CodRep { get; set; } = ""; public string? CodRep2 { get; set; } public string CodCanal { get; set; } = ""; public string Item { get; set; } = "";
    public double Quantidade { get; set; } public double Valor { get; set; } public bool? Rep2Manual { get; set; }
    public LinhaVendaRev Copia() => (LinhaVendaRev)MemberwiseClone();
}
public sealed class RevendaEquipe
{
    public string CodEstabel { get; set; } = ""; public string CodRep { get; set; } = ""; public string Funcao { get; set; } = "";
    public string Nome { get; set; } = ""; public string? Matricula { get; set; } public bool? Ativo { get; set; } public string Chave { get; set; } = "";
}
public sealed class RevendaMetas
{
    public string Chave { get; set; } = ""; public string Competencia { get; set; } = ""; public string CodEstabel { get; set; } = "";
    public double MetaP13 { get; set; } public double MetaP20 { get; set; } public double MetaP45 { get; set; } public double? MetaIndKg { get; set; }
    public double LbOrcadoP13 { get; set; } public double LbOrcadoInd { get; set; } public double? MargemRealP13 { get; set; } public double? MargemRealInd { get; set; }
    public string? Autor { get; set; } public string? Data { get; set; }
}
public sealed class RevendaMetaConsultor
{
    public string Chave { get; set; } = ""; public string Competencia { get; set; } = ""; public string CodRep { get; set; } = "";
    public double P13 { get; set; } public double P20 { get; set; } public double P45 { get; set; } public double P90 { get; set; }
}
public sealed class RevendaLancamento
{
    public string Chave { get; set; } = ""; public string Competencia { get; set; } = ""; public string CodRep { get; set; } = ""; public string Tipo { get; set; } = "";
    public double Seq { get; set; } public double Quantidade { get; set; } public double Valor { get; set; } public string? Classe { get; set; }
    public string? Cliente { get; set; } public string? Observacao { get; set; }
}
public sealed class LicitacaoMes { public string Competencia { get; set; } = ""; public double Tabela { get; set; } public double ObjetivoKg { get; set; } }
public sealed class LicitacaoPessoa
{
    public string Matricula { get; set; } = ""; public string Nome { get; set; } = ""; public string Papel { get; set; } = "analista";
    public string? Localidade { get; set; } public bool? Ativo { get; set; } public string? Autor { get; set; } public string? Data { get; set; }
}
public sealed class LinhaContratoLic
{
    public string Competencia { get; set; } = ""; public double Seq { get; set; }
    public string Bloco { get; set; } = ""; public string Cliente { get; set; } = ""; public string? CodCliente { get; set; } public string? Tipo { get; set; } public double? Preco { get; set; }
    public Dictionary<string, double>? Tanques { get; set; } public double? P13 { get; set; } public double? P20 { get; set; } public double? P45 { get; set; } public double? P90 { get; set; }
    public double? VigenciaMeses { get; set; } public double? PrecoAnterior { get; set; } public double? PrecoMajorado { get; set; } public double? ConsumoRestanteKg { get; set; }
    public double? Valor { get; set; } public string? Nf { get; set; } public string? Descricao { get; set; }
}
public sealed class CarteiraManual { public string CodRep2 { get; set; } = ""; public string? Autor { get; set; } public string? Data { get; set; } }
public sealed class DadosManuais
{
    public Dictionary<string, CarteiraManual>? Carteira { get; set; }
    public Dictionary<string, RevendaEquipe>? EquipeRev { get; set; }
    public Dictionary<string, RevendaMetas>? MetasRev { get; set; }
    public Dictionary<string, Dictionary<string, double>>? Dsr { get; set; }
    public Dictionary<string, LicitacaoPessoa>? EquipeLic { get; set; }
}
