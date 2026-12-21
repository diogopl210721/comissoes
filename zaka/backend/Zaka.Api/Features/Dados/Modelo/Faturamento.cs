using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Faturamento
{
    /// <summary>
    /// Representante
    /// </summary>
    public string CodigoRepresentante { get; set; } = null!;

    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Kg faturados
    /// </summary>
    public decimal Kg { get; set; }

    /// <summary>
    /// Valor faturado (R$)
    /// </summary>
    public decimal Valor { get; set; }

    /// <summary>
    /// Custo (R$)
    /// </summary>
    public decimal Custo { get; set; }

    public DateTime CarregadoEm { get; set; }
}
