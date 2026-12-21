using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class OrdensServico
{
    /// <summary>
    /// Número da OS
    /// </summary>
    public string Numero { get; set; } = null!;

    /// <summary>
    /// Código do cliente TOTVS (contas.codigo_cliente_totvs)
    /// </summary>
    public string CodigoCliente { get; set; } = null!;

    /// <summary>
    /// Código do motivo da OS
    /// </summary>
    public int Motivo { get; set; }

    /// <summary>
    /// &apos;Aberta&apos;, &apos;Atendida&apos; ou &apos;Executada&apos;
    /// </summary>
    public string Situacao { get; set; } = null!;

    /// <summary>
    /// Data de conclusão (a comissão é paga no mês da conclusão)
    /// </summary>
    public DateOnly? DataConclusao { get; set; }

    /// <summary>
    /// Item da OS. Instalação de captação começa com &apos;Tanque&apos; (ou mapear motivos)
    /// </summary>
    public string Item { get; set; } = null!;

    /// <summary>
    /// Equipamento instalado (recipientes.codigo)
    /// </summary>
    public string? Recipiente { get; set; }

    /// <summary>
    /// Quantidade
    /// </summary>
    public int Quantidade { get; set; }

    /// <summary>
    /// Representante da OS (profissionais.codigo_representante)
    /// </summary>
    public string CodigoRepresentante { get; set; } = null!;

    /// <summary>
    /// Endereço de entrega da OS (captação única por endereço)
    /// </summary>
    public string? EnderecoEntrega { get; set; }

    /// <summary>
    /// CEP da entrega
    /// </summary>
    public string? Cep { get; set; }

    /// <summary>
    /// Quantidade de retorno
    /// </summary>
    public int? QtRetorno { get; set; }

    public DateTime CarregadoEm { get; set; }
}
