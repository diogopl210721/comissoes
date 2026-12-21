using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Representantes
{
    /// <summary>
    /// Código do representante
    /// </summary>
    public string Codigo { get; set; } = null!;

    /// <summary>
    /// Nome
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// Ativo no TOTVS
    /// </summary>
    public bool Ativo { get; set; }

    /// <summary>
    /// &apos;Comercial&apos; ou &apos;Pós-Vendas&apos;
    /// </summary>
    public string Departamento { get; set; } = null!;

    /// <summary>
    /// Representante do supervisor
    /// </summary>
    public string? CodigoSupervisor { get; set; }

    public DateTime CarregadoEm { get; set; }
}
