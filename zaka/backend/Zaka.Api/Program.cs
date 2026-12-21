// Cálculo de Comissões · API (ASP.NET Core 10, modelo Zaka dotnet-next-v1)
// Tudo em /api/v1 exige sessão, menos status, login, eu, sair e o login Microsoft.
// Comandos: "usuario <matricula> <login> <senha>", "carga [--mes AAAA-MM] [--simular]", "carga-licitacao --arquivo x.xlsx [--simular]".
using Zaka.Api.Features.Acesso;
using Zaka.Api.Features.Carga;
using Zaka.Api.Features.Comissoes;
using Zaka.Api.Features.CustomerExports;
using Zaka.Api.Features.Dados;
using Zaka.Api.Features.Status;

var cfg = new Configuracao();
if (args.Length > 0 && await Ferramentas.Executar(args, cfg)) return;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options =>
{
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 1_000_000);
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.AddAuthorization();
builder.Services.AddResponseCompression(o => o.EnableForHttps = true);
builder.Services.AddHttpClient<CustomerExport>()
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddSingleton(cfg);
builder.Services.AddSingleton<IBanco>(_ => Ferramentas.CriarBanco(cfg));
builder.Services.AddSingleton<Ligacao>();
builder.Services.AddSingleton<Plataforma>();
builder.Services.AddSingleton<Sessao>();
builder.Services.AddSingleton<LimiteLogin>();
builder.Services.AddSingleton<LoginMicrosoft>();
builder.Services.AddSingleton<SituacaoCarga>();
builder.Services.AddSingleton<Comum>();
builder.Services.AddSingleton<ServicoComissoes>();
builder.Services.AddHttpClient();
builder.Services.AddHostedService<Agendador>();

var app = builder.Build();
if (cfg.SegredoProvisorio) app.Logger.LogWarning("Defina SEGREDO_SESSAO (texto aleatório com 32+ caracteres). Sem ele, as sessões caem a cada reinício.");

// Banco: confere a conexão e cria o que faltar das tabelas da plataforma.
var banco = app.Services.GetRequiredService<IBanco>();
await banco.Consultar("select 1 as ok");
await Ferramentas.PrepararBanco(banco, cfg, app.Logger);

// Cabeçalhos de segurança (a API só responde JSON; nada dela roda dentro de outra página).
app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h.XContentTypeOptions = "nosniff"; h.XFrameOptions = "DENY"; h["Referrer-Policy"] = "same-origin";
    h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    h.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";
    h.CacheControl = "no-store";
    if (cfg.EhHttps(ctx.Request)) h.StrictTransportSecurity = "max-age=31536000; includeSubDomains";
    await next();
});
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseResponseCompression();
app.MapHealthChecks("/health");

var api = app.MapGroup("/api/v1");
api.AddEndpointFilter(async (ctx, next) =>
    await ctx.HttpContext.RequestServices.GetRequiredService<Comum>().Proteger(ctx.HttpContext) ?? await next(ctx));
api.MapStatus();
api.MapAcesso();
api.MapComissoes();
api.MapAreas();
api.MapGestao();
app.Run();
