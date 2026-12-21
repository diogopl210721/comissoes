using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Regionais
{
    /// <summary>
    /// Código da regional
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Nome da regional
    /// </summary>
    public string Nome { get; set; } = null!;

    public DateTime CarregadoEm { get; set; }
}
