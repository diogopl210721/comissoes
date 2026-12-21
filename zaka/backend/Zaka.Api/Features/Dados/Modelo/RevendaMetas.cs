using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class RevendaMetas
{
    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Estabelecimento (base)
    /// </summary>
    public string CodEstabel { get; set; } = null!;

    /// <summary>
    /// Meta de volume de P13 da base (un)
    /// </summary>
    public decimal MetaP13 { get; set; }

    /// <summary>
    /// Meta de volume de P20 da base (un)
    /// </summary>
    public decimal? MetaP20 { get; set; }

    /// <summary>
    /// Meta de volume de P45 da base (un)
    /// </summary>
    public decimal? MetaP45 { get; set; }

    /// <summary>
    /// Meta Industrial da base em kg (vazio = P20 × 20 + P45 × 45)
    /// </summary>
    public decimal? MetaIndKg { get; set; }

    /// <summary>
    /// Lucro bruto orçado de P13 (R$)
    /// </summary>
    public decimal LbOrcadoP13 { get; set; }

    /// <summary>
    /// Lucro bruto orçado do Industrial (R$)
    /// </summary>
    public decimal LbOrcadoInd { get; set; }

    /// <summary>
    /// Margem realizada de P13 (R$/kg), da Controladoria até o dia 10
    /// </summary>
    public decimal? MargemRealP13 { get; set; }

    /// <summary>
    /// Margem realizada do Industrial (R$/kg), da Controladoria até o dia 10
    /// </summary>
    public decimal? MargemRealInd { get; set; }

    public DateTime CarregadoEm { get; set; }
}
