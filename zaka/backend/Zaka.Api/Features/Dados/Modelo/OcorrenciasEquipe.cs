using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class OcorrenciasEquipe
{
    /// <summary>
    /// Equipe (equipes.id)
    /// </summary>
    public string EquipeId { get; set; } = null!;

    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Percentual no prazo, em fração (0,95 = 95%)
    /// </summary>
    public decimal PctNoPrazo { get; set; }

    public DateTime CarregadoEm { get; set; }
}
