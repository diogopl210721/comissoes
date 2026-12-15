// De onde vêm as linhas do Datasul. Toda fonte responde à mesma pergunta: Consultar(consulta) -> linhas.
// Trocar ODBC por API da TI é trocar a fonte (variável DATASUL_FONTE); a conversão e o cálculo não mudam.
//   odbc    conexão direta somente leitura (DATASUL_ODBC_MGCAD / _EMS2ESP / _EMS2MOV), driver OpenEdge instalado pela TI
//   api     API de integração da TI (DATASUL_API_URL + DATASUL_API_TOKEN): recebe {nome, banco, sql} e devolve as linhas em JSON
//   arquivo pasta com um JSON por consulta (homologação e testes)
using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConsigazComissoes.Carga;

public interface IFonteDatasul
{
    Task<List<Dictionary<string, object?>>> Consultar(Consulta q);
}

public static class Fontes
{
    /// <summary>Fonte configurada nas variáveis de ambiente, ou null quando o Datasul ainda não foi ligado.</summary>
    public static IFonteDatasul? DoAmbiente(IHttpClientFactory? http = null)
    {
        var tipo = (Configuracao.Env("DATASUL_FONTE") ?? (Configuracao.Env("DATASUL_API_URL") is not null ? "api" : "odbc")).ToLowerInvariant();
        return tipo switch
        {
            "api" when Configuracao.Env("DATASUL_API_URL") is { } url => new FonteApi(url, Configuracao.Env("DATASUL_API_TOKEN"), http),
            "arquivo" when Configuracao.Env("DATASUL_PASTA") is { } pasta => new FonteArquivo(pasta),
#if !SEM_PACOTES
            "odbc" when new[] { "MGCAD", "EMS2ESP", "EMS2MOV" }.All(b => Configuracao.Env($"DATASUL_ODBC_{b}") is not null) => new FonteOdbc(),
#endif
            _ => null,
        };
    }

    /// <summary>Converte um valor JSON no tipo que a conversão espera (texto, número, nulo).</summary>
    public static object? DoJson(JsonElement e) => e.ValueKind switch
    {
        JsonValueKind.String => e.GetString(),
        JsonValueKind.Number => e.TryGetInt64(out var l) ? l : e.GetDouble(),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        JsonValueKind.Null or JsonValueKind.Undefined => null,
        _ => e.GetRawText(),
    };

    public static List<Dictionary<string, object?>> LinhasDoJson(JsonElement raiz)
    {
        // Aceita uma lista de linhas, ou { "linhas": [...] } / { "rows": [...] } / { "dados": [...] }
        var lista = raiz.ValueKind == JsonValueKind.Array ? raiz
            : new[] { "linhas", "rows", "dados", "data" }.Select(k => raiz.TryGetProperty(k, out var v) ? v : default).FirstOrDefault(v => v.ValueKind == JsonValueKind.Array);
        if (lista.ValueKind != JsonValueKind.Array) throw new InvalidOperationException("A resposta não trouxe uma lista de linhas");
        return lista.EnumerateArray().Select(l => l.EnumerateObject().ToDictionary(p => p.Name, p => DoJson(p.Value))).ToList();
    }
}

/// <summary>Pasta com um JSON por consulta (nome da consulta.json). Para homologação e testes.</summary>
public sealed class FonteArquivo(string pasta) : IFonteDatasul
{
    public Task<List<Dictionary<string, object?>>> Consultar(Consulta q)
    {
        var arq = Path.Combine(pasta, $"{q.Nome}.json");
        if (!File.Exists(arq)) return Task.FromResult(new List<Dictionary<string, object?>>());
        using var doc = JsonDocument.Parse(File.ReadAllText(arq));
        return Task.FromResult(Fontes.LinhasDoJson(doc.RootElement));
    }
}

/// <summary>API de integração da TI. Contrato provisório (ajustado quando a TI publicar a especificação):
/// POST {DATASUL_API_URL} com {"nome","banco","sql"} e cabeçalho Authorization: Bearer {DATASUL_API_TOKEN}; resposta = lista de linhas.</summary>
public sealed class FonteApi(string url, string? token, IHttpClientFactory? http) : IFonteDatasul
{
    public async Task<List<Dictionary<string, object?>>> Consultar(Consulta q)
    {
        if (!q.Sql.TrimStart().StartsWith("SELECT", StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("Somente SELECT é permitido");
        var cli = http?.CreateClient("datasul") ?? new HttpClient();
        cli.Timeout = TimeSpan.FromMinutes(5);
        using var pedido = new HttpRequestMessage(HttpMethod.Post, url) { Content = JsonContent.Create(new { nome = q.Nome, banco = q.Banco, sql = q.Sql }) };
        if (token is not null) pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var resp = await cli.SendAsync(pedido);
        var texto = await resp.Content.ReadAsStringAsync();
        if (!resp.IsSuccessStatusCode) throw new InvalidOperationException($"API do Datasul respondeu {(int)resp.StatusCode} em {q.Nome}: {texto[..Math.Min(200, texto.Length)]}");
        using var doc = JsonDocument.Parse(texto);
        return Fontes.LinhasDoJson(doc.RootElement);
    }
}

#if !SEM_PACOTES
/// <summary>ODBC do OpenEdge (driver Progress/DataDirect instalado pela TI). Uma variável por banco lógico, com usuário só de leitura:
/// DATASUL_ODBC_MGCAD, DATASUL_ODBC_EMS2ESP, DATASUL_ODBC_EMS2MOV (ex.: "DSN=datasul_mgcad;UID=leitura;PWD=..."). Nunca grave isso no projeto.</summary>
public sealed class FonteOdbc : IFonteDatasul
{
    public async Task<List<Dictionary<string, object?>>> Consultar(Consulta q)
    {
        var cs = Configuracao.Env($"DATASUL_ODBC_{q.Banco.ToUpperInvariant()}") ?? throw new InvalidOperationException($"Falta a variável DATASUL_ODBC_{q.Banco.ToUpperInvariant()}");
        if (!q.Sql.TrimStart().StartsWith("SELECT", StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("Somente SELECT é permitido");
        await using var con = new System.Data.Odbc.OdbcConnection(cs);
        await con.OpenAsync();
        await using var cmd = new System.Data.Odbc.OdbcCommand(q.Sql, con) { CommandTimeout = 600 };
        await using var r = await cmd.ExecuteReaderAsync();
        var lista = new List<Dictionary<string, object?>>();
        while (await r.ReadAsync())
        {
            var linha = new Dictionary<string, object?>();
            for (var i = 0; i < r.FieldCount; i++)
                linha[r.GetName(i)] = r.IsDBNull(i) ? null : r.GetValue(i) switch
                {
                    DateTime d => d.TimeOfDay == TimeSpan.Zero ? d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : d.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                    var v => v,
                };
            lista.Add(linha);
        }
        return lista;
    }
}
#endif
