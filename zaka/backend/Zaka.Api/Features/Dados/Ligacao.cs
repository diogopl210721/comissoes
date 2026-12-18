// Monta o "dataset" que a plataforma (frontend) espera, a partir das tabelas de entrada.
// ONDE está cada informação vem do ligacao.json (nome da tabela ou view e, se preciso, o nome das colunas).
// Para ligar no banco da Consigaz, a TI muda só esse arquivo. O formato devolvido é o mesmo da versão anterior.
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Zaka.Api.Features.Dados;

public sealed record LinhaDiagnostico(string tabela, string origem, string situacao, int linhas, string? erro = null);

public sealed partial class Ligacao(IBanco banco, Configuracao cfg, ILogger<Ligacao> log)
{
    public object UltimoDiagnostico { get; private set; } = new { lidoEm = (string?)null, tabelas = Array.Empty<LinhaDiagnostico>() };

    private static readonly string[] Tabelas =
    [
        "regionais", "bases", "equipes", "profissionais", "contas", "captacoes", "ordens_servico",
        "representantes", "oportunidades_pecas", "ocorrencias", "ocorrencias_equipe", "recipientes", "faturamento", "metas_pv",
        "acordos", "posicoes_equipe", "dsr_localidade", "transferencias_equipe", "pagamentos_historicos",
        "licitacao_mes", "licitacao_contratos", "vendas_revenda",
        "revenda_equipe", "revenda_metas", "revenda_metas_consultor", "revenda_lancamentos", "licitacao_equipe",
    ];

    [GeneratedRegex(@"^[A-Za-z0-9_.\[\]""]+$")] private static partial Regex NomeSeguro();

    private JsonObject LerLigacao()
    {
        try { return JsonNode.Parse(File.ReadAllText(cfg.ArquivoLigacao))?.AsObject() ?? new JsonObject(); }
        catch { return new JsonObject(); }
    }

