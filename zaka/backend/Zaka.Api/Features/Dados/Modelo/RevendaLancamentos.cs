using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class RevendaLancamentos
{
    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Quem recebe (código do representante)
    /// </summary>
    public string CodRep { get; set; } = null!;

    /// <summary>
    /// vasilhame (valor), padronizacao_direto, padronizacao_terceiro, expansao (com classe), nn ou gasbom (quantidade de lojas)
    /// </summary>
    public string Tipo { get; set; } = null!;

    /// <summary>
    /// Número da linha (1, 2, 3...)
    /// </summary>
    public decimal Seq { get; set; }

    /// <summary>
    /// Quantidade de lojas (padronização, expansão, N.N, Gasbom)
    /// </summary>
    public decimal? Quantidade { get; set; }

    /// <summary>
    /// Valor em R$ (vasilhame vendido, já pela faixa de preço)
    /// </summary>
    public decimal? Valor { get; set; }

    /// <summary>
    /// Expansão: classe do cliente (I, II ou III+)
    /// </summary>
    public string? Classe { get; set; }

    /// <summary>
    /// Cliente ou loja (conferência)
    /// </summary>
    public string? Cliente { get; set; }

    /// <summary>
    /// Observação
    /// </summary>
    public string? Observacao { get; set; }

    public DateTime CarregadoEm { get; set; }
}
