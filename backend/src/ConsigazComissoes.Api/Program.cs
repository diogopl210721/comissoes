// Consigaz Comissões · backend .NET 9
// Entrega o site (frontend Next.js já gerado, pasta PASTA_SITE) e a API que ele consome:
//   GET  /api/saude                 situação do servidor e do banco
//   POST /api/login                 login local (plataforma.usuarios) ou pelo cabeçalho do SSO do proxy da TI
//   GET  /api/entrar/microsoft      login com a conta Microsoft (Entra ID)
//   GET  /api/eu                    quem está logado
//   POST /api/sair                  encerra a sessão
//   GET  /api/dataset               dados de entrada, já filtrados pelo perfil de quem pede
//   GET  /api/eventos?sala&desde    aprovações, ajustes, contestações e auditoria a partir de um id
//   POST /api/eventos               grava um evento (permissão conferida no servidor)
//   GET  /api/diagnostico, /api/cargas   (administrador) situação das tabelas ligadas e da carga automática
// Tudo em /api exige sessão, menos /saude, /login, /eu, /sair e o login Microsoft.
// Comandos: "usuario <matricula> <login> <senha>", "carga [--mes AAAA-MM] [--simular]", "carga-licitacao --arquivo x.xlsx [--simular]".
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using ConsigazComissoes;
using ConsigazComissoes.Carga;
using ConsigazComissoes.Dados;
using ConsigazComissoes.Regras;
using ConsigazComissoes.Seguranca;

var cfg = new Configuracao();
if (args.Length > 0 && await Ferramentas.Executar(args, cfg)) return;

var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, WebRootPath = Directory.Exists(cfg.PastaSite) ? cfg.PastaSite : null });
builder.WebHost.UseUrls($"http://0.0.0.0:{cfg.Porta}");
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 1_000_000);
builder.Services.AddSingleton(cfg);
builder.Services.AddSingleton<IBanco>(_ => Ferramentas.CriarBanco(cfg));
builder.Services.AddSingleton<Dataset>();
builder.Services.AddSingleton<Plataforma>();
builder.Services.AddSingleton<Sessao>();
builder.Services.AddSingleton<LimiteLogin>();
builder.Services.AddSingleton<ConsigazComissoes.Login.Microsoft>();
builder.Services.AddSingleton<SituacaoCarga>();
builder.Services.AddHttpClient();
builder.Services.AddHostedService<Agendador>();
var app = builder.Build();
var log = app.Logger;
if (cfg.SegredoProvisorio) log.LogWarning("Defina SEGREDO_SESSAO (texto aleatório com 32+ caracteres). Sem ele, as sessões caem a cada reinício.");

// ---------- banco: confere a conexão e cria o que faltar das tabelas da plataforma ----------
var banco = app.Services.GetRequiredService<IBanco>();
try { await banco.Consultar("select 1 as ok"); }
catch (Exception e) { log.LogCritical("Não foi possível conectar ao banco: {Erro}", e.Message); Environment.Exit(1); }
await Ferramentas.PrepararBanco(banco, cfg, log);

var plataforma = app.Services.GetRequiredService<Plataforma>();
var sessao = app.Services.GetRequiredService<Sessao>();
var limite = app.Services.GetRequiredService<LimiteLogin>();
var microsoft = app.Services.GetRequiredService<ConsigazComissoes.Login.Microsoft>();
var situacao = app.Services.GetRequiredService<SituacaoCarga>();

// ---------- cabeçalhos de segurança ----------
const string CspApi = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
// Página do site: só carrega o que vem do próprio servidor.
const string CspSite = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://login.microsoftonline.com";
app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff"; h["X-Frame-Options"] = "DENY"; h["Referrer-Policy"] = "same-origin";
    h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    h["Content-Security-Policy"] = ctx.Request.Path.StartsWithSegments("/api") ? CspApi : CspSite;
    if (cfg.EhHttps(ctx.Request)) h["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
    await next();
});

