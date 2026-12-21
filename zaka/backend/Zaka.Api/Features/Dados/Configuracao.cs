// Tudo o que a TI configura vem de variáveis de ambiente (ver backend/.env.exemplo). Nada de senha no código.
using System.Security.Cryptography;

namespace Zaka.Api.Features.Dados;

public sealed class Configuracao
{
    public static string? Env(string nome) { var v = Environment.GetEnvironmentVariable(nome); return string.IsNullOrWhiteSpace(v) ? null : v; }

    public int Porta { get; } = int.TryParse(Env("PORTA"), out var p) ? p : 8080;
    /// <summary>Conexão do PostgreSQL: ConnectionStrings__DefaultConnection (padrão do .NET) ou DB_URL.</summary>
    public string? DbUrl { get; } = Env("ConnectionStrings__DefaultConnection") ?? Env("DB_URL");
    public string PastaSite { get; } = Path.GetFullPath(Env("PASTA_SITE") ?? Path.Combine(AppContext.BaseDirectory, "wwwroot"));
    public string SegredoSessao { get; }
    public bool SegredoProvisorio { get; }
    public int DuracaoSessaoSegundos { get; } = 12 * 3600;
    public string CabecalhoSso { get; } = (Env("CABECALHO_SSO") ?? "").ToLowerInvariant();
    public int CacheDatasetSegundos { get; } = int.TryParse(Env("CACHE_DATASET_SEGUNDOS"), out var c) ? c : 60;
    public int RetencaoCargas { get; } = int.TryParse(Env("RETENCAO_CARGAS"), out var r) ? r : 400;
    public string UrlPublica { get; } = (Env("URL_PUBLICA") ?? "").TrimEnd('/');
    public string DataReferencia { get; } = Env("DATA_REFERENCIA") ?? "";
    public string[] Modulos { get; } = (Env("MODULOS") ?? "COM,PV").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
    public string Faixa { get; } = Env("FAIXA") ?? "";
    /// <summary>IPs do proxy da TI. Só deles o servidor aceita o cabeçalho do SSO e o X-Forwarded-For. Sem lista: nenhum.</summary>
    public string[] ProxiesSso { get; } = (Env("SSO_PROXY_IPS") ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
    /// <summary>Segredo que o proxy envia em X-Proxy-Token junto com o cabeçalho do SSO (opcional, recomendado).</summary>
    public string? SegredoProxySso { get; } = Env("SSO_SEGREDO_PROXY");
    public string ArquivoLigacao { get; } = Env("ARQUIVO_LIGACAO") ?? Path.Combine(AppContext.BaseDirectory, "ligacao.json");
    public string PrepararBanco { get; } = (Env("PREPARAR_BANCO") ?? "1").ToLowerInvariant();
    public string PastaSql { get; } = Env("PASTA_SQL") ?? Path.Combine(AppContext.BaseDirectory, "Sql");
    public bool MostrarErros { get; } = Env("MOSTRAR_ERROS") is not null;

    public Configuracao()
    {
        var s = Env("SEGREDO_SESSAO");
        // Segredo curto ou o texto de exemplo permitiria forjar a sessão de qualquer pessoa: o servidor não sobe.
        if (s is not null && (s.Length < 32 || s.StartsWith("troque", StringComparison.OrdinalIgnoreCase)))
            throw new InvalidOperationException("SEGREDO_SESSAO fraco: use 32 ou mais caracteres aleatórios (não o texto de exemplo).");
        SegredoProvisorio = s is null;
        SegredoSessao = s ?? Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    }

    public bool EhHttps(HttpRequest req) =>
        (req.Headers["X-Forwarded-Proto"].ToString()).Contains("https") || req.IsHttps || UrlPublica.StartsWith("https");
}
