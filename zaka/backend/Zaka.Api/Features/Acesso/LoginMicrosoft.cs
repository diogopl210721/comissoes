// Login com a conta Microsoft da empresa (Microsoft Entra ID), sem digitar senha na plataforma.
// OpenID Connect "authorization code": a pessoa entra na tela da Microsoft e volta logada.
// O e-mail corporativo devolvido pela Microsoft acha a pessoa no cadastro do RH.
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Zaka.Api.Features.Acesso;

public sealed class LoginMicrosoft(IHttpClientFactory http)
{
    private static readonly string Autoridade = (Configuracao.Env("MS_AUTORIDADE") ?? "https://login.microsoftonline.com").TrimEnd('/');
    private static readonly string Tenant = Configuracao.Env("MS_TENANT_ID") ?? "";
    private static readonly string Cliente = Configuracao.Env("MS_CLIENT_ID") ?? "";
    private static readonly string Segredo = Configuracao.Env("MS_CLIENT_SECRET") ?? "";
    private static readonly string UrlPublica = (Configuracao.Env("URL_PUBLICA") ?? "").TrimEnd('/');

    // Tenant fixo da Consigaz: "common"/"organizations" aceitariam contas de qualquer empresa.
    public static bool Ativo => Tenant != "" && Tenant is not ("common" or "organizations" or "consumers") && Cliente != "" && Segredo != "" && UrlPublica != "";
    private static string Retorno => $"{UrlPublica}/api/v1/acesso/microsoft/retorno";

    public static (string url, string state, string nonce) Inicio()
    {
        var state = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        var q = new Dictionary<string, string>
        {
            ["client_id"] = Cliente, ["response_type"] = "code", ["redirect_uri"] = Retorno, ["response_mode"] = "query",
            ["scope"] = "openid profile email", ["state"] = state, ["nonce"] = nonce, ["prompt"] = "select_account",
        };
        var qs = string.Join('&', q.Select(kv => $"{Uri.EscapeDataString(kv.Key)}={Uri.EscapeDataString(kv.Value)}"));
        return ($"{Autoridade}/{Tenant}/oauth2/v2.0/authorize?{qs}", state, nonce);
    }

    /// <summary>Troca o código pelo token e devolve o e-mail corporativo da pessoa.</summary>
    public async Task<string> Concluir(string code, string? nonceEsperado)
    {
        using var resp = await http.CreateClient().PostAsync($"{Autoridade}/{Tenant}/oauth2/v2.0/token", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["client_id"] = Cliente, ["client_secret"] = Segredo, ["grant_type"] = "authorization_code", ["code"] = code,
            ["redirect_uri"] = Retorno, ["scope"] = "openid profile email",
        }));
        JsonElement j = default;
        try { j = JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement; } catch (JsonException) { }
        string? Campo(JsonElement e, string k) => e.ValueKind == JsonValueKind.Object && e.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        var idToken = Campo(j, "id_token");
        if (!resp.IsSuccessStatusCode || idToken is null)
            throw new InvalidOperationException(Campo(j, "error_description") ?? Campo(j, "error") ?? $"Microsoft respondeu {(int)resp.StatusCode}");
        // O token veio direto da Microsoft por conexão segura (TLS) com o segredo do aplicativo; conferimos os campos essenciais.
        var parte = idToken.Split('.')[1].Replace('-', '+').Replace('_', '/');
        parte = parte.PadRight(parte.Length + (4 - parte.Length % 4) % 4, '=');
        var c = JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(parte))).RootElement;
        if (Campo(c, "aud") != Cliente) throw new InvalidOperationException("Token emitido para outro aplicativo");
        var tid = Campo(c, "tid");
        if (tid != Tenant) throw new InvalidOperationException("Conta de outra empresa");
        if (Campo(c, "iss") is { } iss && !iss.Contains(Tenant, StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("Emissor do token inesperado");
        if (nonceEsperado is not null && Campo(c, "nonce") != nonceEsperado) throw new InvalidOperationException("Login expirado: tente de novo");
        if (c.TryGetProperty("exp", out var exp) && exp.TryGetInt64(out var e) && e * 1000 < DateTimeOffset.UtcNow.ToUnixTimeMilliseconds())
            throw new InvalidOperationException("Login expirado: tente de novo");
        // preferred_username/upn são do diretório da empresa; o claim "email" pode ser editado pelo usuário (ataque nOAuth).
        var email = (Campo(c, "preferred_username") ?? Campo(c, "upn") ?? "").ToLowerInvariant();
        if (email == "") throw new InvalidOperationException("A Microsoft não informou o e-mail");
        return email;
    }
}