// ---------- utilidades ----------
var opJson = new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
Task Json(HttpContext ctx, int cod, object obj)
{
    ctx.Response.StatusCode = cod;
    ctx.Response.ContentType = "application/json; charset=utf-8";
    ctx.Response.Headers.CacheControl = "no-store";
    return ctx.Response.WriteAsync(obj is JsonNode n ? Dataset.Json(n) : JsonSerializer.Serialize(obj, opJson));
}
async Task<JsonObject> Corpo(HttpContext ctx)
{
    using var leitor = new StreamReader(ctx.Request.Body);
    var t = await leitor.ReadToEndAsync();
    if (t.Length > 1_000_000) throw new ErroPedido("Pedido grande demais");
    if (string.IsNullOrWhiteSpace(t)) return new JsonObject();
    try { return JsonNode.Parse(t) as JsonObject ?? new JsonObject(); } catch (JsonException) { throw new ErroPedido("JSON inválido"); }
}
// X-Forwarded-For só vale vindo do proxy da TI (senão qualquer um troca de "IP" a cada tentativa de senha).
string Ip(HttpContext ctx)
{
    var remoto = ctx.Connection.RemoteIpAddress?.ToString() ?? "";
    return cfg.ProxiesSso.Contains(remoto) && ctx.Request.Headers["X-Forwarded-For"].ToString().Split(',')[^1].Trim() is { Length: > 0 } f ? f : remoto;
}
// O cabeçalho do SSO só vale vindo do proxy da TI (IIS/Nginx/ALB). Direto da internet, qualquer um o forjaria.
bool ViaProxySso(HttpContext ctx) =>
    cfg.ProxiesSso.Contains(ctx.Connection.RemoteIpAddress?.ToString() ?? "") &&
    (cfg.SegredoProxySso is null || System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(
        System.Text.Encoding.UTF8.GetBytes(ctx.Request.Headers["X-Proxy-Token"].ToString()), System.Text.Encoding.UTF8.GetBytes(cfg.SegredoProxySso)));
// Proteção contra requisição forjada (CSRF): POST só com JSON e, quando o navegador informa a origem, da mesma origem do site.
bool OrigemOk(HttpRequest req)
{
    if (!global::Microsoft.Net.Http.Headers.MediaTypeHeaderValue.TryParse(req.ContentType, out var tipo) || !tipo.MediaType.Equals("application/json", StringComparison.OrdinalIgnoreCase)) return false;
    var origem = req.Headers.Origin.ToString();
    // Sem Origin: só aceita se o navegador disser que é do próprio site (ou se não for navegador)
    if (origem == "") return req.Headers["Sec-Fetch-Site"].ToString() is "" or "same-origin" or "none";
    if (!Uri.TryCreate(origem, UriKind.Absolute, out var o)) return false;
    var host = o.IsDefaultPort ? o.Host : $"{o.Host}:{o.Port}";
    var publico = Uri.TryCreate(cfg.UrlPublica, UriKind.Absolute, out var p) ? (p.IsDefaultPort ? p.Host : $"{p.Host}:{p.Port}") : "";
    var hostProxy = cfg.ProxiesSso.Contains(req.HttpContext.Connection.RemoteIpAddress?.ToString() ?? "") ? req.Headers["X-Forwarded-Host"].ToString() : "";
    return host == req.Host.Value || (hostProxy != "" && host == hostProxy) || (publico != "" && host == publico);
}
var publicas = new HashSet<string> { "/api/saude", "/api/login", "/api/entrar/microsoft", "/api/entrar/microsoft/retorno", "/api/sair", "/api/eu" };
var tipoValido = new Regex("^[A-Za-z]{1,40}$");
var reFoto = new Regex(@"^/api/cargas/(\d+)$");
string Corta(string? s, int n) => s is null ? "" : s.Length > n ? s[..n] : s;
(DateTime em, int ms) saude = (DateTime.MinValue, 0);
var eventosPorPessoa = new System.Collections.Concurrent.ConcurrentDictionary<string, (DateTime ini, int n)>();
// Sala de produção para todos; outras salas (homologação, testes) só o administrador.
string SalaPermitida(string pedida, bool adm) => adm && System.Text.RegularExpressions.Regex.IsMatch(pedida, "^[a-z0-9-]{1,30}$") ? pedida : "producao";

