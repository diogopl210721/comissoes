using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Equipes
{
    /// <summary>
    /// Código da equipe
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Nome da equipe
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// Módulo: &apos;COM&apos; (Comercial) ou &apos;PV&apos; (Pós-Vendas)
    /// </summary>
    public string Modulo { get; set; } = null!;

    /// <summary>
    /// Base da equipe (bases.id)
    /// </summary>
    public string? BaseId { get; set; }

    /// <summary>
    /// Regional (regionais.id)
    /// </summary>
    public string RegionalId { get; set; } = null!;

    /// <summary>
    /// Matrícula do supervisor
    /// </summary>
    public string SupervisorMatricula { get; set; } = null!;

    /// <summary>
    /// Número de posições (vagas) da equipe: define a meta da equipe
    /// </summary>
    public int Posicoes { get; set; }

    public DateTime CarregadoEm { get; set; }
}
