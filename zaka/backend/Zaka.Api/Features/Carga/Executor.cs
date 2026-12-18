// Carga automática Datasul -> schema entrada: lê pela fonte configurada, converte e grava (ou só simula).
using System.Text.Json.Nodes;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Carga;

using Linha = Dictionary<string, object?>;

public sealed record ResultadoCarga(Dictionary<string, int> Resumo, List<string> Avisos, bool Gravado);

public static class Executor
{
    public static JsonObject LerConfig(string? arquivo = null)
    {
        var arq = arquivo ?? Configuracao.Env("ETL_CONFIG") ?? Path.Combine(AppContext.BaseDirectory, "carga.json");
        return JsonNode.Parse(File.ReadAllText(arq))!.AsObject();
    }

    private static List<string> Lista(JsonNode? n) => n is JsonArray a ? a.Select(x => x is JsonValue v && v.TryGetValue<string>(out var s) ? s : x?.ToJsonString() ?? "").ToList() : [];

    private static async Task<List<Linha>> EmLotes(IFonteDatasul fonte, List<object?> lista, Func<IEnumerable<object?>, Consulta?> montar)
    {
        var saida = new List<Linha>();
        for (var i = 0; i < lista.Count; i += 500)
            if (montar(lista.Skip(i).Take(500)) is { } q) saida.AddRange(await fonte.Consultar(q));
        return saida;
    }

    public static async Task<ResultadoCarga> Executar(IFonteDatasul fonte, IBanco? banco, string? mes, bool simular, JsonObject cfg, ListaRh? rh = null, bool soVendas = false, DateTime? hoje = null)
    {
        var avisos = new List<string>(); var tabelas = new Dictionary<string, List<Linha>>();
        if (!soVendas)
        {
            var dados = new Dictionary<string, List<Linha>>();
            foreach (var q in Consultas.Cadastros) dados[q.Nome] = await fonte.Consultar(q);
            if (rh is not null) avisos.AddRange(rh.Avisos);
            var cad = Transformar.Cadastros(dados["extRepres"], dados["repres"], dados["estabelec"], cfg, hoje ?? DateTime.Today, rh);
            foreach (var (k, v) in cad.Tabelas) tabelas[k] = v;
            avisos.AddRange(cad.Avisos);
        }

        var limpezas = new List<Limpeza>();
        var estabs = Lista(cfg["revenda"]?["estabelecimentos"]);
        if (mes is not null && estabs.Count > 0)
        {
            var linhas = await fonte.Consultar(Consultas.VendasRevenda(estabs, mes));
            // Representante 2 de cada cliente (em lotes de 500 códigos)
            var rep2 = new Dictionary<string, string>();
            var clientes = linhas.Select(l => Transformar.Txt(l.GetValueOrDefault("cod-emitente"))).Where(x => x != "").Distinct().Cast<object?>().ToList();
            foreach (var r in await EmLotes(fonte, clientes, Consultas.Rep2))
            {
                var c = Transformar.Txt(r.GetValueOrDefault("cod-repres-capta"));
                if (c != "" && c != "0") rep2[Transformar.Txt(r.GetValueOrDefault("cod-emitente"))] = c;
            }
            var v = Transformar.VendasRevenda(linhas, rep2);
            foreach (var (k, t) in v.Tabelas) tabelas[k] = t;
            avisos.AddRange(v.Avisos);
            limpezas.Add(Gravar.VendasRevenda([mes], estabs));
        }

        // Ordens de serviço (ESOS0301) e acordos (ESOS0306) concluídos no mês, nas bases da plataforma
        var estabsOs = Lista(cfg["posVendas"]?["estabelecimentos"]);
        if (estabsOs.Count == 0 && tabelas.TryGetValue("bases", out var bs)) estabsOs = bs.Select(b => (string)b["id"]!).ToList();
        var ligado = cfg["posVendas"]?["ligado"] is not JsonValue lv || !lv.TryGetValue<bool>(out var lb) || lb;
        if (mes is not null && estabsOs.Count > 0 && ligado)
        {
            var os = await fonte.Consultar(Consultas.OS(estabsOs, mes));
            var itens = await EmLotes(fonte, os.Select(o => o.GetValueOrDefault("nr-ordem-servico")).ToList(), Consultas.ItensOS);
            var descricoes = new Dictionary<string, string>();
            foreach (var r in await EmLotes(fonte, itens.Select(i => i.GetValueOrDefault("it-codigo")).ToList(), Consultas.DescItens))
                descricoes[Transformar.Txt(r.GetValueOrDefault("it-codigo")).ToUpperInvariant()] = Transformar.Txt(r.GetValueOrDefault("desc-item"));
            var repCliente = new Dictionary<string, string>();
            foreach (var r in await EmLotes(fonte, os.Select(o => o.GetValueOrDefault("cod-emitente")).ToList(), Consultas.RepCliente))
                repCliente[Transformar.Txt(r.GetValueOrDefault("cod-emitente"))] = Transformar.Txt(r.GetValueOrDefault("cod-rep"));
            var acordos = await EmLotes(fonte, os.Select(o => o.GetValueOrDefault("nr-acordo-comercial")).Where(n => Transformar.Numero(n) > 0).ToList(), Consultas.Acordos);
            var t = Transformar.OS(os, itens, descricoes, repCliente, acordos);
            foreach (var (k, v) in t.Tabelas) tabelas[k] = v;
            avisos.AddRange(t.Avisos);
        }
        var resumo = tabelas.ToDictionary(kv => kv.Key, kv => kv.Value.Count);
        if (simular || banco is null) return new(resumo, avisos, false);
        return new(await Gravar.Executar(banco, tabelas, limpezas), avisos, true);
    }
}
