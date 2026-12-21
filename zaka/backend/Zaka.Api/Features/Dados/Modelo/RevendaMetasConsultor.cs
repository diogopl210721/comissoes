using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class RevendaMetasConsultor
{
    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Código do representante (consultor)
    /// </summary>
    public string CodRep { get; set; } = null!;

    /// <summary>
    /// Meta de P13 (un)
    /// </summary>
    public decimal MetaP13 { get; set; }

    /// <summary>
    /// Meta de P20 (un)
    /// </summary>
    public decimal? MetaP20 { get; set; }

    /// <summary>
    /// Meta de P45 (un)
    /// </summary>
    public decimal? MetaP45 { get; set; }

    /// <summary>
    /// Meta de P90 (un)
    /// </summary>
    public decimal? MetaP90 { get; set; }

    public DateTime CarregadoEm { get; set; }
}