app.Use(async (ctx, next) =>
{
    var caminho = ctx.Request.Path.Value ?? "/";
    var iApi = caminho.IndexOf("/api/", StringComparison.Ordinal);
    if (iApi < 0) { await next(); return; }
    var p = caminho[iApi..];
    var metodo = ctx.Request.Method;
    try
    {
        if (p == "/api/saude")
        {
            // pública: consulta o banco no máximo a cada 10 s (não serve para sobrecarregar o banco)
            if (DateTime.UtcNow - saude.em > TimeSpan.FromSeconds(10))
            {
                var t0 = DateTime.UtcNow; await banco.Consultar("select 1 as ok");
                saude = (DateTime.UtcNow, (int)(DateTime.UtcNow - t0).TotalMilliseconds);
            }
            await Json(ctx, 200, new { ok = true, banco = "PostgreSQL", msBanco = saude.ms, versao = "2.1.0" }); return;
        }
        if (metodo == "POST" && !OrigemOk(ctx.Request)) { await Json(ctx, 403, new { erro = "Pedido recusado" }); return; }
        var quemId = sessao.Ler(ctx.Request);
        var protegida = !publicas.Contains(p);
        if (protegida && quemId is null) { await Json(ctx, 401, new { erro = "Sessão expirada: entre de novo" }); return; }
        var quem = protegida ? await plataforma.Profissional(quemId) : null;
        if (protegida && (quem is null || Plataforma.Desligado(quem))) { await Json(ctx, 403, new { erro = "Acesso bloqueado" }); return; }
        var adm = Escopo.Txt(quem, "cargo") == "admin";
        ctx.Items["adm"] = adm;

        if (p == "/api/dataset" && metodo == "GET") { await Json(ctx, 200, (JsonNode?)Escopo.Dataset(await plataforma.Atual(), quem) ?? JsonValue.Create((string?)null)!); return; }
        if (p == "/api/cargas" && metodo == "GET")
        {
            if (!adm) { await Json(ctx, 200, Array.Empty<object>()); return; }
            var l = await banco.Consultar("select id, hash, linhas, lida_em from plataforma.cargas order by id desc limit 100");
            await Json(ctx, 200, l.Select(r => new { id = Convert.ToInt64(r["id"]), hash = r["hash"], linhas = r["linhas"], lida_em = r["lida_em"] })); return;
        }
        var mFoto = reFoto.Match(p);
        if (mFoto.Success && metodo == "GET")
        {
            if (!adm) { await Json(ctx, 403, new { erro = "Somente o administrador" }); return; }
            if (!long.TryParse(mFoto.Groups[1].Value, out var idFoto)) { await Json(ctx, 404, new { erro = "Carga não encontrada" }); return; }
            var r = await banco.Consultar("select dados from plataforma.cargas where id = $1", idFoto);
            if (r.Count == 0) { await Json(ctx, 404, new { erro = "Carga não encontrada" }); return; }
            ctx.Response.ContentType = "application/json; charset=utf-8"; ctx.Response.Headers.CacheControl = "no-store";
            await ctx.Response.WriteAsync((string)r[0]["dados"]!); return;
        }
        if (p == "/api/eventos" && metodo == "GET")
        {
            var sala = SalaPermitida(ctx.Request.Query["sala"].ToString(), adm);
            var desde = long.TryParse(ctx.Request.Query["desde"], out var dd) && dd > 0 ? dd : 0;
            var linhas = await banco.Consultar("select id, uid, criado_em, tipo, dados, autor from plataforma.eventos where sala = $1 and id > $2 order by id", sala, desde);
            var evs = linhas.Select(r => new JsonObject
            {
                ["id"] = Convert.ToInt64(r["id"]), ["uid"] = (string?)r["uid"],
                ["ts"] = (r["criado_em"] is DateTime dt ? dt.ToUniversalTime() : DateTime.UtcNow).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'"),
                ["tipo"] = (string?)r["tipo"], ["dados"] = r["dados"] is string js ? JsonNode.Parse(js) : null, ["autor"] = (string?)r["autor"],
            }).ToList();
            var dsEu = Escopo.Dataset(await plataforma.Atual(), quem);
            var equipesEu = dsEu is null ? null : Escopo.Lista(dsEu, "equipes").Select(e => Escopo.Txt(e, "id")).OfType<string>().ToHashSet();
            await Json(ctx, 200, new JsonArray(Escopo.Eventos(evs, quem, equipesEu).Select(x => (JsonNode)x).ToArray())); return;
        }
        if (p == "/api/eventos" && metodo == "POST")
        {
            var e = await Corpo(ctx);
            var uid = e["uid"] is JsonValue u ? u.ToString() : null;
            var tipo = e["tipo"] is JsonValue tv && tv.TryGetValue<string>(out var ts) ? ts : null;
            if (string.IsNullOrEmpty(uid) || uid == "false" || uid == "0" || tipo is null || !tipoValido.IsMatch(tipo)) { await Json(ctx, 400, new { erro = "Evento inválido" }); return; }
            if (e["dados"] is not null and not JsonObject) { await Json(ctx, 400, new { erro = "Evento inválido" }); return; }
            var dados = e["dados"] as JsonObject;
            if (dados is not null && Dataset.Json(dados).Length > 20_000) { await Json(ctx, 400, new { erro = "Evento grande demais" }); return; }
            // no máximo 60 eventos por minuto por pessoa (uma tela normal grava poucos)
            var agora = DateTime.UtcNow; var idQuem = Escopo.Txt(quem, "id") ?? "";
            var cont = eventosPorPessoa.AddOrUpdate(idQuem, _ => (agora, 1), (_, t) => agora - t.ini > TimeSpan.FromMinutes(1) ? (agora, 1) : (t.ini, t.n + 1));
            if (cont.n > 60) { await Json(ctx, 429, new { erro = "Muitas ações em pouco tempo. Aguarde um minuto." }); return; }
            async Task<string?> DonoDaContestacao(string? uidC)
            {
                if (uidC is null) return null;
                var l = await banco.Consultar("select dados from plataforma.eventos where uid = $1 and tipo = 'contestar'", uidC);
                return l.Count > 0 && l[0]["dados"] is string j && JsonNode.Parse(j)?["profId"] is JsonNode pn ? (pn is JsonValue pv && pv.TryGetValue<string>(out var ps) ? ps : pn.ToJsonString()) : null;
            }
            var donoC = tipo == "responderContestacao" ? await DonoDaContestacao(dados?["id"] is JsonValue iv ? iv.ToString() : null) : null;
            var recusa = Permissoes.Autorizar(tipo, dados, quem, await plataforma.Atual(), _ => donoC);
            if (recusa is not null) { await Json(ctx, 403, new { erro = recusa }); return; }
            var salaEv = SalaPermitida(e["sala"] is JsonValue sv ? sv.ToString() : "", adm);
            var id = await banco.InserirEvento(salaEv, Corta(uid, 60), tipo, Dataset.Json(Permissoes.CarimbarAutor(tipo, dados, quem!)), Escopo.Txt(quem, "id"));
            await Json(ctx, 201, new { id }); return;
        }
        if (p == "/api/login" && metodo == "POST")
        {
            string? matricula = null;
            var sso = cfg.CabecalhoSso != "" && ViaProxySso(ctx) ? ctx.Request.Headers[cfg.CabecalhoSso].ToString() : "";
            if (sso != "") matricula = await plataforma.MatriculaPorEmail(sso);
            else
            {
                var c = await Corpo(ctx);
                var u = Corta((c["usuario"] is JsonValue uv ? uv.ToString() : "").Trim().ToLowerInvariant(), 120);
                var senha = Corta(c["senha"] is JsonValue sv2 ? sv2.ToString() : "", 200);
                string[] chaves = [$"ip:{Ip(ctx)}", $"u:{u}"];
                if (chaves.Any(limite.Bloqueado)) { await Json(ctx, 429, new { erro = "Muitas tentativas. Aguarde 15 minutos e tente de novo." }); return; }
                var r = await banco.Consultar("select u.matricula, u.senha_hash from plataforma.usuarios u where lower(u.login) = $1 or u.matricula = $1", u);
                var hash = r.Count > 0 ? (string?)r[0]["senha_hash"] : null;
                if (Senha.Conferir(senha, hash)) matricula = (string?)r[0]["matricula"];
                else foreach (var ch in chaves) limite.Falhou(ch);
                if (matricula is not null) limite.Limpar($"u:{u}");
            }
            if (matricula is null) { await Json(ctx, 401, new { erro = "Usuário ou senha inválidos" }); return; }
            var pLogin = await plataforma.Profissional(matricula);
            if (pLogin is null) { await Json(ctx, 403, new { erro = "Usuário sem cadastro na plataforma" }); return; }
            if (Plataforma.Desligado(pLogin)) { await Json(ctx, 403, new { erro = "Usuário desligado: acesso bloqueado" }); return; }
            sessao.Gravar(ctx, matricula);
            await Json(ctx, 200, new { profId = matricula }); return;
        }
        // ---------- login Microsoft (sem senha) ----------
        if (p == "/api/entrar/microsoft" && metodo == "GET")
        {
            if (!ConsigazComissoes.Login.Microsoft.Ativo) { await Json(ctx, 404, new { erro = "Login Microsoft não configurado" }); return; }
            var (destino, state, nonce) = ConsigazComissoes.Login.Microsoft.Inicio();
            ctx.Response.Cookies.Append("cgp_ms", $"{state}.{nonce}", new CookieOptions { HttpOnly = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = TimeSpan.FromMinutes(10), Secure = cfg.EhHttps(ctx.Request) });
            ctx.Response.Redirect(destino); return;
        }
        if (p == "/api/entrar/microsoft/retorno" && metodo == "GET")
        {
            void Volta(string erro) { ctx.Response.Cookies.Delete("cgp_ms", new CookieOptions { Path = "/" }); ctx.Response.Redirect($"{cfg.UrlPublica}/?erro={Uri.EscapeDataString(erro)}"); }
            try
            {
                var partes = (ctx.Request.Cookies["cgp_ms"] ?? "").Split('.');
                var q = ctx.Request.Query;
                // mensagem fixa: o texto que veio no endereço não aparece na tela (evita mensagem falsa de terceiros)
                if (q["error"].ToString() != "") { log.LogInformation("Login Microsoft recusado: {Erro}", Corta(q["error_description"].ToString(), 300)); Volta("Login cancelado ou recusado pela Microsoft"); return; }
                if (partes.Length < 2 || partes[0] == "" || partes[0] != q["state"].ToString()) { Volta("Login expirado: tente de novo"); return; }
                var email = await microsoft.Concluir(q["code"].ToString(), partes[1]);
                var matricula = await plataforma.MatriculaPorEmail(email);
                if (matricula is null) { log.LogInformation("Login Microsoft sem cadastro: {Email}", email); Volta("Seu e-mail não está no cadastro da plataforma. Procure o administrador."); return; }
                if (Plataforma.Desligado(await plataforma.Profissional(matricula))) { Volta("Usuário desligado: acesso bloqueado"); return; }
                sessao.Gravar(ctx, matricula);
                ctx.Response.Cookies.Delete("cgp_ms", new CookieOptions { Path = "/" });
                ctx.Response.Redirect($"{cfg.UrlPublica}/"); return;
            }
            catch (Exception ex) { log.LogError(ex, "login microsoft"); Volta("Não foi possível concluir o login Microsoft. Tente de novo."); return; }
        }
        if (p == "/api/eu" && metodo == "GET")
        {
            var m = sessao.Ler(ctx.Request);
            var pEu = m is null ? null : await plataforma.Profissional(m);
            if (pEu is not null && !Plataforma.Desligado(pEu)) await Json(ctx, 200, new { profId = m });
            else await Json(ctx, 401, new { erro = "Sem sessão" });
            return;
        }
        if (p == "/api/diagnostico" && metodo == "GET")
        {
            if (!adm) { await Json(ctx, 403, new { erro = "Somente o administrador" }); return; }
            try { await plataforma.Atual(); } catch { /* o diagnóstico mostra o erro */ }
            await Json(ctx, 200, new { banco = "PostgreSQL", ligacao = app.Services.GetRequiredService<Dataset>().UltimoDiagnostico, cargaAutomatica = situacao, microsoft = ConsigazComissoes.Login.Microsoft.Ativo }); return;
        }
        if (p == "/api/sair" && metodo == "POST") { sessao.Apagar(ctx); await Json(ctx, 200, new { ok = true }); return; }
        await Json(ctx, 404, new { erro = "Rota não encontrada" });
    }
    catch (ErroPedido e) { await Json(ctx, 400, new { erro = e.Message }); }
    catch (BadHttpRequestException) { await Json(ctx, 400, new { erro = "Pedido grande demais" }); }
    catch (Exception e)
    {
        log.LogError(e, "{Metodo} {Caminho}", metodo, p);
        await Json(ctx, 500, new { erro = "Erro interno", detalhe = cfg.MostrarErros && ctx.Items["adm"] is true ? e.Message : null });
    }
});

