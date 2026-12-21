using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Acordos
{
    /// <summary>
    /// Número do acordo (vira o Nº da proposta)
    /// </summary>
    public string Numero { get; set; } = null!;

    /// <summary>
    /// Código do cliente TOTVS
    /// </summary>
    public string CodigoCliente { get; set; } = null!;

    /// <summary>
    /// &apos;Aberta&apos;, &apos;Atendida&apos; ou &apos;Cancelada&apos; (só &apos;Atendida&apos; gera comissão)
    /// </summary>
    public string Situacao { get; set; } = null!;

    /// <summary>
    /// Data de conclusão
    /// </summary>
    public DateOnly? DataConclusao { get; set; }

    /// <summary>
    /// Valor do serviço (R$)
    /// </summary>
    public decimal ValorServico { get; set; }

    /// <summary>
    /// Representante
    /// </summary>
    public string CodigoRepresentante { get; set; } = null!;

    /// <summary>
    /// Parcelas (vazio = considera 1)
    /// </summary>
    public int? Parcelas { get; set; }

    /// <summary>
    /// Desconto em fração (vazio = considera 0%)
    /// </summary>
    public decimal? DescontoPct { get; set; }

    /// <summary>
    /// OS relacionada (evita pagar duas vezes com o Salesforce)
    /// </summary>
    public string? OsNumero { get; set; }

    public DateTime CarregadoEm { get; set; }
}
