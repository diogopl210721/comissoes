using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class TransferenciasEquipe
{
    /// <summary>
    /// Matrícula do consultor
    /// </summary>
    public string Matricula { get; set; } = null!;

    /// <summary>
    /// Equipe de origem
    /// </summary>
    public string EquipeOrigem { get; set; } = null!;

    /// <summary>
    /// Equipe de destino
    /// </summary>
    public string EquipeDestino { get; set; } = null!;

    /// <summary>
    /// Mês a partir do qual vale (AAAA-MM)
    /// </summary>
    public string Vigencia { get; set; } = null!;

    /// <summary>
    /// Observação para os rankings
    /// </summary>
    public string? Observacao { get; set; }

    public DateTime CarregadoEm { get; set; }
}
