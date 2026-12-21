using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Eventos
{
    public long Id { get; set; }

    public string Sala { get; set; } = null!;

    public string Uid { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public string Dados { get; set; } = null!;

    public string? Autor { get; set; }

    public DateTime CriadoEm { get; set; }
}
