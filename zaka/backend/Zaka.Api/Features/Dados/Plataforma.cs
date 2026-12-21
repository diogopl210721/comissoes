// Dataset em cache (60 s), registro de cada carga diferente (com hash) e busca de pessoas pelo cadastro.
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using Zaka.Api.Features.Acesso;

namespace Zaka.Api.Features.Dados;

public sealed class Plataforma(IBanco banco, Ligacao dataset, Configuracao cfg, ILogger<Plataforma> log)
{
    private readonly SemaphoreSlim _trava = new(1, 1);
    private (DateTime em, JsonObject? dados) _cache = (DateTime.MinValue, null);
    private string _ultimoHash = "";

    public void LimparCache() => _cache = (DateTime.MinValue, null);

    public async Task<JsonObject> Atual()
    {
        var c = _cache;
        if (c.dados is not null && DateTime.UtcNow - c.em < TimeSpan.FromSeconds(cfg.CacheDatasetSegundos)) return c.dados;
        await _trava.WaitAsync();
        try
        {
            c = _cache;
            if (c.dados is not null && DateTime.UtcNow - c.em < TimeSpan.FromSeconds(cfg.CacheDatasetSegundos)) return c.dados;
            var dados = await dataset.Montar();
            // Registra cada carga diferente com hash (permite saber com qual carga cada fechamento foi feito)
            var txt = Ligacao.Json(dados);
            var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(txt))).ToLowerInvariant();
            if (hash != _ultimoHash)
            {
                _ultimoHash = hash;
                var linhas = dados.Sum(kv => kv.Value is JsonArray a ? a.Count : 0);
                try
                {
                    await banco.Consultar("insert into plataforma.cargas (hash, linhas, dados) values ($1, $2, $3)", hash, linhas, txt);
                    await banco.Consultar("delete from plataforma.cargas where id < (select max(id) from plataforma.cargas) - $1", (long)cfg.RetencaoCargas);
                }
                catch (Exception e) { log.LogError("cargas: {Erro}", e.Message); }
            }
            _cache = (DateTime.UtcNow, dados);
            return dados;
        }
        finally { _trava.Release(); }
    }

    public async Task<JsonObject?> Profissional(string? matricula)
    {
        if (matricula is null) return null;
        return Escopo.Lista(await Atual(), "profissionais").FirstOrDefault(p => Escopo.Txt(p, "id") == matricula);
    }

    public async Task<string?> MatriculaPorEmail(string email) =>
        Escopo.Lista(await Atual(), "profissionais").Where(p => (Escopo.Txt(p, "email") ?? "").Equals(email, StringComparison.OrdinalIgnoreCase))
            .Select(p => Escopo.Txt(p, "id")).FirstOrDefault();

    public static bool Desligado(JsonObject? p) => p?["desligado"] is JsonValue v && v.TryGetValue<bool>(out var b) && b;
}
