using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Captacoes
{
    /// <summary>
    /// Id da captação no Salesforce
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Conta (contas.id)
    /// </summary>
    public string ContaId { get; set; } = null!;

    /// <summary>
    /// Usuário vendedor (profissionais.usuario_salesforce)
    /// </summary>
    public string VendedorSalesforce { get; set; } = null!;

    /// <summary>
    /// Equipamento: P13, P20, P45, P190 ou tanque (recipientes.codigo)
    /// </summary>
    public string Recipiente { get; set; } = null!;

    /// <summary>
    /// Quantidade de recipientes
    /// </summary>
    public int Quantidade { get; set; }

    /// <summary>
    /// Consumo previsto em kg/mês (calcula o giro)
    /// </summary>
    public decimal ConsumoKgMes { get; set; }

    /// <summary>
    /// Prazo do contrato em meses
    /// </summary>
    public int ContratoMeses { get; set; }

    /// <summary>
    /// 1 = cliente novo; 0 = captação em outra linha
    /// </summary>
    public bool NovaCaptacao { get; set; }

    /// <summary>
    /// Número da nota fiscal (sem NF a comissão fica bloqueada)
    /// </summary>
    public string? NfNumero { get; set; }

    /// <summary>
    /// Data de emissão da NF
    /// </summary>
    public DateOnly? NfData { get; set; }

    /// <summary>
    /// Contrato assinado (sem assinatura paga 50% e a diferença depois)
    /// </summary>
    public bool Assinado { get; set; }

    /// <summary>
    /// Data da assinatura
    /// </summary>
    public DateOnly? DataAssinatura { get; set; }

    /// <summary>
    /// Data de criação da captação
    /// </summary>
    public DateOnly CriadoEm { get; set; }

    public DateTime CarregadoEm { get; set; }
}
