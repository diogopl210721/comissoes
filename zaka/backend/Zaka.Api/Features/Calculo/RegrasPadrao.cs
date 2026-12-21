// Parâmetros da versão 1 das regras (modelo comercial e aditivo de peças e instalações)
// e a escolha da versão vigente em cada competência.
namespace Zaka.Api.Features.Calculo;

public static class RegrasPadrao
{
    public static readonly IReadOnlyDictionary<string, double> RecipientesPadrao = new Dictionary<string, double>
    {
        ["P13"] = 13, ["P20"] = 20, ["P45"] = 45, ["B100"] = 100, ["B190"] = 190, ["B500"] = 500, ["B640"] = 640, ["B1000"] = 1000, ["B2000"] = 2000,
        ["B2500"] = 2500, ["B4000"] = 4000, ["B10000"] = 10000, ["B20000"] = 20000, ["B60000"] = 60000,
    };

    public static Params ParamsPadrao() => new()
    {
        Com = new ParamsCom
        {
            FatorBase = 0.35, KgLimiteGiro = 1000, GiroMinimo = 0.7, ReducaoGiroBaixo = 0.5,
            AdCompletaCond = 400, AdCompletaDemais = 250, AdReduzidoCond = 200, AdReduzidoDemais = 125,
            AdOutraLinhaGiroBaixo = 0, TransferidoPorKg = 0.25, MetaKg = 3000, PremioMetaValor = 500,
            GranelMinimo = 5, GranelValor = 100, PecasPctCheio = 0.2, PecasPctReduzido = 0.1, PecasMaxParcelas = 5, PecasDescontoMax = 0.2,
            SupPctEquipe = 0.4, SupPctPecas = 0.2, SupBonusValor = 1000, SupBonusMinimo = 0.93,
        },
        Pv = new ParamsPV
        {
            Faixas = [new() { Min = 0, Valor = 0 }, new() { Min = 0.9, Valor = 2000 }, new() { Min = 1.0, Valor = 3000 }, new() { Min = 1.1, Valor = 3750 }, new() { Min = 1.2, Valor = 4500 }],
            OcorrenciaMinimo = 0.92, PctConsumoExtra = 0.12, PctReativacao = 0.12, PctIndicacao = 0.08,
            PctFidelizacao = 0.1, PctComodato = 0.02, SupPct = 0.2, PctReativacaoAlta = 0.2, ReativacaoKgAlta = 5000,
        },
        Dsr = new ParamsDsr { Modo = "auto", Manual = [] },
        Recipientes = new Dictionary<string, double>(RecipientesPadrao),
    };

    /// <summary>Versão 1. Os recipientes que vierem da fonte real (TOTVS) completam a tabela padrão.</summary>
    public static RegraVersao VersaoInicial(IReadOnlyDictionary<string, double>? recipientesDaFonte = null)
    {
        var p = ParamsPadrao();
        foreach (var (k, v) in recipientesDaFonte ?? new Dictionary<string, double>()) p.Recipientes[k] = v;
        return new RegraVersao
        {
            Id = "v1", VigenciaInicio = "2025-01", Params = p, Autor = "Implantação",
            Motivo = "Regras do modelo comercial e do aditivo (venda de peças e instalações)", CriadoEm = "2026-11-30T09:00:00",
        };
    }

    /// <summary>Versão vigente: a de vigência mais recente até a competência (empate: a criada por último).</summary>
    public static RegraVersao DaCompetencia(IReadOnlyList<RegraVersao> versoes, string comp)
    {
        var cmp = Comparer<string>.Create(Fmt.Comparar);
        var ord = versoes.OrderBy(v => v.VigenciaInicio, cmp).ThenBy(v => v.CriadoEm, cmp).ToList();
        var atual = ord[0];
        foreach (var v in ord) if (string.CompareOrdinal(v.VigenciaInicio, comp) <= 0) atual = v;
        return atual;
    }
}
