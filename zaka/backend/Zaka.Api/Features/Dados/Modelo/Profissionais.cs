using System;
using System.Collections.Generic;

namespace Zaka.Api.Features.Dados.Modelo;

public partial class Profissionais
{
    /// <summary>
    /// Matrícula na folha (identificador único na plataforma)
    /// </summary>
    public string Matricula { get; set; } = null!;

    /// <summary>
    /// Nome completo
    /// </summary>
    public string Nome { get; set; } = null!;

    /// <summary>
    /// Perfil: consultor, supervisor, regional, gg (gerente geral), presidente, admin
    /// </summary>
    public string Cargo { get; set; } = null!;

    /// <summary>
    /// Área: &apos;COM&apos; ou &apos;PV&apos; (vazio para diretoria/admin)
    /// </summary>
    public string? Modulo { get; set; }

    /// <summary>
    /// Cargo como aparece na tela
    /// </summary>
    public string Titulo { get; set; } = null!;

    /// <summary>
    /// Base (bases.id)
    /// </summary>
    public string? BaseId { get; set; }

    /// <summary>
    /// Regional (regionais.id)
    /// </summary>
    public string? RegionalId { get; set; }

    /// <summary>
    /// Equipe (equipes.id)
    /// </summary>
    public string? EquipeId { get; set; }

    /// <summary>
    /// Localidade no Quadro RH (define o % de DSR)
    /// </summary>
    public string? Localidade { get; set; }

    /// <summary>
    /// Id ou apelido do usuário no Salesforce (liga as vendas à matrícula)
    /// </summary>
    public string? UsuarioSalesforce { get; set; }

    /// <summary>
    /// Código do representante no TOTVS (liga as OS à matrícula)
    /// </summary>
    public string? CodigoRepresentante { get; set; }

    /// <summary>
    /// E-mail corporativo (login)
    /// </summary>
    public string Email { get; set; } = null!;

    /// <summary>
    /// Ativo na folha
    /// </summary>
    public bool Ativo { get; set; }

    /// <summary>
    /// Data de desligamento, se houver
    /// </summary>
    public DateOnly? DataDesligamento { get; set; }

    public DateTime CarregadoEm { get; set; }
}
