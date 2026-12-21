using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Bases
{
    /// <summary>
    /// Código da filial
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Nome da base
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// Estado
    /// </summary>
    public string Uf { get; set; } = null!;

    /// <summary>
    /// Regional da base (regionais.id)
    /// </summary>
    public string RegionalId { get; set; } = null!;

    public DateTime CarregadoEm { get; set; }
}
