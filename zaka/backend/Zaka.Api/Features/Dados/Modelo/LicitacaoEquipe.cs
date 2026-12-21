using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class LicitacaoEquipe
{
    /// <summary>
    /// Matrícula na folha
    /// </summary>
    public string Matricula { get; set; } = null!;

    /// <summary>
    /// Nome completo
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// analista, assistente ou supervisora
    /// </summary>
    public string Papel { get; set; } = null!;

    /// <summary>
    /// Localidade para o DSR (como em dsr_localidade)
    /// </summary>
    public string? Localidade { get; set; }

    /// <summary>
    /// Ativo (vazio = ativo)
    /// </summary>
    public bool? Ativo { get; set; }

    public DateTime CarregadoEm { get; set; }
}
