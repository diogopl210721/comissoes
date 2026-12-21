using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class LicitacaoContratos
{
    /// <summary>
    /// Mês AAAA-MM
    /// </summary>
    public string Competencia { get; set; } = null!;

    /// <summary>
    /// novo, renovacao, dispensa, reajuste ou pecas
    /// </summary>
    public string Bloco { get; set; } = null!;

    /// <summary>
    /// Número da linha dentro do bloco
    /// </summary>
    public decimal Seq { get; set; }

    /// <summary>
    /// Código do cliente TOTVS
    /// </summary>
    public string? CodCliente { get; set; }

    /// <summary>
    /// Nome do cliente
    /// </summary>
    public string Cliente { get; set; } = null!;

    /// <summary>
    /// granel ou cilindros (novo, renovacao, dispensa)
    /// </summary>
    public string? Tipo { get; set; }

    /// <summary>
    /// Preço (R$/kg)
    /// </summary>
    public decimal? Preco { get; set; }

    /// <summary>
    /// Tanques de 190 kg
    /// </summary>
    public decimal? B190 { get; set; }

    /// <summary>
    /// Tanques de 500 kg
    /// </summary>
    public decimal? B500 { get; set; }

    /// <summary>
    /// Tanques de 1000 kg
    /// </summary>
    public decimal? B1000 { get; set; }

    /// <summary>
    /// Tanques de 2000 kg
    /// </summary>
    public decimal? B2000 { get; set; }

    /// <summary>
    /// Tanques de 4000 kg
    /// </summary>
    public decimal? B4000 { get; set; }

    /// <summary>
    /// Cilindros P13
    /// </summary>
    public decimal? P13 { get; set; }

    /// <summary>
    /// Cilindros P20
    /// </summary>
    public decimal? P20 { get; set; }

    /// <summary>
    /// Cilindros P45
    /// </summary>
    public decimal? P45 { get; set; }

    /// <summary>
    /// Cilindros P90
    /// </summary>
    public decimal? P90 { get; set; }

    /// <summary>
    /// Vigência do contrato (meses); obrigatória para cilindros de novo e renovação
    /// </summary>
    public decimal? VigenciaMeses { get; set; }

    /// <summary>
    /// Reajuste: preço anterior (R$/kg)
    /// </summary>
    public decimal? PrecoAnterior { get; set; }

    /// <summary>
    /// Reajuste: preço majorado (R$/kg)
    /// </summary>
    public decimal? PrecoMajorado { get; set; }

    /// <summary>
    /// Reajuste: consumo restante no contrato (kg)
    /// </summary>
    public decimal? ConsumoRestanteKg { get; set; }

    /// <summary>
    /// Peças e serviços: valor (R$)
    /// </summary>
    public decimal? Valor { get; set; }

    /// <summary>
    /// Peças e serviços: nota fiscal
    /// </summary>
    public string? Nf { get; set; }

    /// <summary>
    /// Peças e serviços: descrição
    /// </summary>
    public string? Descricao { get; set; }

    public DateTime CarregadoEm { get; set; }
}
