// SOMENTE PARA TESTES SEM ACESSO AO NUGET (compilação com -p:SemPacotes=true): fala com o PostgreSQL pelo psql.
// Em produção o backend usa o Npgsql (BancoPostgres). Este arquivo não entra no build normal.
#if SEM_PACOTES
using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ConsigazComissoes.Dados;

public sealed class BancoPsql(string url) : IBanco
{
    public static BancoPsql DoAmbiente(Configuracao cfg) => new(cfg.DbUrl ?? throw new InvalidOperationException("Defina DB_URL (PostgreSQL)"));

    private static string Literal(object? p) => p switch
    {
        null => "NULL",
        string[] a => "ARRAY[" + string.Join(',', a.Select(Literal)) + "]::text[]",
        bool b => b ? "'true'" : "'false'",
        DateTime d => $"'{d:yyyy-MM-dd'T'HH:mm:ss.fff}'",
        double d => $"'{d.ToString("R", CultureInfo.InvariantCulture)}'",
        IFormattable f => $"'{f.ToString(null, CultureInfo.InvariantCulture)}'",
        _ => "'" + (p.ToString() ?? "").Replace("'", "''") + "'",
    };

    public static string Montar(string sql, object?[] ps)
    {
        for (var i = ps.Length; i >= 1; i--) sql = Regex.Replace(sql, $@"\${i}(?!\d)", _ => Literal(ps[i - 1]));
        return sql;
    }

    private async Task<string> Psql(string script)
    {
        var info = new ProcessStartInfo("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-d", url, "-f", "-"])
        { RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardInputEncoding = new UTF8Encoding(false), StandardOutputEncoding = Encoding.UTF8 };
        using var p = Process.Start(info)!;
        await p.StandardInput.WriteAsync(script); p.StandardInput.Close();
        var saida = await p.StandardOutput.ReadToEndAsync(); var erro = await p.StandardError.ReadToEndAsync();
        await p.WaitForExitAsync();
        if (p.ExitCode != 0) throw new InvalidOperationException(erro.Trim());
        return saida;
    }

    private static object? Valor(JsonElement e) => e.ValueKind switch
    {
        JsonValueKind.Null => null,
        JsonValueKind.String => DateTime.TryParseExact(e.GetString(), ["yyyy-MM-dd'T'HH:mm:ss.FFFFFFzzz", "yyyy-MM-dd'T'HH:mm:sszzz"], CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out var dt) ? dt : e.GetString(),
        JsonValueKind.Number => e.TryGetInt64(out var l) ? l : e.GetDecimal(),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        _ => e.GetRawText(),
    };

    public async Task<List<Dictionary<string, object?>>> Consultar(string sql, params object?[] parametros)
    {
        var q = Montar(sql.Trim().TrimEnd(';'), parametros);
        string envolvido;
        if (Regex.IsMatch(q, @"^\s*select\b", RegexOptions.IgnoreCase)) envolvido = $"select coalesce(json_agg(t), '[]'::json) from ({q}) t;";
        else if (Regex.IsMatch(q, @"\breturning\b", RegexOptions.IgnoreCase)) envolvido = $"with t as ({q}) select coalesce(json_agg(t), '[]'::json) from t;";
        else { await Psql(q + ";"); return []; }
        var txt = (await Psql(envolvido)).Trim();
        using var doc = JsonDocument.Parse(txt == "" ? "[]" : txt);
        return doc.RootElement.EnumerateArray().Select(l => l.EnumerateObject().ToDictionary(p => p.Name.ToLowerInvariant(), p => p.Value.ValueKind == JsonValueKind.Object || p.Value.ValueKind == JsonValueKind.Array ? p.Value.GetRawText() : Valor(p.Value))).ToList();
    }

    public async Task<long?> InserirEvento(string sala, string uid, string tipo, string dadosJson, string? autor)
    {
        var r = await Consultar("insert into plataforma.eventos (sala, uid, tipo, dados, autor) values ($1, $2, $3, $4::jsonb, $5) on conflict (uid) do nothing returning id", sala, uid, tipo, dadosJson, autor);
        return r.Count == 0 ? null : Convert.ToInt64(r[0]["id"]);
    }

    public Task ExecutarScript(string sql) => Psql(sql);

    public async Task Transacao(Func<Func<string, object?[], Task>, Task> corpo)
    {
        var sb = new StringBuilder("begin;\n");
        await corpo((sql, ps) => { sb.Append(Montar(sql, ps)).Append(";\n"); return Task.CompletedTask; });
        sb.Append("commit;\n");
        await Psql(sb.ToString());
    }
}
#endif
