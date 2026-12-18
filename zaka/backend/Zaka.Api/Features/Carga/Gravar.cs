// Grava as tabelas convertidas no schema entrada (PostgreSQL). Upsert pela chave primária,
// preservando colunas que outra fonte mantém (ex.: usuario_salesforce em profissionais).
using System.Text.RegularExpressions;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Carga;

using Linha = Dictionary<string, object?>;

public sealed record Limpeza(string Sql, object?[] Parametros);

public static partial class Gravar
{
    public static readonly Dictionary<string, string[]> Chaves = new()
    {
        ["regionais"] = ["id"], ["bases"] = ["id"], ["equipes"] = ["id"], ["profissionais"] = ["matricula"], ["representantes"] = ["codigo"],
        ["vendas_revenda"] = ["competencia", "cod_estabel", "cod_cliente", "cod_rep", "cod_canal", "item"],
        ["licitacao_mes"] = ["competencia"], ["licitacao_contratos"] = ["competencia", "bloco", "seq"],
        ["ordens_servico"] = ["numero"], ["acordos"] = ["numero"],
    };
    public static readonly Dictionary<string, string[]> Preservar = new() { ["profissionais"] = ["usuario_salesforce"] };

    [GeneratedRegex("^[a-z_][a-z0-9_]*$")] private static partial Regex NomeSeguro();

    /// <summary>Monta o upsert de PostgreSQL para uma linha.</summary>
    public static (string sql, object?[] parametros) Upsert(string tabela, Linha linha)
    {
        var cols = linha.Keys.ToList(); var pk = Chaves[tabela];
        var manter = Preservar.TryGetValue(tabela, out var m) ? m.ToHashSet() : [];
        if (!cols.Prepend(tabela).All(NomeSeguro().IsMatch)) throw new InvalidOperationException($"Nome inválido em {tabela}");
        var upd = cols.Where(c => !pk.Contains(c) && !manter.Contains(c)).Select(c => $"{c}=excluded.{c}").Append("carregado_em=now()");
        var sql = $"insert into entrada.{tabela} ({string.Join(',', cols)}) values ({string.Join(',', cols.Select((_, i) => "$" + (i + 1)))}) on conflict ({string.Join(',', pk)}) do update set {string.Join(", ", upd)}";
        return (sql, cols.Select(c => linha[c]).ToArray());
    }

    /// <summary>Grava tudo numa transação. Limpezas rodam antes (ex.: meses recarregados).</summary>
    public static async Task<Dictionary<string, int>> Executar(IBanco banco, Dictionary<string, List<Linha>> tabelas, IEnumerable<Limpeza>? limpezas = null)
    {
        var resumo = new Dictionary<string, int>();
        await banco.Transacao(async rodar =>
        {
            foreach (var l in limpezas ?? []) await rodar(l.Sql, l.Parametros);
            foreach (var (t, linhas) in tabelas)
            {
                foreach (var l in linhas) { var (sql, ps) = Upsert(t, l); await rodar(sql, ps); }
                resumo[t] = linhas.Count;
            }
        });
        return resumo;
    }

    /// <summary>Antes de recarregar um mês da Revenda, apaga o que já havia dele nas bases carregadas (nota cancelada some).</summary>
    public static Limpeza VendasRevenda(IEnumerable<string> meses, IEnumerable<string> estabelecimentos) =>
        new("delete from entrada.vendas_revenda where competencia = any($1) and cod_estabel = any($2)", [meses.ToArray(), estabelecimentos.ToArray()]);

    public static Limpeza Licitacao(string competencia) =>
        new("delete from entrada.licitacao_contratos where competencia = $1", [Regex.Replace(competencia, "[^0-9-]", "")]);
}
