// Estado da plataforma: os dados das fontes mais o que as pessoas registraram (aprovações,
// regras, ajustes, contestações, dados completados e importações), montado a partir dos eventos
// gravados no banco. Função pura: o mesmo conjunto de eventos sempre dá o mesmo estado.
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Zaka.Api.Features.Calculo;

namespace Zaka.Api.Features.Comissoes;

public sealed record Evento(long Id, string Uid, string Ts, string Tipo, JsonObject? Dados, string? Autor);

public sealed class EventoAprov
{
    public string Etapa { get; set; } = ""; public string UserId { get; set; } = ""; public string Data { get; set; } = "";
    public double Valor { get; set; } public string Obs { get; set; } = "";
}

public sealed class Contestacao
{
    public string Id { get; set; } = ""; public string Comp { get; set; } = ""; public string Chave { get; set; } = ""; public string LancId { get; set; } = "";
    public string ProfId { get; set; } = ""; public string Autor { get; set; } = ""; public string Texto { get; set; } = ""; public string Data { get; set; } = "";
    public string Status { get; set; } = "aberta"; public string? Resposta { get; set; } public string? RespondidoPor { get; set; }
}

public sealed class Ajuste
{
    public string Id { get; set; } = ""; public string Comp { get; set; } = ""; public string ProfId { get; set; } = ""; public string? EquipeId { get; set; }
    public string Modulo { get; set; } = "COM"; public double Valor { get; set; } public string Motivo { get; set; } = ""; public string Autor { get; set; } = "";
    public string Data { get; set; } = ""; public string? Ref { get; set; }
}

public sealed record Auditoria(string Data, string UserId, string Acao, string Detalhe);

public sealed class Estado
{
    public JsonObject Ds { get; set; } = [];
    public List<RegraVersao> Versoes { get; set; } = [];
    public Dictionary<string, List<EventoAprov>> Aprovacoes { get; set; } = [];
    public List<Auditoria> Auditoria { get; set; } = [];
    public List<string> RhEnviados { get; set; } = [];
    public List<string> RhPagos { get; set; } = [];
    public List<Contestacao> Contestacoes { get; set; } = [];
    public List<Ajuste> Ajustes { get; set; } = [];
}

/// <summary>Tabelas que a importação manual (contingência) pode alimentar e o campo-chave de cada uma.</summary>
public static class Importaveis
{
    public static readonly IReadOnlyDictionary<string, string> CampoChave = new Dictionary<string, string>
    {
        ["captacoes"] = "id", ["os"] = "nr", ["acordos"] = "nr", ["oportunidades"] = "id", ["ocorrencias"] = "id", ["contas"] = "id",
        ["vendasRevenda"] = "chave", ["revendaEquipe"] = "chave", ["revendaMetas"] = "chave", ["revendaMetasConsultor"] = "chave",
        ["revendaLancamentos"] = "chave", ["licitacaoEquipe"] = "matricula",
    };
}