// ---------- site (frontend Next.js gerado) ----------
var configPadrao = new
{
    fonte = "api", apiUrl = "./api", aoVivo = "api", intervaloSegundos = 5, hoje = cfg.DataReferencia,
    modulos = cfg.Modulos, login = ConsigazComissoes.Login.Microsoft.Ativo ? "microsoft" : "api", faixa = cfg.Faixa,
};
if (Directory.Exists(cfg.PastaSite))
{
    app.UseDefaultFiles();
    app.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = c => c.Context.Response.Headers.CacheControl = c.File.Name.EndsWith(".html") ? "no-cache" : "public, max-age=31536000, immutable" });
}
else log.LogWarning("Pasta do site não encontrada ({Pasta}): só a API responde.", cfg.PastaSite);
app.UseRouting(); // depois dos arquivos do site: as rotas abaixo não escondem os arquivos
app.MapGet("/config.json", (HttpContext ctx) =>
{
    var arq = Path.Combine(cfg.PastaSite, "config.json");
    if (File.Exists(arq)) return Results.File(arq, "application/json; charset=utf-8");
    ctx.Response.Headers.CacheControl = "no-store";
    return Results.Json(configPadrao);
});
app.MapFallback((HttpContext ctx) => { ctx.Response.StatusCode = 404; return ctx.Response.WriteAsync("Não encontrado"); });

log.LogInformation("Consigaz Comissões · porta {Porta} · banco PostgreSQL · site em {Site}", cfg.Porta, cfg.PastaSite);
app.Run();

sealed class ErroPedido(string m) : Exception(m);
