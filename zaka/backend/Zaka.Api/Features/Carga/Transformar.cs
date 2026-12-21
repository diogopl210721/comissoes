// Conversão pura (sem rede, sem banco) das linhas do Datasul nas tabelas entrada.* do contrato de dados.
// Entrada: linhas com os nomes de coluna originais do Datasul ("cod-rep", "cod-estabel"...).
// Saída: tabelas + avisos. Tudo o que não puder ser decidido vira aviso, nunca palpite.
using System.Globalization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Zaka.Api.Features.Carga;

using Linha = Dictionary<string, object?>;

public sealed class Resultado
{
    public Dictionary<string, List<Linha>> Tabelas { get; } = new();
    public List<string> Avisos { get; } = [];
}

public static partial class Transformar
{
    public static string Txt(object? v) => v switch
    {
        null => "",
        string s => s.Trim(),
        double d => d.ToString("R", CultureInfo.InvariantCulture).Trim(),
        IFormattable f => f.ToString(null, CultureInfo.InvariantCulture).Trim(),
        _ => v.ToString()?.Trim() ?? "",
    };
    public static string? Dia(object? v) { var s = Txt(v); return s == "" ? null : s[..Math.Min(10, s.Length)]; }
    private static string Minus(object? v) => Txt(v).ToLowerInvariant();
    [GeneratedRegex(@"(^|\s|-)(\p{L})")] private static partial Regex Inicio();
    public static string Titulo(object? s) => Inicio().Replace(Txt(s).ToLowerInvariant(), m => m.Groups[1].Value + m.Groups[2].Value.ToUpperInvariant());
    private static object? G(Linha l, string k) => l.TryGetValue(k, out var v) ? v : null;
    public static double Numero(object? v)
    {
        if (v is null) return 0;
        if (v is IConvertible c && v is not string) return c.ToDouble(CultureInfo.InvariantCulture);
        var s = Txt(v); if (s == "") return 0;
        return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : double.NaN;
    }
    private static double OuZero(double d) => double.IsFinite(d) ? d : 0;
    private static double Arred2(double d) => Math.Round(d * 100, MidpointRounding.AwayFromZero) / 100;

