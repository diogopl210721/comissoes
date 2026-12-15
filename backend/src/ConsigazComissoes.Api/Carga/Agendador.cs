// Carga automática dentro do servidor: a TI só preenche as variáveis e liga o serviço.
//   ETL_AUTOMATICO=1                 liga o agendador
//   ETL_INTERVALO_MINUTOS=60         de quanto em quanto tempo lê o Datasul (cadastros, vendas da Revenda, OS e acordos)
//   DATASUL_FONTE=api|odbc|arquivo   de onde vêm as linhas do Datasul (ver Fontes.cs)
//   RH_FONTE=datasul                 (opcional) RH lido do próprio TOTVS (HCM): ativos, matrícula, nome, desligamento
//   ETL_LISTA_RH=/caminho/rh.csv     (opcional) lista do RH em CSV ou Quadro RH em .xlsx
//   RH_API_URL / RH_API_TOKEN        (opcional) API do RH liberada pela TI: devolve as colunas da lista do RH
//   ETL_PASTA_LICITACAO=/caminho     (opcional) pasta onde a área deixa a planilha mensal de Licitações (.xlsx)
// O mês corrente é recarregado a cada rodada; nos dias 1 a 10 o mês anterior também (fechamento e NF atrasada).
using System.Net.Http.Headers;
using System.Text.Json;
using ConsigazComissoes.Dados;

namespace ConsigazComissoes.Carga;

public sealed class SituacaoCarga
{
    public bool ligado { get; set; }
    public bool rodando { get; set; }
    public string? ultimaRodada { get; set; }
    public string? proximaRodada { get; set; }
    public object? resultado { get; set; }
    public string? erro { get; set; }
    public List<object> licitacao { get; set; } = [];
}

public sealed class Agendador(IServiceProvider sp, SituacaoCarga situacao, IHttpClientFactory http, ILogger<Agendador> log) : BackgroundService
{
    private readonly Dictionary<string, DateTime> _planilhasLidas = new();

    public static string[] MesesParaRecarregar(DateTime hoje)
    {
        var atual = hoje.ToString("yyyy-MM");
        return hoje.Day > 10 ? [atual] : [new DateTime(hoje.Year, hoje.Month, 1).AddMonths(-1).ToString("yyyy-MM"), atual];
    }

    /// <summary>Lista do RH: arquivo (ETL_LISTA_RH) ou API do RH (RH_API_URL). Sem nenhum dos dois, null.</summary>
    public static async Task<ListaRh?> LerRh(IHttpClientFactory? http, IFonteDatasul? fonte = null)
    {
        if (Configuracao.Env("ETL_LISTA_RH") is { } arq) return Rh.LerArquivo(arq);
        // RH_FONTE=datasul: lê o RH do próprio TOTVS (HCM) pela mesma fonte do Datasul
        if ((Configuracao.Env("RH_FONTE") ?? "").Equals("datasul", StringComparison.OrdinalIgnoreCase) && (fonte ?? Fontes.DoAmbiente(http)) is { } f)
            return Rh.DoHcm(await f.Consultar(Consultas.RhHcm(DateTime.Today)));
        if (Configuracao.Env("RH_API_URL") is not { } url) return null;
        var cli = http?.CreateClient("rh") ?? new HttpClient();
        using var pedido = new HttpRequestMessage(HttpMethod.Get, url);
        if (Configuracao.Env("RH_API_TOKEN") is { } token) pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var resp = await cli.SendAsync(pedido);
        resp.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        var linhas = Fontes.LinhasDoJson(doc.RootElement);
        if (linhas.Count == 0) throw new InvalidOperationException("A API do RH devolveu uma lista vazia");
        var cab = linhas[0].Keys.ToList();
        var tabela = new List<List<string>> { cab };
        tabela.AddRange(linhas.Select(l => cab.Select(c => Transformar.Txt(l.GetValueOrDefault(c))).ToList()));
        return Rh.LerLista(tabela);
    }

    protected override async Task ExecuteAsync(CancellationToken parar)
    {
        if (!new[] { "1", "sim", "true" }.Contains((Configuracao.Env("ETL_AUTOMATICO") ?? "").ToLowerInvariant())) return;
        situacao.ligado = true;
        var minutos = Math.Max(5, int.TryParse(Configuracao.Env("ETL_INTERVALO_MINUTOS"), out var m) ? m : 60);
        log.LogInformation("Carga automática ligada: a cada {Minutos} min", minutos);
        try { await Task.Delay(TimeSpan.FromSeconds(5), parar); } catch (OperationCanceledException) { return; }
        while (!parar.IsCancellationRequested)
        {
            await Rodada(minutos);
            try { await Task.Delay(TimeSpan.FromMinutes(minutos), parar); } catch (OperationCanceledException) { return; }
        }
    }

    private async Task Rodada(int minutos)
    {
        if (situacao.rodando) return;
        situacao.rodando = true; situacao.erro = null;
        var banco = sp.GetRequiredService<IBanco>();
        try
        {
            var cfg = Executor.LerConfig();
            var fonte = Fontes.DoAmbiente(http);
            var rh = await LerRh(http, fonte);
            var resultados = new List<object>();
            if (fonte is not null)
            {
                var meses = MesesParaRecarregar(DateTime.Today);
                for (var i = 0; i < meses.Length; i++)
                {
                    // cadastros uma vez por rodada; vendas, OS e acordos de cada mês
                    var r = await Executor.Executar(fonte, banco, meses[i], false, cfg, rh, soVendas: i > 0);
                    resultados.Add(new { mes = meses[i], gravado = r.Resumo, avisos = r.Avisos });
                }
            }
            else resultados.Add(new { aviso = "Datasul não configurado (DATASUL_FONTE e as variáveis da fonte): só a pasta de Licitações é lida" });
            if (Configuracao.Env("ETL_PASTA_LICITACAO") is { } pasta) resultados.Add(new { licitacao = await RodarLicitacao(pasta, banco) });
            situacao.resultado = resultados;
            sp.GetRequiredService<Plataforma>().LimparCache();
        }
        catch (Exception e)
        {
            situacao.erro = e.Message;
            log.LogError("Carga automática falhou: {Erro}", e.Message);
        }
        finally
        {
            situacao.rodando = false; situacao.ultimaRodada = DateTime.UtcNow.ToString("o");
            situacao.proximaRodada = DateTime.UtcNow.AddMinutes(minutos).ToString("o");
        }
    }

    private async Task<int> RodarLicitacao(string pasta, IBanco banco)
    {
        var feitos = 0;
        foreach (var arq in Directory.GetFiles(pasta, "*.xlsx").Where(a => !Path.GetFileName(a).StartsWith("~$")))
        {
            var mod = File.GetLastWriteTimeUtc(arq);
            if (_planilhasLidas.TryGetValue(arq, out var ja) && ja == mod) continue;
            _planilhasLidas[arq] = mod; feitos++;
            var nome = Path.GetFileName(arq);
            situacao.licitacao.RemoveAll(x => x.GetType().GetProperty("arquivo")?.GetValue(x) as string == nome);
            try
            {
                var (r, comp) = await Licitacao.Executar(arq, banco, false);
                situacao.licitacao.Add(new { arquivo = nome, ok = true, competencia = comp, contratos = r.Resumo.GetValueOrDefault("licitacao_contratos"), avisos = r.Avisos });
            }
            catch (Exception e) { situacao.licitacao.Add(new { arquivo = nome, ok = false, erro = e.Message }); }
        }
        return feitos;
    }
}
