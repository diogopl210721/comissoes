// Escopo de dados por perfil: o servidor entrega a cada pessoa SÓ o que ela pode ver.
// A tela já esconde o que não é do perfil, mas o que vale é o que sai daqui.
//
//   admin, presidente, gerente geral ......... tudo
//   gerente regional ......................... as bases e equipes da própria regional
//   supervisor e consultor ................... a própria base (e as equipes que supervisiona)
//   Licitações ............................... só quem está na equipe de Licitações (ou gestor)
//
// Os registros de colegas da mesma base continuam indo porque entram no cálculo (média da equipe,
// posição na base, metas e faixas da Revenda). Dados pessoais de colegas (e-mail) não vão.
using System.Text.Json.Nodes;

namespace ConsigazComissoes.Regras;

public static class Escopo
{
    private static readonly HashSet<string> Tudo = ["admin", "presidente", "gg"];

    public static string? Txt(JsonNode? n, string k) => n is JsonObject o && o.TryGetPropertyValue(k, out var v) && v is JsonValue jv && jv.TryGetValue<string>(out var s) ? s : null;
    public static IEnumerable<JsonObject> Lista(JsonObject ds, string k) => (ds[k] as JsonArray)?.OfType<JsonObject>() ?? [];
    private static JsonArray Arr(IEnumerable<JsonObject> xs) => new(xs.Select(x => (JsonNode)x.DeepClone()).ToArray());
    private static bool Tem(HashSet<string> s, string? v) => v is not null && s.Contains(v);

