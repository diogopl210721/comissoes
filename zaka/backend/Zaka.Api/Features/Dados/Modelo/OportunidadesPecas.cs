using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class OportunidadesPecas
{
    /// <summary>
    /// Id da oportunidade
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Conta (contas.id)
    /// </summary>
    public string ContaId { get; set; } = null!;

    /// <summary>
    /// Usuário vendedor
    /// </summary>
    public string VendedorSalesforce { get; set; } = null!;

    /// <summary>
    /// Descrição
    /// </summary>
    public string Descricao { get; set; } = null!;

    /// <summary>
    /// Valor da venda (R$)
    /// </summary>
    public decimal Valor { get; set; }

    /// <summary>
    /// Desconto concedido, em fração (0,15 = 15%)
    /// </summary>
    public decimal DescontoPct { get; set; }

    /// <summary>
    /// Número de parcelas
    /// </summary>
    public int Parcelas { get; set; }

    /// <summary>
    /// Número da proposta
    /// </summary>
    public string Proposta { get; set; } = null!;

    /// <summary>
    /// Data de fechamento (ganha)
    /// </summary>
    public DateOnly DataFechamento { get; set; }

    /// <summary>
    /// OS relacionada (ordens_servico.numero)
    /// </summary>
    public string? OsNumero { get; set; }

    public DateTime CarregadoEm { get; set; }
}