    // ---------- conversões (iguais às da versão anterior) ----------
    internal static string? S(object? v) => v switch
    {
        null => null,
        string x => x,
        bool x => x ? "true" : "false",
        DateTime x => x.ToString("ddd MMM dd yyyy HH:mm:ss", CultureInfo.InvariantCulture),
        IFormattable x => x.ToString(null, CultureInfo.InvariantCulture),
        _ => v.ToString(),
    };
    internal static double N(object? v) => v switch
    {
        null => 0,
        string x when x.Length == 0 => 0,
        string x => double.TryParse(x, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : double.NaN,
        bool x => x ? 1 : 0,
        IConvertible x => x.ToDouble(CultureInfo.InvariantCulture),
        _ => double.NaN,
    };
    internal static bool B(object? v) => v is true || (v is IConvertible c && v is not string && v is not bool && c.ToDouble(CultureInfo.InvariantCulture) == 1)
        || v is "1" or "t" or "true";
    internal static string? D(object? v) => v switch
    {
        null => null,
        DateTime x => x.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        DateOnly x => x.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        DateTimeOffset x => x.UtcDateTime.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        _ => S(v) is { Length: > 0 } s ? s[..Math.Min(10, s.Length)] : null,
    };
    private static JsonNode? Num(double d) => double.IsFinite(d) ? JsonValue.Create(d) : null;
    private static JsonNode? NumOuNulo(object? v) => v is null ? null : Num(N(v));
    private static object? G(Dictionary<string, object?> r, string k) => r.TryGetValue(k, out var v) ? v : null;

    /// <summary>Objeto JSON que omite as chaves marcadas como "some se vazio" (o undefined da versão anterior).</summary>
    private sealed class Obj
    {
        public readonly JsonObject O = new();
        public Obj Set(string k, JsonNode? v) { O[k] = v; return this; }
        public Obj Str(string k, object? v) { O[k] = S(v); return this; }
        public Obj Opt(string k, object? v) { if (S(v) is { } s) O[k] = s; return this; }
        public Obj Num(string k, object? v) { O[k] = Ligacao.Num(N(v)); return this; }
        public Obj OptNum(string k, object? v) { if (v is not null) O[k] = Ligacao.Num(N(v)); return this; }
        public Obj NulNum(string k, object? v) { O[k] = NumOuNulo(v); return this; }
        public Obj Bool(string k, bool v) { O[k] = v; return this; }
        public Obj Dia(string k, object? v) { O[k] = D(v); return this; }
    }

    private async Task<List<Dictionary<string, object?>>> LerTabela(string t, string origem, JsonObject lig)
    {
        var linhas = await banco.Consultar($"select * from {origem}");
        var ren = (lig["colunas"] as JsonObject)?[t] as JsonObject;
        if (ren is null || ren.Count == 0) return linhas;
        foreach (var r in linhas)
            foreach (var (esperado, naBaseNo) in ren)
            {
                var naBase = naBaseNo?.GetValue<string>();
                if (string.IsNullOrEmpty(naBase)) continue;
                r[esperado] = r.TryGetValue(naBase, out var v) ? v : G(r, naBase.ToLowerInvariant());
            }
        return linhas;
    }

    public async Task<JsonObject> Montar()
    {
        var lig = LerLigacao();
        var diag = new List<LinhaDiagnostico>();
        var lidas = new Dictionary<string, List<Dictionary<string, object?>>>();
        // Uma tabela com problema (view ainda não criada, permissão, coluna) NÃO derruba as outras: vira linha no diagnóstico.
        foreach (var t in Tabelas)
        {
            var origemNo = (lig["tabelas"] as JsonObject)?.TryGetPropertyValue(t, out var o) == true ? o : null;
            var temChave = (lig["tabelas"] as JsonObject)?.ContainsKey(t) == true;
            var origem = temChave ? origemNo?.GetValue<string>() ?? "" : $"entrada.{t}";
            if (string.IsNullOrEmpty(origem)) { diag.Add(new(t, "", "nao_ligada", 0)); lidas[t] = []; continue; }
            try
            {
                if (!NomeSeguro().IsMatch(origem)) throw new InvalidOperationException($"Nome inválido em ligacao.json: {origem}");
                var r = await LerTabela(t, origem, lig);
                diag.Add(new(t, origem, "ok", r.Count));
                lidas[t] = r;
            }
            catch (Exception e)
            {
                var erro = e.Message.Length > 300 ? e.Message[..300] : e.Message;
                diag.Add(new(t, origem, "erro", 0, erro));
                log.LogError("ligação {Tabela} ({Origem}): {Erro}", t, origem, erro);
                lidas[t] = [];
            }
        }
        UltimoDiagnostico = new { lidoEm = DateTime.UtcNow.ToString("o"), tabelas = diag.OrderBy(x => x.tabela, StringComparer.Ordinal).ToArray() };
        // Banco fora do ar (nenhuma tabela lida): erro de verdade, para não entregar nem fotografar uma base vazia.
        if (!diag.Any(x => x.situacao == "ok")) throw new InvalidOperationException("Sem acesso ao banco: nenhuma tabela de entrada pôde ser lida (veja /api/diagnostico)");
        return Converter(lidas);
    }

    /// <summary>Converte as linhas das tabelas de entrada no formato do frontend (público para os testes).</summary>
    public static JsonObject Converter(Dictionary<string, List<Dictionary<string, object?>>> l)
    {
        List<Dictionary<string, object?>> T(string n) => l.TryGetValue(n, out var x) ? x : [];
        JsonArray Map(string t, Func<Dictionary<string, object?>, Obj> f) => new(T(t).Select(r => (JsonNode)f(r).O).ToArray());

        var ocorrenciasSup = new JsonObject();
        foreach (var r in T("ocorrencias_equipe"))
        {
            var k = S(G(r, "equipe_id")) ?? "null";
            ((ocorrenciasSup[k] ??= new JsonObject()) as JsonObject)![S(G(r, "competencia")) ?? "null"] = Num(N(G(r, "pct_no_prazo")));
        }
        var metasPV = new JsonObject();
        foreach (var r in T("metas_pv"))
        {
            var k = S(G(r, "matricula")) ?? "null";
            ((metasPV[k] ??= new JsonObject()) as JsonObject)![S(G(r, "competencia")) ?? "null"] = Num(N(G(r, "meta_lucro_bruto")));
        }
        JsonObject Agrupar(string t, string chave, string sub, string valor)
        {
            var o = new JsonObject();
            foreach (var r in T(t))
            {
                var k = S(G(r, chave)) ?? "null";
                ((o[k] ??= new JsonObject()) as JsonObject)![S(G(r, sub)) ?? "null"] = Num(N(G(r, valor)));
            }
            return o;
        }
        var recipientes = new JsonObject();
        foreach (var r in T("recipientes")) recipientes[S(G(r, "codigo")) ?? "null"] = Num(N(G(r, "capacidade_kg")));

        return new JsonObject
        {
            ["regionais"] = Map("regionais", r => new Obj().Str("id", G(r, "id")).Str("nome", G(r, "nome"))),
            ["bases"] = Map("bases", r => new Obj().Str("id", G(r, "id")).Str("nome", G(r, "nome")).Str("uf", G(r, "uf")).Str("regionalId", G(r, "regional_id"))),
            ["equipes"] = Map("equipes", r => new Obj().Str("id", G(r, "id")).Str("nome", G(r, "nome")).Str("modulo", G(r, "modulo")).Opt("baseId", G(r, "base_id"))
                .Str("regionalId", G(r, "regional_id")).Str("supervisorId", G(r, "supervisor_matricula")).Num("posicoes", G(r, "posicoes"))),
            ["profissionais"] = Map("profissionais", r => new Obj().Str("id", G(r, "matricula")).Str("matricula", G(r, "matricula")).Str("nome", G(r, "nome")).Str("cargo", G(r, "cargo"))
                .Opt("modulo", G(r, "modulo")).Str("titulo", G(r, "titulo")).Opt("baseId", G(r, "base_id")).Opt("regionalId", G(r, "regional_id")).Opt("equipeId", G(r, "equipe_id"))
                .Opt("codSF", G(r, "usuario_salesforce")).Opt("codTotvs", G(r, "codigo_representante")).Str("email", G(r, "email")).Opt("localidade", G(r, "localidade"))
                .Bool("ativo", B(G(r, "ativo"))).Bool("desligado", Verdadeiro(G(r, "data_desligamento")) || !B(G(r, "ativo")))),
            ["contas"] = Map("contas", r => new Obj().Str("id", G(r, "id")).Str("codTotvs", G(r, "codigo_cliente_totvs")).Str("nome", G(r, "nome")).Str("documento", G(r, "documento"))
                .Str("segmento", G(r, "segmento")).Opt("tipoRegistro", G(r, "tipo_registro")).Str("cidade", G(r, "cidade")).Str("baseId", G(r, "base_id")).Str("endereco", G(r, "endereco")).Str("cep", G(r, "cep"))),
            ["captacoes"] = Map("captacoes", r => new Obj().Str("id", G(r, "id")).Str("contaId", G(r, "conta_id")).Str("vendedorSF", G(r, "vendedor_salesforce")).Str("recipiente", G(r, "recipiente"))
                .Num("qtd", G(r, "quantidade")).Num("consumo", G(r, "consumo_kg_mes")).Num("contratoMeses", G(r, "contrato_meses")).Str("nf", G(r, "nf_numero")).Dia("dataNf", G(r, "nf_data"))
                .Bool("assinado", B(G(r, "assinado"))).Dia("dataAssinatura", G(r, "data_assinatura")).Bool("novaCaptacao", B(G(r, "nova_captacao"))).Dia("criadoEm", G(r, "criado_em")).Bool("sync", true)),
            ["oportunidades"] = Map("oportunidades_pecas", r => new Obj().Str("id", G(r, "id")).Str("contaId", G(r, "conta_id")).Str("ownerSF", G(r, "vendedor_salesforce")).Set("tipo", "pecas")
                .Str("descricao", G(r, "descricao")).Num("valor", G(r, "valor")).Num("desconto", G(r, "desconto_pct")).Num("parcelas", G(r, "parcelas")).Str("proposta", G(r, "proposta"))
                .Dia("fechamento", G(r, "data_fechamento")).Str("osRef", G(r, "os_numero")).Bool("sync", true)),
            ["ocorrencias"] = Map("ocorrencias", r => new Obj().Str("id", G(r, "id")).Str("numero", G(r, "numero")).Str("contaId", G(r, "conta_id")).Str("ownerSF", G(r, "proprietario_salesforce"))
                .Str("tipo", G(r, "tipo")).Dia("abertura", G(r, "abertura")).Dia("conclusao", G(r, "conclusao")).Bool("noPrazo", B(G(r, "no_prazo"))).Str("recipiente", G(r, "recipiente"))
                .OptNum("qtd", G(r, "quantidade")).OptNum("baseKg", G(r, "base_kg")).OptNum("precoKg", G(r, "preco_kg")).OptNum("valor", G(r, "valor")).OptNum("consumoKgMes", G(r, "consumo_kg_mes"))
                .Str("clienteOriginal", G(r, "cliente_original")).Bool("sync", true)),
            ["acordos"] = Map("acordos", r => new Obj().Str("nr", G(r, "numero")).Str("codCliente", G(r, "codigo_cliente")).Str("situacao", G(r, "situacao")).Dia("dtConclusao", G(r, "data_conclusao"))
                .Num("valor", G(r, "valor_servico")).Str("codRepres", G(r, "codigo_representante")).OptNum("parcelas", G(r, "parcelas")).OptNum("desconto", G(r, "desconto_pct"))
                .Str("osRef", G(r, "os_numero")).Bool("sync", true)),
            ["os"] = Map("ordens_servico", r => new Obj().Str("nr", G(r, "numero")).Str("codCliente", G(r, "codigo_cliente")).Num("motivo", G(r, "motivo")).Str("situacao", G(r, "situacao"))
                .Dia("dtConclusao", G(r, "data_conclusao")).Str("item", G(r, "item")).Str("recipiente", G(r, "recipiente")).Num("qt", G(r, "quantidade")).Str("codRepres", G(r, "codigo_representante")).Bool("sync", true)),
            ["representantes"] = Map("representantes", r => new Obj().Str("cod", G(r, "codigo")).Str("nome", G(r, "nome")).Bool("ativo", B(G(r, "ativo"))).Str("departamento", G(r, "departamento")).Str("supervisorCod", G(r, "codigo_supervisor"))),
            ["faturamento"] = Map("faturamento", r => new Obj().Str("codRepres", G(r, "codigo_representante")).Str("mes", G(r, "competencia")).Num("kg", G(r, "kg")).Num("valor", G(r, "valor")).Num("custo", G(r, "custo"))),
            ["recipientes"] = recipientes,
            ["vendasRevenda"] = Map("vendas_revenda", r => new Obj()
                .Set("chave", string.Join('|', new[] { G(r, "competencia"), G(r, "cod_estabel"), G(r, "cod_cliente"), G(r, "cod_rep"), G(r, "cod_canal"), (S(G(r, "item")) ?? "").ToUpperInvariant() }.Select(x => S(x) ?? "null")))
                .Str("competencia", G(r, "competencia")).Str("codEstabel", G(r, "cod_estabel")).Str("codCliente", G(r, "cod_cliente")).Str("codRep", G(r, "cod_rep")).Opt("codRep2", G(r, "cod_rep2"))
                .Str("codCanal", G(r, "cod_canal")).Str("item", G(r, "item")).Num("quantidade", G(r, "quantidade")).Num("valor", G(r, "valor"))),
            ["revendaEquipe"] = Map("revenda_equipe", r => new Obj().Set("chave", $"{S(G(r, "cod_estabel")) ?? "null"}|{S(G(r, "cod_rep")) ?? "null"}").Str("codEstabel", G(r, "cod_estabel")).Str("codRep", G(r, "cod_rep"))
                .Str("funcao", G(r, "funcao")).Str("nome", G(r, "nome")).Str("matricula", G(r, "matricula")).Bool("ativo", G(r, "ativo") is null || B(G(r, "ativo")))),
            ["revendaMetas"] = Map("revenda_metas", r => new Obj().Set("chave", $"{S(G(r, "competencia")) ?? "null"}|{S(G(r, "cod_estabel")) ?? "null"}").Str("competencia", G(r, "competencia")).Str("codEstabel", G(r, "cod_estabel"))
                .Num("metaP13", G(r, "meta_p13")).Num("metaP20", G(r, "meta_p20")).Num("metaP45", G(r, "meta_p45")).NulNum("metaIndKg", G(r, "meta_ind_kg")).Num("lbOrcadoP13", G(r, "lb_orcado_p13"))
                .Num("lbOrcadoInd", G(r, "lb_orcado_ind")).NulNum("margemRealP13", G(r, "margem_real_p13")).NulNum("margemRealInd", G(r, "margem_real_ind"))),
            ["revendaMetasConsultor"] = Map("revenda_metas_consultor", r => new Obj().Set("chave", $"{S(G(r, "competencia")) ?? "null"}|{S(G(r, "cod_rep")) ?? "null"}").Str("competencia", G(r, "competencia")).Str("codRep", G(r, "cod_rep"))
                .Num("P13", G(r, "meta_p13")).Num("P20", G(r, "meta_p20")).Num("P45", G(r, "meta_p45")).Num("P90", G(r, "meta_p90"))),
            ["revendaLancamentos"] = Map("revenda_lancamentos", r => new Obj()
                .Set("chave", $"{S(G(r, "competencia")) ?? "null"}|{S(G(r, "cod_rep")) ?? "null"}|{S(G(r, "tipo")) ?? "null"}|{FormatNum(N(G(r, "seq")))}")
                .Str("competencia", G(r, "competencia")).Str("codRep", G(r, "cod_rep")).Str("tipo", G(r, "tipo")).Num("seq", G(r, "seq")).Num("quantidade", G(r, "quantidade")).Num("valor", G(r, "valor"))
                .Str("classe", G(r, "classe")).Str("cliente", G(r, "cliente")).Str("observacao", G(r, "observacao"))),
            ["licitacaoEquipe"] = Map("licitacao_equipe", r => new Obj().Str("matricula", G(r, "matricula")).Str("nome", G(r, "nome")).Str("papel", G(r, "papel")).Str("localidade", G(r, "localidade"))
                .Bool("ativo", G(r, "ativo") is null || B(G(r, "ativo")))),
            ["licitacaoMes"] = Map("licitacao_mes", r => new Obj().Str("competencia", G(r, "competencia")).Num("tabela", G(r, "tabela")).Num("objetivoKg", G(r, "objetivo_kg"))),
            ["licitacaoContratos"] = Map("licitacao_contratos", r => new Obj().Str("competencia", G(r, "competencia")).Str("bloco", G(r, "bloco")).Num("seq", G(r, "seq")).Opt("codCliente", G(r, "cod_cliente"))
                .Str("cliente", G(r, "cliente")).Opt("tipo", G(r, "tipo")).OptNum("preco", G(r, "preco"))
                .Set("tanques", new JsonObject { ["b190"] = Num(N(G(r, "b190"))), ["b500"] = Num(N(G(r, "b500"))), ["b1000"] = Num(N(G(r, "b1000"))), ["b2000"] = Num(N(G(r, "b2000"))), ["b4000"] = Num(N(G(r, "b4000"))) })
                .Num("p13", G(r, "p13")).Num("p20", G(r, "p20")).Num("p45", G(r, "p45")).Num("p90", G(r, "p90")).OptNum("vigenciaMeses", G(r, "vigencia_meses"))
                .OptNum("precoAnterior", G(r, "preco_anterior")).OptNum("precoMajorado", G(r, "preco_majorado")).OptNum("consumoRestanteKg", G(r, "consumo_restante_kg"))
                .OptNum("valor", G(r, "valor")).Opt("nf", G(r, "nf")).Opt("descricao", G(r, "descricao"))),
            ["metasPV"] = metasPV,
            ["ocorrenciasSup"] = ocorrenciasSup,
            ["posicoesMes"] = Agrupar("posicoes_equipe", "equipe_id", "competencia", "posicoes"),
            ["dsrLocalidade"] = Agrupar("dsr_localidade", "localidade", "competencia", "pct_dsr"),
            ["transferenciasEquipe"] = Map("transferencias_equipe", r => new Obj().Str("profId", G(r, "matricula")).Str("equipeOrigem", G(r, "equipe_origem")).Str("equipeDestino", G(r, "equipe_destino"))
                .Str("vigencia", G(r, "vigencia")).Opt("observacao", G(r, "observacao"))),
            ["pagosHistoricos"] = Map("pagamentos_historicos", r => new Obj().Str("tipo", G(r, "tipo")).Str("comp", G(r, "competencia")).Str("parcela", G(r, "parcela")).Opt("codCliente", G(r, "codigo_cliente"))
                .Opt("endereco", G(r, "endereco")).Opt("cep", G(r, "cep")).Opt("recipiente", G(r, "recipiente")).Opt("ocorrencia", G(r, "ocorrencia")).Opt("proposta", G(r, "proposta"))
                .Opt("os", G(r, "os_numero")).Opt("acordo", G(r, "acordo"))),
        };
    }

    private static bool Verdadeiro(object? v) => v switch { null => false, string s => s.Length > 0, bool b => b, _ => true };
    private static string FormatNum(double d) => double.IsFinite(d) ? d.ToString("R", CultureInfo.InvariantCulture) : "NaN";

    public static string Json(JsonNode n) => n.ToJsonString(new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
}
