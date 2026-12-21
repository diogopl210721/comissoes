using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Contas
{
    /// <summary>
    /// Id da conta no Salesforce
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Código do cliente no TOTVS (sem ele não há cruzamento com a OS)
    /// </summary>
    public string? CodigoClienteTotvs { get; set; }

    /// <summary>
    /// Razão social / nome
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// CNPJ ou CPF (só números)
    /// </summary>
    public string Documento { get; set; } = null!;

    /// <summary>
    /// &apos;Empresa&apos;, &apos;Condomínio&apos; ou &apos;Pessoa Física&apos; (define o adicional)
    /// </summary>
    public string Segmento { get; set; } = null!;

    /// <summary>
    /// Tipo de registro: &apos;Coletivo&apos; ou &apos;Conta Sim&apos;
    /// </summary>
    public string? TipoRegistro { get; set; }

    /// <summary>
    /// Logradouro e número (usado na trava de duplicidade)
    /// </summary>
    public string Endereco { get; set; } = null!;

    /// <summary>
    /// CEP
    /// </summary>
    public string Cep { get; set; } = null!;

    /// <summary>
    /// Cidade
    /// </summary>
    public string Cidade { get; set; } = null!;

    /// <summary>
    /// Base que atende o cliente (bases.id)
    /// </summary>
    public string BaseId { get; set; } = null!;

    public DateTime CarregadoEm { get; set; }
}
