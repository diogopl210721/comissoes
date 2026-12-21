using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Cargas
{
    public long Id { get; set; }

    public string Hash { get; set; } = null!;

    public int Linhas { get; set; }

    public string Dados { get; set; } = null!;

    public DateTime LidaEm { get; set; }
}