    public static JsonObject? Dataset(JsonObject ds, JsonObject? quem)
    {
        if (quem is null) return null;
        var cargo = Txt(quem, "cargo");
        if (cargo is not null && Tudo.Contains(cargo)) return ds;
        var id = Txt(quem, "id");
        var baseQuem = Txt(quem, "baseId");
        var regQuem = Txt(quem, "regionalId");
        var eqQuem = Txt(quem, "equipeId");

        var eqs = Lista(ds, "equipes").ToList();
        HashSet<string> bases;
        if (cargo == "regional")
            bases = Lista(ds, "bases").Where(b => Txt(b, "regionalId") == regQuem).Select(b => Txt(b, "id")).OfType<string>().ToHashSet();
        else
        {
            bases = new HashSet<string>();
            if (!string.IsNullOrEmpty(baseQuem)) bases.Add(baseQuem);
            foreach (var e in eqs)
                if ((Txt(e, "supervisorId") == id || Txt(e, "id") == eqQuem) && !string.IsNullOrEmpty(Txt(e, "baseId"))) bases.Add(Txt(e, "baseId")!);
        }
        var equipes = eqs.Where(e =>
            (!string.IsNullOrEmpty(Txt(e, "baseId")) && bases.Contains(Txt(e, "baseId")!)) || Txt(e, "supervisorId") == id || Txt(e, "id") == eqQuem ||
            (cargo == "regional" && Txt(e, "regionalId") == regQuem)).Select(e => Txt(e, "id")).OfType<string>().ToHashSet();

        var profs = Lista(ds, "profissionais").Where(p => Txt(p, "id") == id
            || (!string.IsNullOrEmpty(Txt(p, "baseId")) && bases.Contains(Txt(p, "baseId")!))
            || (!string.IsNullOrEmpty(Txt(p, "equipeId")) && equipes.Contains(Txt(p, "equipeId")!))
            || eqs.Any(e => Tem(equipes, Txt(e, "id")) && Txt(e, "supervisorId") == Txt(p, "id"))).ToList();
        var ids = profs.Select(p => Txt(p, "id")).OfType<string>().ToHashSet();
        var sf = profs.Select(p => Txt(p, "codSF")).Where(x => !string.IsNullOrEmpty(x)).OfType<string>().ToHashSet();
        var totvs = profs.Select(p => Txt(p, "codTotvs")).Where(x => !string.IsNullOrEmpty(x)).OfType<string>().ToHashSet();

        var captacoes = Lista(ds, "captacoes").Where(c => Tem(sf, Txt(c, "vendedorSF"))).ToList();
        var oportunidades = Lista(ds, "oportunidades").Where(o => Tem(sf, Txt(o, "ownerSF"))).ToList();
        var ocorrencias = Lista(ds, "ocorrencias").Where(o => Tem(sf, Txt(o, "ownerSF"))).ToList();
        var contaIds = captacoes.Concat(oportunidades).Concat(ocorrencias).Select(x => Txt(x, "contaId")).ToHashSet();
        var contas = Lista(ds, "contas").Where(c => contaIds.Contains(Txt(c, "id")) || (!string.IsNullOrEmpty(Txt(c, "baseId")) && bases.Contains(Txt(c, "baseId")!))).ToList();
        var clientes = contas.Select(c => Txt(c, "codTotvs")).Where(x => !string.IsNullOrEmpty(x)).OfType<string>().ToHashSet();
        bool DoRep(JsonObject x) => Tem(totvs, Txt(x, "codRepres")) || Tem(clientes, Txt(x, "codCliente"));

        var matricula = Txt(quem, "matricula");
        var naLic = !string.IsNullOrEmpty(matricula) && Lista(ds, "licitacaoEquipe").Any(p => Txt(p, "matricula") == matricula);
        var verLic = naLic || cargo == "regional";
        JsonObject PorChave(string k, HashSet<string> ok)
        {
            var o = new JsonObject();
            if (ds[k] is JsonObject src) foreach (var (ch, v) in src) if (ok.Contains(ch)) o[ch] = v?.DeepClone();
            return o;
        }
        var revEq = Lista(ds, "revendaEquipe").ToList();
        bool DaRevenda(JsonObject m) => revEq.Any(e => Tem(bases, Txt(e, "codEstabel")) && Txt(e, "codRep") == Txt(m, "codRep"));

        // Só sai o que foi filtrado aqui; uma chave nova no dataset não vaza sem passar por esta lista.
        var saida = new JsonObject();
        foreach (var k in new[] { "recipientes" }) if (ds[k] is not null) saida[k] = ds[k]!.DeepClone();
        var locais = Lista(ds, "profissionais").Where(p => Txt(p, "id") == id || (!string.IsNullOrEmpty(Txt(p, "baseId")) && bases.Contains(Txt(p, "baseId")!))).Select(p => Txt(p, "localidade")).OfType<string>().ToHashSet();
        var basesNomes = Lista(ds, "bases").Where(b => Tem(bases, Txt(b, "id"))).SelectMany(b => new[] { $"{Txt(b, "nome")}-{Txt(b, "uf")}", Txt(b, "nome"), Txt(b, "id") }).OfType<string>().ToHashSet(StringComparer.OrdinalIgnoreCase);
        var dsr = new JsonObject();
        if (ds["dsrLocalidade"] is JsonObject dl) foreach (var (k, v) in dl) if (locais.Contains(k) || basesNomes.Contains(k)) dsr[k] = v?.DeepClone();
        saida["dsrLocalidade"] = dsr;
        saida["bases"] = Arr(Lista(ds, "bases").Where(b => Tem(bases, Txt(b, "id")) || Txt(b, "id") == baseQuem));
        saida["regionais"] = Arr(Lista(ds, "regionais").Where(r => Txt(r, "id") == regQuem || Lista(ds, "bases").Any(b => Tem(bases, Txt(b, "id")) && Txt(b, "regionalId") == Txt(r, "id"))));
        saida["equipes"] = Arr(eqs.Where(e => Tem(equipes, Txt(e, "id"))));
        saida["profissionais"] = new JsonArray(profs.Select(p =>
        {
            var c = (JsonObject)p.DeepClone();
            if (Txt(p, "id") != id) c["email"] = "";
            return (JsonNode)c;
        }).ToArray());
        saida["contas"] = Arr(contas);
        saida["captacoes"] = Arr(captacoes);
        saida["oportunidades"] = Arr(oportunidades);
        saida["ocorrencias"] = Arr(ocorrencias);
        saida["os"] = Arr(Lista(ds, "os").Where(DoRep));
        saida["acordos"] = Arr(Lista(ds, "acordos").Where(DoRep));
        saida["representantes"] = Arr(Lista(ds, "representantes").Where(r => Tem(totvs, Txt(r, "cod")) || Tem(totvs, Txt(r, "supervisorCod"))));
        saida["faturamento"] = Arr(Lista(ds, "faturamento").Where(f => Tem(totvs, Txt(f, "codRepres"))));
        saida["metasPV"] = PorChave("metasPV", ids);
        saida["ocorrenciasSup"] = PorChave("ocorrenciasSup", equipes);
        saida["posicoesMes"] = PorChave("posicoesMes", equipes);
        saida["transferenciasEquipe"] = Arr(Lista(ds, "transferenciasEquipe").Where(t => Tem(ids, Txt(t, "profId"))));
        var osVis = Lista(ds, "os").Where(DoRep).Select(o => Txt(o, "nr")).OfType<string>().ToHashSet();
        var acVis = Lista(ds, "acordos").Where(DoRep).Select(a => Txt(a, "nr")).OfType<string>().ToHashSet();
        saida["pagosHistoricos"] = Arr(Lista(ds, "pagosHistoricos").Where(p => Tem(clientes, Txt(p, "codCliente")) || Tem(osVis, Txt(p, "os")) || Tem(acVis, Txt(p, "acordo"))));
        saida["vendasRevenda"] = Arr(Lista(ds, "vendasRevenda").Where(x => Tem(bases, Txt(x, "codEstabel"))));
        saida["revendaEquipe"] = Arr(revEq.Where(e => Tem(bases, Txt(e, "codEstabel"))));
        saida["revendaMetas"] = Arr(Lista(ds, "revendaMetas").Where(m => Tem(bases, Txt(m, "codEstabel"))));
        saida["revendaMetasConsultor"] = Arr(Lista(ds, "revendaMetasConsultor").Where(DaRevenda));
        saida["revendaLancamentos"] = Arr(Lista(ds, "revendaLancamentos").Where(DaRevenda));
        saida["licitacaoEquipe"] = verLic ? ds["licitacaoEquipe"]?.DeepClone() : new JsonArray();
        saida["licitacaoMes"] = verLic ? ds["licitacaoMes"]?.DeepClone() : new JsonArray();
        saida["licitacaoContratos"] = verLic ? ds["licitacaoContratos"]?.DeepClone() : new JsonArray();
        return saida;
    }

