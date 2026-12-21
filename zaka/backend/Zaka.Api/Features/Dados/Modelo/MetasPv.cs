using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class MetasPv
{
    /// <summary>
    /// Matrícula
    /// </summary>
    public string Matricula { get; set; } = null!;

    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Meta de lucro bruto (R$)
    /// </summary>
    public decimal MetaLucroBruto { get; set; }

    public DateTime CarregadoEm { get; set; }
}
