// Acesso ao banco da plataforma (PostgreSQL). Parâmetros posicionais $1, $2... como no SQL do projeto.
// Cada linha volta como dicionário com as colunas em minúsculas.
namespace ConsigazComissoes.Dados;

public interface IBanco
{
    Task<List<Dictionary<string, object?>>> Consultar(string sql, params object?[] parametros);
    Task<long?> InserirEvento(string sala, string uid, string tipo, string dadosJson, string? autor);
    Task ExecutarScript(string sql);
    /// <summary>Executa vários comandos numa transação (carga automática).</summary>
    Task Transacao(Func<Func<string, object?[], Task>, Task> corpo);
}

#if !SEM_PACOTES
public sealed class BancoPostgres : IBanco, IAsyncDisposable
{
    private readonly Npgsql.NpgsqlDataSource _fonte;

    public BancoPostgres(string url)
    {
        var b = new Npgsql.NpgsqlDataSourceBuilder(ConverterUrl(url));
        _fonte = b.Build();
    }

    /// <summary>Aceita "postgres://usuario:senha@host:porta/banco" ou a forma do Npgsql ("Host=...;Database=...").</summary>
    public static string ConverterUrl(string url)
    {
        if (!url.StartsWith("postgres://") && !url.StartsWith("postgresql://")) return url;
        var u = new Uri(url);
        var info = u.UserInfo.Split(':', 2);
        var cs = new Npgsql.NpgsqlConnectionStringBuilder
        {
            Host = u.Host, Port = u.Port > 0 ? u.Port : 5432, Database = u.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(info[0]), Password = info.Length > 1 ? Uri.UnescapeDataString(info[1]) : null,
            MaxPoolSize = 10,
        };
        var q = System.Web.HttpUtility.ParseQueryString(u.Query);
        if (q["sslmode"] is { } ssl && Enum.TryParse<Npgsql.SslMode>(ssl, true, out var modo)) cs.SslMode = modo;
        return cs.ConnectionString;
    }

    /// <summary>Parâmetros simples vão como texto de tipo "desconhecido": o PostgreSQL converte para o tipo da coluna
    /// (data, número, booleano), como fazia a versão anterior. Listas (para "= any($1)") vão como array de texto.</summary>
    private static void Ligar(Npgsql.NpgsqlCommand cmd, object?[] ps)
    {
        foreach (var p in ps)
            cmd.Parameters.Add(p switch
            {
                null => new Npgsql.NpgsqlParameter { Value = DBNull.Value, NpgsqlDbType = NpgsqlTypes.NpgsqlDbType.Unknown },
                string[] a => new Npgsql.NpgsqlParameter { Value = a, NpgsqlDbType = NpgsqlTypes.NpgsqlDbType.Array | NpgsqlTypes.NpgsqlDbType.Text },
                _ => new Npgsql.NpgsqlParameter { Value = Texto(p), NpgsqlDbType = NpgsqlTypes.NpgsqlDbType.Unknown },
            });
    }

    private static string Texto(object p) => p switch
    {
        bool b => b ? "true" : "false",
        DateTime d => d.ToString("yyyy-MM-dd'T'HH:mm:ss.fff", System.Globalization.CultureInfo.InvariantCulture),
        double d => d.ToString("R", System.Globalization.CultureInfo.InvariantCulture),
        IFormattable f => f.ToString(null, System.Globalization.CultureInfo.InvariantCulture),
        _ => p.ToString() ?? "",
    };

    private static async Task<List<Dictionary<string, object?>>> Ler(Npgsql.NpgsqlCommand cmd)
    {
        var lista = new List<Dictionary<string, object?>>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            var linha = new Dictionary<string, object?>(StringComparer.Ordinal);
            for (var i = 0; i < r.FieldCount; i++) linha[r.GetName(i).ToLowerInvariant()] = r.IsDBNull(i) ? null : r.GetValue(i);
            lista.Add(linha);
        }
        return lista;
    }

    public async Task<List<Dictionary<string, object?>>> Consultar(string sql, params object?[] parametros)
    {
        await using var cmd = _fonte.CreateCommand(sql);
        Ligar(cmd, parametros);
        return await Ler(cmd);
    }

    public async Task<long?> InserirEvento(string sala, string uid, string tipo, string dadosJson, string? autor)
    {
        await using var cmd = _fonte.CreateCommand(
            "insert into plataforma.eventos (sala, uid, tipo, dados, autor) values ($1, $2, $3, $4::jsonb, $5) on conflict (uid) do nothing returning id");
        Ligar(cmd, [sala, uid, tipo, dadosJson, autor]);
        var r = await cmd.ExecuteScalarAsync();
        return r is null or DBNull ? null : Convert.ToInt64(r);
    }

    public async Task ExecutarScript(string sql)
    {
        await using var cmd = _fonte.CreateCommand(sql);
        await cmd.ExecuteNonQueryAsync();
    }

    public async Task Transacao(Func<Func<string, object?[], Task>, Task> corpo)
    {
        await using var con = await _fonte.OpenConnectionAsync();
        await using var tx = await con.BeginTransactionAsync();
        try
        {
            await corpo(async (sql, ps) =>
            {
                await using var cmd = new Npgsql.NpgsqlCommand(sql, con, tx);
                Ligar(cmd, ps);
                await cmd.ExecuteNonQueryAsync();
            });
            await tx.CommitAsync();
        }
        catch { await tx.RollbackAsync(); throw; }
    }

    public ValueTask DisposeAsync() => _fonte.DisposeAsync();
}
#endif
