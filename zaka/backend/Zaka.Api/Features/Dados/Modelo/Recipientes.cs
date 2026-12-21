using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Recipientes
{
    /// <summary>
    /// Código do recipiente
    /// </summary>
    public string Codigo { get; set; } = null!;

    /// <summary>
    /// Capacidade em kg
    /// </summary>
    public decimal CapacidadeKg { get; set; }

    public DateTime CarregadoEm { get; set; }
}
