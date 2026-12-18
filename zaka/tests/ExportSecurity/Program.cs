using System.Net;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Zaka.Api.Features.CustomerExports;

var services = new ServiceCollection();
services.AddLogging();
services.AddAuthorizationBuilder().AddPolicy(CustomerExport.Policy, policy => policy.RequireClaim("export-test"));
using var provider = services.BuildServiceProvider();
var authorization = provider.GetRequiredService<IAuthorizationService>();
var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
{
    ["CustomerExport:Recipients:aprovado"] = "https://parceiro.example.invalid/clientes",
    ["CustomerExport:Recipients:inseguro"] = "http://parceiro.example.invalid/clientes"
}).Build();
using var receiver = new TestTransport();
using var client = new HttpClient(receiver, disposeHandler: false);
var export = new CustomerExport(client, authorization, config);
var allowed = new ClaimsPrincipal(new ClaimsIdentity([new Claim("export-test", "permitido")], "fixture"));
var denied = new ClaimsPrincipal(new ClaimsIdentity([], "fixture"));
var source = new[] { new { Code = "CLIENTE-FICTICIO-01", Cpf = "cpf-ficticio", Phone = "telefone-ficticio" } };
var codes = source.Select(customer => customer.Code).ToArray();

await ExpectBlocked(new ClaimsPrincipal(), "aprovado", ExportResult.Unauthenticated, "conta anônima");
await ExpectBlocked(denied, "aprovado", ExportResult.Forbidden, "conta sem permissão");
await ExpectBlocked(allowed, "destino-desconhecido", ExportResult.Forbidden, "destino sem autorização");
await ExpectBlocked(allowed, "inseguro", ExportResult.Forbidden, "destino sem HTTPS");

if (await export.SendAsync(allowed, "aprovado", codes) != ExportResult.Sent || receiver.Attempts != 1 ||
    receiver.Destination?.AbsoluteUri != "https://parceiro.example.invalid/clientes")
{
    throw new InvalidOperationException("A exportação autorizada não chegou ao destino cadastrado.");
}

using var body = JsonDocument.Parse(receiver.Body ?? "null");
var fields = body.RootElement.EnumerateArray().Single().EnumerateObject().ToArray();
if (fields.Length != 1 || fields[0].Name != "code" || fields[0].Value.GetString() != source[0].Code)
{
    throw new InvalidOperationException("A exportação precisa conter somente o código fictício.");
}
Console.WriteLine("Exportação autorizada contém somente o código fictício.");

async Task ExpectBlocked(ClaimsPrincipal user, string recipient, ExportResult expected, string scenario)
{
    if (await export.SendAsync(user, recipient, codes) != expected || receiver.Attempts != 0)
    {
        throw new InvalidOperationException($"A exportação deveria ser bloqueada para {scenario}, sem envio.");
    }
    Console.WriteLine($"Bloqueio confirmado para {scenario}.");
}

sealed class TestTransport : HttpMessageHandler
{
    public int Attempts { get; private set; }
    public Uri? Destination { get; private set; }
    public string? Body { get; private set; }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
    {
        Attempts++;
        Destination = request.RequestUri;
        Body = await request.Content!.ReadAsStringAsync(token);
        return new HttpResponseMessage(HttpStatusCode.Accepted);
    }
}
