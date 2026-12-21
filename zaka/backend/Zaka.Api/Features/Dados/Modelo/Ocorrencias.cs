using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Ocorrencias
{
    /// <summary>
    /// Id do Case
    /// </summary>
    public string Id { get; set; } = null!;

    /// <summary>
    /// Número da ocorrência
    /// </summary>
    public string Numero { get; set; } = null!;

    /// <summary>
    /// Conta (contas.id)
    /// </summary>
    public string ContaId { get; set; } = null!;

    /// <summary>
    /// Usuário proprietário
    /// </summary>
    public string ProprietarioSalesforce { get; set; } = null!;

    /// <summary>
    /// transferencia (Fase 1); reativacao, consumo_extra, indicacao, fid_contasim, fid_pitstop, fid_granel, comodato, atendimento (Fase 2)
    /// </summary>
    public string Tipo { get; set; } = null!;

    /// <summary>
    /// Data de abertura
    /// </summary>
    public DateOnly Abertura { get; set; }

    /// <summary>
    /// Data de conclusão
    /// </summary>
    public DateOnly? Conclusao { get; set; }

    /// <summary>
    /// Concluída dentro do prazo (SLA)
    /// </summary>
    public bool NoPrazo { get; set; }

    /// <summary>
    /// Equipamento (transferências)
    /// </summary>
    public string? Recipiente { get; set; }

    /// <summary>
    /// Quantidade (transferências)
    /// </summary>
    public int? Quantidade { get; set; }

    /// <summary>
    /// Kg base (Pós-Vendas)
    /// </summary>
    public decimal? BaseKg { get; set; }

    /// <summary>
    /// Preço por kg (Pós-Vendas)
    /// </summary>
    public decimal? PrecoKg { get; set; }

    /// <summary>
    /// Valor (Pós-Vendas)
    /// </summary>
    public decimal? Valor { get; set; }

    /// <summary>
    /// Consumo mensal do cliente (reativação: 20% a partir de 5.000 kg/mês)
    /// </summary>
    public decimal? ConsumoKgMes { get; set; }

    /// <summary>
    /// Campo &quot;Cliente original&quot; da ocorrência (localiza o equipamento do transferido)
    /// </summary>
    public string? ClienteOriginal { get; set; }

    public DateTime CarregadoEm { get; set; }
}
