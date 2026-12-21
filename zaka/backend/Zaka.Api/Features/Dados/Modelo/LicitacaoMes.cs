using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class LicitacaoMes
{
    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Preço de Tabela (R$/kg); define a faixa de 55%
    /// </summary>
    public decimal Tabela { get; set; }

    /// <summary>
    /// Objetivo de volume do mês (kg), informativo
    /// </summary>
    public decimal ObjetivoKg { get; set; }

    public DateTime CarregadoEm { get; set; }
}
