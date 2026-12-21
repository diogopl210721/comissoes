using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class RevendaEquipe
{
    /// <summary>
    /// Estabelecimento (base) da Revenda
    /// </summary>
    public string CodEstabel { get; set; } = null!;

    /// <summary>
    /// Código do representante no TOTVS (o mesmo do Representante 2 do ESFT0015 para consultores)
    /// </summary>
    public string CodRep { get; set; } = null!;

    /// <summary>
    /// supervisor, interno (vendedor interno) ou consultor (consultor de expansão)
    /// </summary>
    public string Funcao { get; set; } = null!;

    /// <summary>
    /// Nome completo
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// Matrícula na folha (vai para o Quadro RH)
    /// </summary>
    public string? Matricula { get; set; }

    /// <summary>
    /// Ativo na equipe (vazio = ativo)
    /// </summary>
    public bool? Ativo { get; set; }

    public DateTime CarregadoEm { get; set; }
}
