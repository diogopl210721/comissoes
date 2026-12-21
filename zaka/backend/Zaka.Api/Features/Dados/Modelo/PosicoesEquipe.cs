using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class PosicoesEquipe
{
    /// <summary>
    /// Equipe
    /// </summary>
    public string EquipeId { get; set; } = null!;

    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Número de posições (meta da equipe = posições × 3.000 kg)
    /// </summary>
    public int Posicoes { get; set; }

    public DateTime CarregadoEm { get; set; }
}
