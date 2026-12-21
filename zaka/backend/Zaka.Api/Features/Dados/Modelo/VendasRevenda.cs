using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class VendasRevenda
{
    /// <summary>
    /// Mês AAAA-MM (data de emissão da nota)
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Estabelecimento (base)
    /// </summary>
    public string CodEstabel { get; set; } = null!;

    /// <summary>
    /// Código do cliente TOTVS
    /// </summary>
    public string CodCliente { get; set; } = null!;

    /// <summary>
    /// Representante 1 (vendedor da nota)
    /// </summary>
    public string CodRep { get; set; } = null!;

    /// <summary>
    /// Representante 2 (carteira do consultor de expansão); origem ainda a confirmar
    /// </summary>
    public string? CodRep2 { get; set; }

    /// <summary>
    /// Canal de venda: 902 vinculado PAD, 903 independente, 908 venda de vasilhames
    /// </summary>
    public string CodCanal { get; set; } = null!;

    /// <summary>
    /// Código do item (comparado em maiúsculas)
    /// </summary>
    public string Item { get; set; } = null!;

    /// <summary>
    /// Quantidade faturada (primeira posição de qt-faturada), sem notas canceladas
    /// </summary>
    public decimal Quantidade { get; set; }

    /// <summary>
    /// Valor total dos itens (R$)
    /// </summary>
    public decimal Valor { get; set; }

    public DateTime CarregadoEm { get; set; }
}
