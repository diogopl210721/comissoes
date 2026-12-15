// Sessão: cookie "cgp_sessao" = "<matrícula>|<expira em segundos>.<assinatura HMAC-SHA256 base64url>".
// HttpOnly, SameSite=Lax e Secure em HTTPS. A validade é conferida no servidor, não só no navegador.
using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;

namespace ConsigazComissoes.Seguranca;

public sealed class Sessao(Configuracao cfg)
{
    public const string Cookie = "cgp_sessao";
    private readonly byte[] _segredo = Encoding.UTF8.GetBytes(cfg.SegredoSessao);

    private string Assinatura(string v) => Base64Url(HMACSHA256.HashData(_segredo, Encoding.UTF8.GetBytes(v)));

    public static string Base64Url(byte[] b) => Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public string Criar(string matricula, long? agora = null)
    {
        var expira = (agora ?? DateTimeOffset.UtcNow.ToUnixTimeSeconds()) + cfg.DuracaoSessaoSegundos;
        var v = $"{matricula}|{expira}";
        return $"{v}.{Assinatura(v)}";
    }

    /// <summary>Devolve a matrícula da sessão válida, ou null (sem cookie, assinatura errada ou vencida).</summary>
    public string? Verificar(string? valor)
    {
        if (string.IsNullOrEmpty(valor)) return null;
        var i = valor.LastIndexOf('.');
        if (i < 1) return null;
        var v = valor[..i];
        var a = Encoding.UTF8.GetBytes(valor[(i + 1)..]);
        var b = Encoding.UTF8.GetBytes(Assinatura(v));
        if (a.Length != b.Length || !CryptographicOperations.FixedTimeEquals(a, b)) return null;
        var partes = v.Split('|');
        if (partes.Length < 2 || partes[0].Length == 0) return null;
        if (!long.TryParse(partes[1], out var expira) || expira <= DateTimeOffset.UtcNow.ToUnixTimeSeconds()) return null;
        return partes[0];
    }

    public string? Ler(HttpRequest req) => Verificar(req.Cookies[Cookie]);

    public void Gravar(HttpContext ctx, string matricula) =>
        ctx.Response.Cookies.Append(Cookie, Criar(matricula), new CookieOptions
        {
            HttpOnly = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = TimeSpan.FromSeconds(cfg.DuracaoSessaoSegundos),
            Secure = cfg.EhHttps(ctx.Request),
        });

    public void Apagar(HttpContext ctx) =>
        ctx.Response.Cookies.Append(Cookie, "", new CookieOptions { HttpOnly = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = TimeSpan.Zero, Secure = cfg.EhHttps(ctx.Request) });
}

/// <summary>Limite de tentativas de login: 10 erros por usuário e 50 por IP em 15 minutos.</summary>
public sealed class LimiteLogin
{
    private readonly ConcurrentDictionary<string, (DateTime ini, int n)> _t = new();
    private static readonly TimeSpan Janela = TimeSpan.FromMinutes(15);

    public bool Bloqueado(string chave)
    {
        if (!_t.TryGetValue(chave, out var t) || DateTime.UtcNow - t.ini > Janela) return false;
        return t.n >= (chave.StartsWith("ip:") ? 50 : 10);
    }

    public void Falhou(string chave)
    {
        var agora = DateTime.UtcNow;
        _t.AddOrUpdate(chave, _ => (agora, 1), (_, t) => agora - t.ini > Janela ? (agora, 1) : (t.ini, t.n + 1));
        // Nunca zera tudo (um atacante enchendo a tabela apagaria o contador da conta que ele ataca): só tira o vencido.
        if (_t.Count > 10000) foreach (var kv in _t) if (agora - kv.Value.ini > Janela) _t.TryRemove(kv.Key, out _);
    }

    public void Limpar(string chave) => _t.TryRemove(chave, out _);
}
