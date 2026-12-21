using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class DsrLocalidade
{
    /// <summary>
    /// Localidade (igual a profissionais.localidade)
    /// </summary>
    public string Localidade { get; set; } = null!;

    /// <summary>
    /// Mês da comissão AAAA-MM (o % vem do calendário do mês seguinte)
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Percentual de DSR em fração (0,3043 = 30,43%)
    /// </summary>
    public decimal PctDsr { get; set; }

    public DateTime CarregadoEm { get; set; }
}
