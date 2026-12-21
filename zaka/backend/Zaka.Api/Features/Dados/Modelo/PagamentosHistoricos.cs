using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class PagamentosHistoricos
{
    /// <summary>
    /// &apos;captacao&apos;, &apos;transferido&apos;, &apos;pecas&apos; ou &apos;acordo&apos;
    /// </summary>
    public string Tipo { get; set; } = null!;

    /// <summary>
    /// Identificador do item pago (nº ocorrência, proposta, acordo ou cód. cliente + recipiente)
    /// </summary>
    public string ChaveOrigem { get; set; } = null!;

    /// <summary>
    /// &apos;1/1&apos;, &apos;1/2&apos; ou &apos;2/2&apos;
    /// </summary>
    public string Parcela { get; set; } = null!;

    /// <summary>
    /// Mês em que foi pago
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// Cliente TOTVS (captação)
    /// </summary>
    public string? CodigoCliente { get; set; }

    /// <summary>
    /// Endereço de entrega (captação)
    /// </summary>
    public string? Endereco { get; set; }

    /// <summary>
    /// CEP (captação)
    /// </summary>
    public string? Cep { get; set; }

    /// <summary>
    /// Equipamento (captação)
    /// </summary>
    public string? Recipiente { get; set; }

    /// <summary>
    /// Nº da ocorrência (transferido)
    /// </summary>
    public string? Ocorrencia { get; set; }

    /// <summary>
    /// Nº da proposta (peças)
    /// </summary>
    public string? Proposta { get; set; }

    /// <summary>
    /// OS (peças)
    /// </summary>
    public string? OsNumero { get; set; }

    /// <summary>
    /// Nº do acordo ESOS0306
    /// </summary>
    public string? Acordo { get; set; }

    public DateTime CarregadoEm { get; set; }
}
