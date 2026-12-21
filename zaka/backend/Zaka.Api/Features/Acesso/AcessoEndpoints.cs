// Entrar e sair: login local (plataforma.usuarios), cabeçalho do SSO do proxy da TI e conta Microsoft (Entra ID).
using System.Text.Json.Nodes;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Acesso;

internal static class AcessoEndpoints
{
    private static string Corta(string? s, int n) => s is null ? "" : s.Length > n ? s[..n] : s;
    private static string TextoDe(JsonObject? c, string k) => c?[k] is JsonValue v ? v.ToString() : "";

    internal static void MapAcesso(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/acesso");

        g.MapPost("/login", async (HttpContext ctx, JsonObject? corpo, Comum comum, Configuracao cfg, IBanco banco, Plataforma plataforma, LimiteLogin limite, Sessao sessao) =>
        {
            string? matricula = null;
            var sso = cfg.CabecalhoSso != "" && comum.ViaProxySso(ctx) ? ctx.Request.Headers[cfg.CabecalhoSso].ToString() : "";
            if (sso != "") matricula = await plataforma.MatriculaPorEmail(sso);
            else
            {
                var u = Corta(TextoDe(corpo, "usuario").Trim().ToLowerInvariant(), 120);
                var senha = Corta(TextoDe(corpo, "senha"), 200);
                string[] chaves = [$"ip:{comum.Ip(ctx)}", $"u:{u}"];
                if (chaves.Any(limite.Bloqueado)) return Comum.Erro(429, "Muitas tentativas. Aguarde 15 minutos e tente de novo.");
                var r = await banco.Consultar("select u.matricula, u.senha_hash from plataforma.usuarios u where lower(u.login) = $1 or u.matricula = $1", u);
                var hash = r.Count > 0 ? (string?)r[0]["senha_hash"] : null;
                if (Senha.Conferir(senha, hash)) matricula = (string?)r[0]["matricula"];
                else foreach (var ch in chaves) limite.Falhou(ch);
                if (matricula is not null) limite.Limpar($"u:{u}");
            }
            if (matricula is null) return Comum.Erro(401, "Usuário ou senha inválidos");
            var p = await plataforma.Profissional(matricula);
            if (p is null) return Comum.Erro(403, "Usuário sem cadastro na plataforma");
            if (Plataforma.Desligado(p)) return Comum.Erro(403, "Usuário desligado: acesso bloqueado");
            sessao.Gravar(ctx, matricula);
            return Results.Ok(new { profId = matricula });
        }).WithName("Entrar");

        g.MapPost("/sair", (HttpContext ctx, Sessao sessao) => { sessao.Apagar(ctx); return Results.Ok(new { ok = true }); }).WithName("Sair");

        g.MapGet("/eu", async (HttpRequest req, Comum comum) =>
        {
            var quem = await comum.Carregar(comum.Sessao(req));
            return quem is null ? Comum.Erro(401, "Sem sessão") : Results.Ok(new { profId = quem.Id });
        }).WithName("QuemSouEu");

        g.MapGet("/microsoft", (HttpContext ctx, Configuracao cfg) =>
        {
            if (!LoginMicrosoft.Ativo) return Comum.Erro(404, "Login Microsoft não configurado");
            var (destino, state, nonce) = LoginMicrosoft.Inicio();
            ctx.Response.Cookies.Append("cgp_ms", $"{state}.{nonce}", new CookieOptions { HttpOnly = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = TimeSpan.FromMinutes(10), Secure = cfg.EhHttps(ctx.Request) });
            return Results.Redirect(destino);
        }).WithName("EntrarMicrosoft");

        g.MapGet("/microsoft/retorno", async (HttpContext ctx, Configuracao cfg, Plataforma plataforma, LoginMicrosoft microsoft, Sessao sessao, ILogger<Comum> log) =>
        {
            IResult Volta(string erro) { ctx.Response.Cookies.Delete("cgp_ms", new CookieOptions { Path = "/" }); return Results.Redirect($"{cfg.UrlPublica}/?erro={Uri.EscapeDataString(erro)}"); }
            try
            {
                var partes = (ctx.Request.Cookies["cgp_ms"] ?? "").Split('.');
                var q = ctx.Request.Query;
                // mensagem fixa: o texto que veio no endereço não aparece na tela
                if (q["error"].ToString() != "") { log.LogInformation("Login Microsoft recusado: {Erro}", Corta(q["error_description"].ToString(), 300)); return Volta("Login cancelado ou recusado pela Microsoft"); }
                if (partes.Length < 2 || partes[0] == "" || partes[0] != q["state"].ToString()) return Volta("Login expirado: tente de novo");
                var email = await microsoft.Concluir(q["code"].ToString(), partes[1]);
                var matricula = await plataforma.MatriculaPorEmail(email);
                if (matricula is null) { log.LogInformation("Login Microsoft sem cadastro: {Email}", email); return Volta("Seu e-mail não está no cadastro da plataforma. Procure o administrador."); }
                if (Plataforma.Desligado(await plataforma.Profissional(matricula))) return Volta("Usuário desligado: acesso bloqueado");
                sessao.Gravar(ctx, matricula);
                ctx.Response.Cookies.Delete("cgp_ms", new CookieOptions { Path = "/" });
                return Results.Redirect($"{cfg.UrlPublica}/");
            }
            catch (Exception ex) when (ex is InvalidOperationException or HttpRequestException or System.Text.Json.JsonException or FormatException)
            {
                log.LogError(ex, "login microsoft");
                return Volta("Não foi possível concluir o login Microsoft. Tente de novo.");
            }
        }).WithName("RetornoMicrosoft");
    }
}