    /// <summary>Quantidade do Datasul vem como texto de várias posições ("480;480"): vale a primeira.</summary>
    public static double PrimeiraQuantidade(object? v)
    {
        var s = Txt(v).Split(';')[0].Replace(',', '.');
        if (s.Trim() == "") return 0;
        return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var n) ? n : double.NaN;
    }

    private static List<string> Lista(JsonNode? n) => n is JsonArray a ? a.Select(x => x is JsonValue v ? (v.TryGetValue<string>(out var s) ? s : v.ToJsonString()) : "").ToList() : [];
    private static string? Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;

    public static List<Linha> EscolherBases(List<Linha> estabelec, JsonObject cfg)
    {
        var inc = Lista(cfg["bases"]?["incluir"]).ToHashSet(); var exc = Lista(cfg["bases"]?["excluir"]).ToHashSet();
        var prefixo = (Str(cfg["bases"]?["nomeComeca"]) ?? "").ToLowerInvariant().Trim();
        return estabelec.Where(e =>
        {
            var cod = Txt(G(e, "cod-estabel"));
            if (exc.Contains(cod)) return false;
            return inc.Contains(cod) || (prefixo != "" && Minus(G(e, "nome")).StartsWith(prefixo));
        }).ToList();
    }

    private sealed class Pessoa
    {
        public required string Cod, Estab, Perfil, Modulo, Nome, Abrev, Email, Sup;
        public string? Deslig; public bool Ativo; public RegistroRh? Rh;
    }

    public static Resultado Cadastros(List<Linha> extRepres, List<Linha> repres, List<Linha> estabelec, JsonObject cfg, DateTime hoje, ListaRh? rh = null)
    {
        var res = new Resultado(); var avisos = res.Avisos;
        var bases = EscolherBases(estabelec, cfg);
        var baseCod = bases.Select(b => Txt(G(b, "cod-estabel"))).ToHashSet();
        var baseInfo = new Dictionary<string, Linha>(); foreach (var b in bases) baseInfo[Txt(G(b, "cod-estabel"))] = b;

        // regionais
        var regionalDaBase = new Dictionary<string, string>();
        var listaReg = (cfg["regionais"]?["lista"] as JsonArray)?.OfType<JsonObject>().ToList() ?? [];
        foreach (var r in listaReg) foreach (var b in Lista(r["bases"])) regionalDaBase[b] = Str(r["id"])!;
        var regionais = listaReg.Select(r => new Linha { ["id"] = Str(r["id"]), ["nome"] = Str(r["nome"]) }).ToList();
        var semRegional = bases.Where(b => !regionalDaBase.ContainsKey(Txt(G(b, "cod-estabel")))).ToList();
        if (semRegional.Count > 0) avisos.Add($"{semRegional.Count} base(s) sem regional definida em config.json (ficam em R0): {string.Join(", ", semRegional.Select(b => Txt(G(b, "cod-estabel"))))}");
        if (!regionais.Any(r => (string?)r["id"] == "R0")) regionais.Add(new Linha { ["id"] = "R0", ["nome"] = "Regional a definir" });
        string Reg(string estab) => regionalDaBase.TryGetValue(estab, out var r) ? r : "R0";

        var tabBases = bases.Select(b => new Linha
        {
            ["id"] = Txt(G(b, "cod-estabel")), ["nome"] = Titulo(G(b, "cidade")), ["uf"] = Txt(G(b, "estado")).ToUpperInvariant() is var uf && uf.Length > 2 ? uf[..2] : Txt(G(b, "estado")).ToUpperInvariant(),
            ["regional_id"] = Reg(Txt(G(b, "cod-estabel"))),
        }).ToList();

        // pessoas
        var nomes = new Dictionary<string, Linha>(); foreach (var r in repres) nomes[Txt(G(r, "cod-rep"))] = r;
        var pv = Lista(cfg["departamentosPosVendas"]).ToHashSet();
        var cargos = cfg["cargos"] as JsonObject ?? new JsonObject();
        var meses = cfg["mesesDesligados"] is JsonValue mv && mv.TryGetValue<int>(out var mm) ? mm : 13;
        var limite = hoje.AddMonths(-meses);
        var emailsPorUso = new Dictionary<string, int>();
        foreach (var r in repres) { var e = Minus(G(r, "e-mail")); if (e != "") emailsPorUso[e] = emailsPorUso.GetValueOrDefault(e) + 1; }

        int semBase = 0, desligadoAntigo = 0, semNome = 0, semRh = 0;
        var cargoIgnorado = new Dictionary<string, int>();
        var pessoas = new List<Pessoa>(); var vistos = new HashSet<string>(); var repetidos = new List<string>();
        foreach (var x in extRepres)
        {
            var cod = Txt(G(x, "cod-rep")); var estab = Txt(G(x, "cod-estabel"));
            // O ext-repres pode repetir o mesmo cod-rep (já visto em dado real): vale a primeira linha, o resto vira aviso.
            if (!vistos.Add(cod)) { repetidos.Add(cod); continue; }
            if (!baseCod.Contains(estab)) { semBase++; continue; }
            var cargoOrig = Minus(G(x, "cargo"));
            var perfil = Str(cargos[cargoOrig]);
            if (perfil is null) { var k = cargoOrig == "" ? "(vazio)" : cargoOrig; cargoIgnorado[k] = cargoIgnorado.GetValueOrDefault(k) + 1; continue; }
            if (!nomes.TryGetValue(cod, out var rep) || Txt(G(rep, "nome")) == "") { semNome++; continue; }
            var linhaRh = Rh.Buscar(rh, cod, Txt(G(rep, "nome")));
            if (linhaRh is not null) linhaRh.Achado = true;
            var deslig = (rh is not null ? linhaRh?.Desligamento : null) ?? Dia(G(rep, "dt-deslig"));
            if (deslig is not null && DateTime.TryParse(deslig, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var dd) && dd < limite) { desligadoAntigo++; continue; }
            // Com lista do RH, ela decide quem está ativo; quem não consta nela entra como inativo.
            var ativo = rh is not null ? (linhaRh?.Ativo ?? false) && deslig is null : deslig is null;
            if (rh is not null && linhaRh is null) semRh++;
            var modulo = cargoOrig == "consultor pv" || pv.Contains(Txt(G(x, "departamento"))) ? "PV" : "COM";
            pessoas.Add(new Pessoa
            {
                Cod = cod, Estab = estab, Perfil = perfil, Modulo = modulo, Deslig = deslig, Ativo = ativo, Rh = linhaRh,
                Nome = Txt(G(rep, "nome")), Abrev = Txt(G(rep, "nome-abrev")), Email = linhaRh?.Email ?? Minus(G(rep, "e-mail")),
                Sup = linhaRh?.Supervisor ?? Txt(G(x, "cod-super")),
            });
        }
        if (repetidos.Count > 0) avisos.Add($"{repetidos.Count} cod-rep repetido(s) no ext-repres (usada a primeira linha): {string.Join(", ", repetidos.Distinct())}");
        if (semBase > 0) avisos.Add($"{semBase} representante(s) fora das bases escolhidas (ou sem estabelecimento) não entraram");
        foreach (var (c, q) in cargoIgnorado) avisos.Add($"{q} representante(s) com cargo \"{c}\" ignorados pela regra de cargos");
        if (semNome > 0) avisos.Add($"{semNome} representante(s) sem cadastro em repres não entraram");

        // equipes: uma por supervisor
        var supervisores = pessoas.Where(p => p.Perfil == "supervisor").ToList();
        var supSet = supervisores.Select(s => s.Cod).ToHashSet();
        var consultores = pessoas.Where(p => p.Perfil == "consultor").ToList();
        // Identificador na plataforma: matrícula do RH, se houver (e única); senão o código do Datasul.
        var idDe = new Dictionary<string, string>(); var usados = new HashSet<string>();
        foreach (var p in pessoas)
        {
            var id = p.Rh?.Matricula ?? p.Cod;
            if (usados.Contains(id)) { avisos.Add($"Matrícula {id} repetida (cod-rep {p.Cod}): usado o código do Datasul"); id = p.Cod; }
            usados.Add(id); idDe[p.Cod] = id;
        }
        var posicoes = new Dictionary<string, int>();
        foreach (var c in consultores) if (supSet.Contains(c.Sup) && c.Ativo) posicoes[c.Sup] = posicoes.GetValueOrDefault(c.Sup) + 1;
        var tabEquipes = supervisores.Select(s => new Linha
        {
            ["id"] = $"EQ-{s.Cod}", ["nome"] = $"Equipe {Titulo(s.Abrev != "" ? s.Abrev : s.Nome)}", ["modulo"] = s.Modulo, ["base_id"] = s.Estab,
            ["regional_id"] = Reg(s.Estab), ["supervisor_matricula"] = idDe[s.Cod], ["posicoes"] = Math.Max(1, posicoes.GetValueOrDefault(s.Cod)),
        }).ToList();
        var semSup = consultores.Count(c => !supSet.Contains(c.Sup));
        if (semSup > 0) avisos.Add($"{semSup} consultor(es) sem supervisor válido (cod-super vazio ou fora das bases): ficam sem equipe");

        var tituloCargo = new Dictionary<string, string> { ["consultor"] = "Consultor(a)", ["supervisor"] = "Supervisor(a)", ["regional"] = "Gerente" };
        var tabProf = pessoas.Select(p =>
        {
            var b = baseInfo[p.Estab];
            var generico = p.Email != "" && emailsPorUso.GetValueOrDefault(p.Email) > 1;
            return new Linha
            {
                ["matricula"] = idDe[p.Cod], ["nome"] = Titulo(p.Nome), ["cargo"] = p.Perfil, ["modulo"] = p.Modulo,
                ["titulo"] = $"{tituloCargo.GetValueOrDefault(p.Perfil, p.Perfil)} · {Titulo(G(b, "cidade"))}",
                ["base_id"] = p.Estab, ["regional_id"] = Reg(p.Estab),
                ["equipe_id"] = p.Perfil == "supervisor" ? $"EQ-{p.Cod}" : p.Perfil == "consultor" && supSet.Contains(p.Sup) ? $"EQ-{p.Sup}" : null,
                ["localidade"] = $"{Titulo(G(b, "cidade"))}-{Txt(G(b, "estado")).ToUpperInvariant()}",
                ["usuario_salesforce"] = null, ["codigo_representante"] = p.Cod,
                ["email"] = p.Email != "" && !generico ? p.Email : $"{p.Cod}@sem-email.consigaz.invalid",
                ["ativo"] = p.Ativo ? 1 : 0, ["data_desligamento"] = p.Deslig,
            };
        }).ToList();
        if (rh is not null)
        {
            if (semRh > 0) avisos.Add($"{semRh} pessoa(s) do Datasul não constam na lista do RH: entraram como INATIVAS");
            var todos = rh.Quadro ? rh.PorMatricula.ToList() : rh.PorCodigo.ToList();
            var soRh = todos.Where(kv => kv.Value.Ativo && !kv.Value.Achado && (!rh.Quadro || Regex.IsMatch(kv.Value.Cargo ?? "", "consultor|vendedor|supervisor", RegexOptions.IgnoreCase)))
                .Select(kv => rh.Quadro ? $"{kv.Key} {(string.IsNullOrEmpty(kv.Value.Cargo) ? "" : $"({kv.Value.Cargo})")}".Trim() : kv.Key).ToList();
            if (soRh.Count > 0) avisos.Add($"{soRh.Count} pessoa(s) ativas na lista do RH não foram achadas no Datasul (base, cargo ou código): {string.Join(", ", soRh.Take(15))}{(soRh.Count > 15 ? "…" : "")}");
        }
        var semEmail = tabProf.Count(p => ((string)p["email"]!).EndsWith("@sem-email.consigaz.invalid"));
        if (semEmail > 0) avisos.Add($"{semEmail} pessoa(s) sem e-mail pessoal no Datasul (vazio ou compartilhado): entram com e-mail provisório e não conseguem entrar no sistema até o RH informar");

        foreach (var a in (cfg["acessosFixos"] as JsonArray)?.OfType<JsonObject>() ?? [])
            tabProf.Add(new Linha
            {
                ["matricula"] = Str(a["matricula"]), ["nome"] = Str(a["nome"]), ["cargo"] = Str(a["cargo"]), ["modulo"] = Str(a["modulo"]), ["titulo"] = Str(a["titulo"]) ?? Str(a["cargo"]),
                ["base_id"] = null, ["regional_id"] = null, ["equipe_id"] = null, ["localidade"] = null, ["usuario_salesforce"] = null, ["codigo_representante"] = null,
                ["email"] = (Str(a["email"]) ?? "").Trim().ToLowerInvariant(), ["ativo"] = 1, ["data_desligamento"] = null,
            });

        var tabReps = pessoas.Select(p => new Linha
        {
            ["codigo"] = p.Cod, ["nome"] = Titulo(p.Nome), ["ativo"] = p.Ativo ? 1 : 0, ["departamento"] = p.Modulo == "PV" ? "Pós-Vendas" : "Comercial",
            ["codigo_supervisor"] = supSet.Contains(p.Sup) ? p.Sup : null, // código do Datasul (não a matrícula)
        }).ToList();

        res.Tabelas["regionais"] = regionais; res.Tabelas["bases"] = tabBases; res.Tabelas["equipes"] = tabEquipes;
        res.Tabelas["profissionais"] = tabProf; res.Tabelas["representantes"] = tabReps;
        return res;
    }

    /// <summary>Linhas de nota (it-nota-fisc + nota-fiscal) -> entrada.vendas_revenda, agregadas. Item em maiúsculas.</summary>
    public static Resultado VendasRevenda(List<Linha> linhas, Dictionary<string, string>? rep2 = null)
    {
        rep2 ??= new();
        var res = new Resultado(); var acc = new Dictionary<string, Linha>(); var invalidas = 0;
        foreach (var l in linhas)
        {
            var qt = PrimeiraQuantidade(G(l, "qt-faturada"));
            if (!double.IsFinite(qt)) { invalidas++; continue; }
            var dia = Dia(G(l, "dt-emis-nota"));
            var comp = dia?[..Math.Min(7, dia.Length)];
            if (comp is null) { invalidas++; continue; }
            var item = Txt(G(l, "it-codigo")).ToUpperInvariant();
            var cli = Txt(G(l, "cod-emitente"));
            var chave = string.Join('|', comp, Txt(G(l, "cod-estabel")), cli, Txt(G(l, "cod-rep")), Txt(G(l, "cod-canal-venda")), item);
            if (!acc.TryGetValue(chave, out var o))
                acc[chave] = o = new Linha
                {
                    ["competencia"] = comp, ["cod_estabel"] = Txt(G(l, "cod-estabel")), ["cod_cliente"] = cli, ["cod_rep"] = Txt(G(l, "cod-rep")),
                    ["cod_rep2"] = rep2.TryGetValue(cli, out var r2) ? r2 : null, ["cod_canal"] = Txt(G(l, "cod-canal-venda")), ["item"] = item, ["quantidade"] = 0d, ["valor"] = 0d,
                };
            o["quantidade"] = (double)o["quantidade"]! + qt;
            o["valor"] = (double)o["valor"]! + OuZero(Numero(G(l, "vl-tot-item")));
        }
        if (invalidas > 0) res.Avisos.Add($"{invalidas} linha(s) de nota com quantidade ou data inválida não entraram");
        foreach (var o in acc.Values) o["valor"] = Arred2((double)o["valor"]!);
        res.Tabelas["vendas_revenda"] = acc.Values.ToList();
        return res;
    }

    // ---------- OS (ESOS0301) e acordos (ESOS0306) ----------
    private static readonly Dictionary<int, string> SitOs = new() { [7] = "Atendida", [16] = "Executada", [10] = "Cancelada" };
    [GeneratedRegex(@"\b([PB])\s?-?\s?(\d{2,5})\b")] private static partial Regex RecipienteRe();
    /// <summary>"Tanque Estacionario Vertical B-190 Class" -> B190; "Botijão P-13" -> P13</summary>
    public static string? RecipienteDaDescricao(object? desc)
    {
        var m = RecipienteRe().Match(Txt(desc).ToUpperInvariant());
        return m.Success ? $"{m.Groups[1].Value}{m.Groups[2].Value}" : null;
    }
    [GeneratedRegex(@"\s+")] private static partial Regex Espacos();
    [GeneratedRegex(@"\D")] private static partial Regex NaoDigito();
    private static int Inteiro(object? v) => double.IsFinite(Numero(v)) ? (int)Numero(v) : 0;

    /// <summary>Uma linha por OS. Item: o primeiro "Tanque..." (instalação de captação); sem tanque, o primeiro item.
    /// Representante: o do cadastro do cliente (é o que o relatório ESOS0301 mostra).
    /// Acordo: só "Atendida" quando o acordo é Normal (2) e a OS ligada a ele foi atendida; a data é a da conclusão da OS.</summary>
    public static Resultado OS(List<Linha> os, List<Linha> itens, Dictionary<string, string> descricoes, Dictionary<string, string> repCliente, List<Linha> acordos)
    {
        var res = new Resultado();
        var porOs = itens.GroupBy(i => Txt(G(i, "nr-ordem-servico"))).ToDictionary(g => g.Key, g => g.ToList());
        var ordens = new List<Linha>(); var osDoAcordo = new Dictionary<string, (string nr, string? data)>(); var semRep = 0;
        foreach (var o in os)
        {
            var nr = Txt(G(o, "nr-ordem-servico"));
            var its = (porOs.TryGetValue(nr, out var x) ? x : []).OrderBy(i => Numero(G(i, "nr-sequencia"))).ToList();
            string Desc(Linha i) => descricoes.TryGetValue(Txt(G(i, "it-codigo")).ToUpperInvariant(), out var d) ? Txt(d) : Txt(G(i, "it-codigo"));
            var escolhido = its.FirstOrDefault(i => Desc(i).StartsWith("tanque", StringComparison.OrdinalIgnoreCase)) ?? its.FirstOrDefault();
            var itemDesc = escolhido is not null ? Desc(escolhido) : $"Motivo {Txt(G(o, "cod-motivo"))}";
            var doItem = escolhido is null ? [] : its.Where(i => Txt(G(i, "it-codigo")) == Txt(G(escolhido, "it-codigo"))).ToList();
            var qtd = doItem.Sum(i => OuZero(Numero(G(i, "qt-remessa"))));
            var ret = doItem.Sum(i => OuZero(Numero(G(i, "qt-retorno"))));
            var temRep = repCliente.TryGetValue(Txt(G(o, "cod-emitente")), out var rep) && rep != "";
            if (!temRep) semRep++;
            var sit = SitOs.TryGetValue(Inteiro(G(o, "situacao")), out var s) ? s : "Aberta";
            var end = Espacos().Replace(Txt(G(o, "endereco")), " ");
            var cep = NaoDigito().Replace(Txt(G(o, "cep")), "");
            ordens.Add(new Linha
            {
                ["numero"] = nr, ["codigo_cliente"] = Txt(G(o, "cod-emitente")), ["motivo"] = Inteiro(G(o, "cod-motivo")), ["situacao"] = sit,
                ["data_conclusao"] = sit is "Atendida" or "Executada" ? Dia(G(o, "dt-conclusao-servico")) : null,
                ["item"] = itemDesc[..Math.Min(80, itemDesc.Length)], ["recipiente"] = escolhido is not null ? RecipienteDaDescricao(Desc(escolhido)) : null,
                ["quantidade"] = (int)Math.Round(qtd, MidpointRounding.AwayFromZero), ["codigo_representante"] = temRep ? rep : "",
                ["endereco_entrega"] = end == "" ? null : end[..Math.Min(200, end.Length)],
                ["cep"] = cep == "" ? null : cep[..Math.Min(9, cep.Length)], ["qt_retorno"] = (int)Math.Round(ret, MidpointRounding.AwayFromZero),
            });
            var ac = Inteiro(G(o, "nr-acordo-comercial"));
            if (ac != 0 && sit == "Atendida") osDoAcordo[ac.ToString(CultureInfo.InvariantCulture)] = (nr, Dia(G(o, "dt-conclusao-servico")));
        }
        if (semRep > 0) res.Avisos.Add($"{semRep} OS sem representante no cadastro do cliente");
        var sitAc = new Dictionary<int, string> { [1] = "Aberta", [2] = "Aberta", [3] = "Cancelada" };
        var lista = acordos.Select(a =>
        {
            var nr = Txt(G(a, "nr-acordo-comercial"));
            var tem = osDoAcordo.TryGetValue(nr, out var osAc);
            var n = Inteiro(G(a, "situacao"));
            var sit = n == 2 && tem ? "Atendida" : sitAc.GetValueOrDefault(n, "Aberta");
            return new Linha
            {
                ["numero"] = nr, ["codigo_cliente"] = Txt(G(a, "cod-emitente")), ["situacao"] = sit, ["data_conclusao"] = sit == "Atendida" ? osAc.data : null,
                ["valor_servico"] = Arred2(OuZero(Numero(G(a, "vl-servico")))), ["codigo_representante"] = Txt(G(a, "cod-rep")), ["parcelas"] = null, ["desconto_pct"] = null,
                ["os_numero"] = tem ? osAc.nr : null,
            };
        }).ToList();
        res.Tabelas["ordens_servico"] = ordens; res.Tabelas["acordos"] = lista;
        return res;
    }
}