    /// <summary>Eventos: quem não é gestor não recebe ajustes e contestações de colegas.</summary>
    /// <param name="equipesVisiveis">Equipes do escopo da pessoa: aprovações e ocorrências de outras equipes não vão.</param>
    public static List<JsonObject> Eventos(List<JsonObject> linhas, JsonObject? quem, HashSet<string>? equipesVisiveis = null)
    {
        if (quem is null) return [];
        var cargo = Txt(quem, "cargo");
        if (cargo is not null && Tudo.Contains(cargo)) return linhas;
        var id = Txt(quem, "id");
        static string? DadoTxt(JsonObject r, string k) => r["dados"] is JsonObject d && d[k] is JsonNode n ? (n is JsonValue v && v.TryGetValue<string>(out var s) ? s : n.ToJsonString()) : null;
        bool EquipeOk(JsonObject r)
        {
            if (equipesVisiveis is null) return true;
            var tipo = Txt(r, "tipo");
            if (tipo == "aprovacao") { var p = (DadoTxt(r, "chave") ?? "").Split('|'); return p.Length > 1 && equipesVisiveis.Contains(p[1]); }
            if (tipo == "informarOcorrencias") return DadoTxt(r, "equipeId") is { } e && equipesVisiveis.Contains(e);
            return true;
        }
        if (cargo is "regional" or "supervisor") return linhas.Where(EquipeOk).ToList();
        var meus = linhas.Where(r => Txt(r, "tipo") == "contestar" && DadoTxt(r, "profId") == id).Select(r => Txt(r, "uid")).ToHashSet();
        return linhas.Where(r =>
        {
            if (!EquipeOk(r)) return false;
            var tipo = Txt(r, "tipo");
            if (tipo is "ajuste" or "contestar") return DadoTxt(r, "profId") == id;
            if (tipo == "responderContestacao") return meus.Contains(DadoTxt(r, "id"));
            return true;
        }).ToList();
    }
}