public static class MontarEstado
{
    public static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase, PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
        NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowReadingFromString | System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private static string? Txt(JsonNode? n) => n is JsonValue v ? (v.TryGetValue<string>(out var s) ? s : v.ToJsonString()) : null;
    private static double Num(JsonNode? n) => n is JsonValue v && (v.TryGetValue<double>(out var d) || (v.TryGetValue<string>(out var s) && double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out d))) ? d : 0;
    private static string Fixo(double v, int casas) => Math.Round(decimal.Parse(v.ToString("R", CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture), casas, MidpointRounding.AwayFromZero).ToString("F" + casas, CultureInfo.InvariantCulture);

    /// <summary>Estado de partida: os dados das fontes e a versão 1 das regras (com os recipientes da fonte).</summary>
    public static Estado Inicial(JsonObject dsFonte)
    {
        var rec = dsFonte["recipientes"] is JsonObject r ? r.ToDictionary(k => k.Key, k => Num(k.Value)) : null;
        return new Estado { Ds = (JsonObject)dsFonte.DeepClone(), Versoes = [RegrasPadrao.VersaoInicial(rec)] };
    }

    public static Estado Reconstruir(JsonObject dsFonte, IEnumerable<Evento> eventos)
    {
        var s = Inicial(dsFonte);
        foreach (var e in eventos.OrderBy(e => e.Id)) Aplicar(s, e);
        return s;
    }

    /// <summary>Aplica um evento ao estado. Tipos do simulador (Salesforce e TOTVS de mentira) não existem aqui.</summary>
    public static void Aplicar(Estado s, Evento e)
    {
        var d = e.Dados ?? [];
        var data = Txt(d["data"]) ?? e.Ts;
        void Aud(string acao, string detalhe)
        {
            s.Auditoria.Insert(0, new Auditoria(data, e.Autor ?? "sistema", acao, detalhe));
            if (s.Auditoria.Count > 500) s.Auditoria.RemoveAt(s.Auditoria.Count - 1);
        }
        switch (e.Tipo)
        {
            case "aprovacao":
            {
                var chave = Txt(d["chave"]); var ev = d["evento"] as JsonObject;
                if (chave is null || ev is null) return;
                var a = new EventoAprov { Etapa = Txt(ev["etapa"]) ?? "", UserId = Txt(ev["userId"]) ?? "", Data = Txt(ev["data"]) ?? data, Valor = Num(ev["valor"]), Obs = Txt(ev["obs"]) ?? "" };
                if (!s.Aprovacoes.TryGetValue(chave, out var l)) s.Aprovacoes[chave] = l = [];
                l.Add(a);
                Aud(a.Etapa == "devolucao" ? "Devolução" : a.Etapa == "reabertura" ? "Reabertura formal" : "Aprovação",
                    $"{chave} · {a.Etapa} · R$ {Fixo(a.Valor, 2)}{(a.Obs != "" ? " · " + a.Obs : "")}");
                return;
            }
            case "regra":
            {
                var v = d["versao"]?.Deserialize<RegraVersao>(Json);
                if (v is null) return;
                s.Versoes.Add(v);
                Aud("Regra alterada", $"Versão {v.Id} a partir de {v.VigenciaInicio}: {v.Motivo}");
                return;
            }
            case "rh":
            {
                var comp = Txt(d["comp"]); if (comp is null) return;
                if (!s.RhEnviados.Contains(comp)) s.RhEnviados.Add(comp);
                Aud("Enviar ao RH", $"Competência {comp}");
                return;
            }
            case "informarOcorrencias":
            {
                var eq = Txt(d["equipeId"]); var comp = Txt(d["comp"]); if (eq is null || comp is null) return;
                var pct = Num(d["pct"]);
                var oc = s.Ds["ocorrenciasSup"] as JsonObject ?? []; s.Ds["ocorrenciasSup"] = oc;
                var porComp = oc[eq] as JsonObject ?? []; oc[eq] = porComp;
                porComp[comp] = pct;
                Aud("Ocorrências informadas", $"{eq} · {comp}: {Fixo(pct * 100, 1)}% no prazo");
                return;
            }
            case "contestar":
                s.Contestacoes.Add(new Contestacao
                {
                    Id = e.Uid, Comp = Txt(d["comp"]) ?? "", Chave = Txt(d["chave"]) ?? "", LancId = Txt(d["lancId"]) ?? "", ProfId = Txt(d["profId"]) ?? "",
                    Autor = e.Autor ?? "", Texto = Txt(d["texto"]) ?? "", Data = data, Status = "aberta",
                });
                Aud("Contestação", $"{Txt(d["chave"])}: {Txt(d["texto"])}");
                return;
            case "responderContestacao":
            {
                var id = Txt(d["id"]);
                foreach (var c in s.Contestacoes.Where(c => c.Id == id)) { c.Status = Txt(d["status"]) ?? c.Status; c.Resposta = Txt(d["resposta"]); c.RespondidoPor = e.Autor ?? ""; }
                Aud("Contestação respondida", $"{Txt(d["status"])}: {Txt(d["resposta"])}");
                return;
            }
            case "importar":
            {
                var campo = Txt(d["campo"]);
                if (campo is null || !Importaveis.CampoChave.TryGetValue(campo, out var chave) || d["registros"] is not JsonArray regs) return;
                AplicarImportacao(s.Ds, campo, chave, regs);
                Aud("Importação manual", $"{Txt(d["nome"])}: {regs.Count} registro(s) do arquivo {Txt(d["arquivo"])}{(Txt(d["parte"]) is { } p ? $" (parte {p})" : "")}");
                return;
            }
            case "confirmarPagamento":
            {
                var comp = Txt(d["comp"]); if (comp is null) return;
                if (!s.RhPagos.Contains(comp)) s.RhPagos.Add(comp);
                Aud("Pagamento confirmado pelo RH", comp);
                return;
            }
            case "ajuste":
                s.Ajustes.Add(new Ajuste
                {
                    Id = e.Uid, Comp = Txt(d["comp"]) ?? "", ProfId = Txt(d["profId"]) ?? "", EquipeId = Txt(d["equipeId"]), Modulo = Txt(d["modulo"]) ?? "COM",
                    Valor = Num(d["valor"]), Motivo = Txt(d["motivo"]) ?? "", Autor = e.Autor ?? "", Data = data, Ref = Txt(d["ref"]),
                });
                Aud("Ajuste lançado", $"{Txt(d["profId"])} · {Txt(d["comp"])}: {Calculos.Js(Num(d["valor"]))} ({Txt(d["motivo"])})");
                return;
            case "completar":
                Completar(s, d, e, Aud);
                return;
            default:
                return;
        }
    }

    private static readonly Dictionary<string, string> RotuloArea = new()
    {
        ["carteira"] = "Carteira (Representante 2)", ["equipeRev"] = "Equipe da Revenda", ["metasRev"] = "Metas e margem da Revenda",
        ["equipeLic"] = "Equipe de Licitações", ["dsr"] = "DSR da localidade",
    };

    /// <summary>Dado completado pelo administrador (tela "Dados a completar"). Valor nulo remove.</summary>
    private static void Completar(Estado s, JsonObject d, Evento e, Action<string, string> aud)
    {
        var area = Txt(d["area"]); var chave = Txt(d["chave"]);
        if (area is null || chave is null || !RotuloArea.ContainsKey(area)) return;
        var man = s.Ds["manual"] as JsonObject ?? []; s.Ds["manual"] = man;
        var valor = d["valor"];
        if (area == "dsr")
        {
            var partes = chave.Split('|'); if (partes.Length < 2) return;
            var t = man["dsr"] as JsonObject ?? []; man["dsr"] = t;
            var m = t[partes[0]] as JsonObject ?? []; t[partes[0]] = m;
            if (valor is null) m.Remove(partes[1]); else m[partes[1]] = Num(valor);
        }
        else
        {
            var t = man[area] as JsonObject ?? []; man[area] = t;
            if (valor is null) t.Remove(chave);
            else if (valor is JsonObject vo) { var c = (JsonObject)vo.DeepClone(); c["autor"] = e.Autor; c["data"] = e.Ts; t[chave] = c; }
            else return;
        }
        var desc = valor is null ? "removido" : valor is JsonObject o ? Txt(o["codRep2"]) ?? Txt(o["nome"]) ?? "informado" : Txt(valor);
        aud("Dado completado pelo administrador", $"{RotuloArea[area]} · {chave}: {desc}");
    }

    /// <summary>Substitui pela chave (atualiza) ou acrescenta.</summary>
    public static void AplicarImportacao(JsonObject ds, string campo, string chave, JsonArray registros)
    {
        var atual = ds[campo] as JsonArray ?? [];
        var porChave = new Dictionary<string, JsonObject>();
        var ordem = new List<string>();
        foreach (var x in atual.OfType<JsonObject>())
        {
            var k = Txt(x[chave]) ?? ""; if (!porChave.ContainsKey(k)) ordem.Add(k);
            porChave[k] = (JsonObject)x.DeepClone();
        }
        foreach (var r in registros.OfType<JsonObject>())
        {
            var k = Txt(r[chave]) ?? "";
            if (!porChave.TryGetValue(k, out var x)) { ordem.Add(k); porChave[k] = x = []; }
            foreach (var (p, v) in r) x[p] = v?.DeepClone();
        }
        ds[campo] = new JsonArray(ordem.Select(k => (JsonNode)porChave[k]).ToArray());
    }

    /// <summary>Dados prontos para o cálculo.</summary>
    public static Dataset ParaCalculo(JsonObject ds) => ds.Deserialize<Dataset>(Json) ?? new Dataset();
}
