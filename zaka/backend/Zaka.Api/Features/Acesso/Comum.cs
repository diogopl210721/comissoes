// Peças comuns da API: quem está logado, proteção contra pedido forjado (CSRF), IP real atrás do
// proxy da TI e respostas de erro no formato Problem Details.
using System.Text.Json;
using System.Text.Json.Nodes;
using Zaka.Api.Features.Calculo;
using Zaka.Api.Features.Comissoes;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Acesso;

public sealed class Quem
{
    public required JsonObject Json { get; init; }
    public required Profissional Prof { get; init; }
    public string Id => Prof.Id;
    public string Cargo => Prof.Cargo;
    public bool Adm => Prof.Cargo == "admin";
    /// <summary>Vê os números de todas as equipes (administrador, presidente e gerentes gerais).</summary>
    public bool Gestor => Prof.Cargo is "admin" or "presidente" or "gg";
}

public sealed class Comum(Configuracao cfg, Plataforma plataforma, Sessao sessao)
{
    public const string ChaveQuem = "zaka.quem";

    /// <summary>Rotas que funcionam sem sessão.</summary>
    public static readonly HashSet<string> Publicas = ["/api/v1/status", "/api/v1/acesso/login", "/api/v1/acesso/microsoft", "/api/v1/acesso/microsoft/retorno", "/api/v1/acesso/sair", "/api/v1/acesso/eu"];

    public static IResult Erro(int status, string mensagem) => Results.Problem(detail: mensagem, statusCode: status, title: mensagem);

    public static Quem? DoContexto(HttpContext ctx) => ctx.Items[ChaveQuem] as Quem;

    public async Task<Quem?> Carregar(string? matricula)
    {
        var j = await plataforma.Profissional(matricula);
        if (j is null || Plataforma.Desligado(j)) return null;
        var p = j.Deserialize<Profissional>(MontarEstado.Json);
        return p is null ? null : new Quem { Json = j, Prof = p };
    }

    public string? Sessao(HttpRequest req) => sessao.Ler(req);

    /// <summary>X-Forwarded-For só vale vindo do proxy da TI (senão qualquer um troca de "IP" a cada tentativa de senha).</summary>
    public string Ip(HttpContext ctx)
    {
        var remoto = ctx.Connection.RemoteIpAddress?.ToString() ?? "";
        return cfg.ProxiesSso.Contains(remoto) && ctx.Request.Headers["X-Forwarded-For"].ToString().Split(',')[^1].Trim() is { Length: > 0 } f ? f : remoto;
    }

    /// <summary>O cabeçalho do SSO só vale vindo do proxy da TI; direto da internet qualquer um o forjaria.</summary>
    public bool ViaProxySso(HttpContext ctx) =>
        cfg.ProxiesSso.Contains(ctx.Connection.RemoteIpAddress?.ToString() ?? "") &&
        (cfg.SegredoProxySso is null || System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(
            System.Text.Encoding.UTF8.GetBytes(ctx.Request.Headers["X-Proxy-Token"].ToString()), System.Text.Encoding.UTF8.GetBytes(cfg.SegredoProxySso)));

    /// <summary>Proteção contra pedido forjado: escrita só com JSON e, quando o navegador informa a origem, da origem do site.</summary>
    public bool OrigemOk(HttpRequest req)
    {
        if (!Microsoft.Net.Http.Headers.MediaTypeHeaderValue.TryParse(req.ContentType, out var tipo) || !tipo.MediaType.Equals("application/json", StringComparison.OrdinalIgnoreCase)) return false;
        var origem = req.Headers.Origin.ToString();
        if (origem == "") return req.Headers["Sec-Fetch-Site"].ToString() is "" or "same-origin" or "none";
        if (!Uri.TryCreate(origem, UriKind.Absolute, out var o)) return false;
        var host = o.IsDefaultPort ? o.Host : $"{o.Host}:{o.Port}";
        var publico = Uri.TryCreate(cfg.UrlPublica, UriKind.Absolute, out var p) ? (p.IsDefaultPort ? p.Host : $"{p.Host}:{p.Port}") : "";
        var viaProxy = cfg.ProxiesSso.Contains(req.HttpContext.Connection.RemoteIpAddress?.ToString() ?? "");
        var hostProxy = viaProxy ? req.Headers["X-Forwarded-Host"].ToString() : "";
        return host == req.Host.Value || (hostProxy != "" && host == hostProxy) || (publico != "" && host == publico);
    }

    /// <summary>Filtro de toda a API: sessão obrigatória (menos nas rotas públicas) e escrita só da origem do site.</summary>
    public async Task<IResult?> Proteger(HttpContext ctx)
    {
        var p = ctx.Request.Path.Value ?? "";
        if (HttpMethods.IsPost(ctx.Request.Method) && !OrigemOk(ctx.Request)) return Erro(403, "Pedido recusado");
        if (Publicas.Contains(p)) return null;
        var m = sessao.Ler(ctx.Request);
        if (m is null) return Erro(401, "Sessão expirada: entre de novo");
        var quem = await Carregar(m);
        if (quem is null) return Erro(403, "Acesso bloqueado");
        ctx.Items[ChaveQuem] = quem;
        return null;
    }
}
