// Testes do backend (escopo por perfil, permissões, sessão, senha e carga do Datasul).
// Mesmos casos da versão anterior em Node, mais os de compatibilidade (senha e sessão já gravadas continuam valendo).
using System.Reflection;
using System.Text.Json.Nodes;
using ConsigazComissoes;
using ConsigazComissoes.Carga;
using ConsigazComissoes.Regras;
using ConsigazComissoes.Seguranca;

[AttributeUsage(AttributeTargets.Method)] sealed class TesteAttribute : Attribute;
sealed class Falha(string m) : Exception(m);

static class Verificar
{
    public static void Igual<T>(T esperado, T obtido, string? oQue = null)
    {
        if (!EqualityComparer<T>.Default.Equals(esperado, obtido)) throw new Falha($"{oQue ?? "valor"}: esperado {esperado}, veio {obtido}");
    }
    public static void Verdade(bool c, string oQue) { if (!c) throw new Falha(oQue); }
    public static void Lista(IEnumerable<string?> esperado, IEnumerable<string?> obtido, string oQue)
    {
        var a = string.Join(",", esperado); var b = string.Join(",", obtido);
        if (a != b) throw new Falha($"{oQue}: esperado [{a}], veio [{b}]");
    }
    public static void Lanca(Action a, string trecho)
    {
        try { a(); } catch (Exception e) { if (!e.Message.Contains(trecho)) throw new Falha($"erro sem \"{trecho}\": {e.Message}"); return; }
        throw new Falha($"esperava erro com \"{trecho}\"");
    }
}

static class Programa
{
    static int Main()
    {
        var testes = typeof(Programa).Assembly.GetTypes().SelectMany(t => t.GetMethods(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic))
            .Where(m => m.GetCustomAttribute<TesteAttribute>() is not null).OrderBy(m => m.DeclaringType!.Name).ThenBy(m => m.MetadataToken).ToList();
        var falhas = 0;
        foreach (var m in testes)
        {
            try { var r = m.Invoke(null, null); if (r is Task t) t.GetAwaiter().GetResult(); Console.WriteLine($"  ok   {m.DeclaringType!.Name} · {m.Name}"); }
            catch (Exception e)
            {
                falhas++;
                var erro = e is TargetInvocationException { InnerException: { } i } ? i : e;
                Console.WriteLine($"  FALHOU {m.DeclaringType!.Name} · {m.Name}: {erro.Message}");
            }
        }
        Console.WriteLine($"\n{testes.Count - falhas} de {testes.Count} testes passaram");
        return falhas == 0 ? 0 : 1;
    }
}

static class TestesSeguranca
{
    [Teste] static void SenhaGravadaPelaVersaoAnteriorContinuaValendo()
    {
        const string hashNode = "scrypt$0123456789abcdef0123456789abcdef$d2e426cf173420dc902487bcd4ffa7c29ecb4cf3d807f80be90fce4f377deae6";
        Verificar.Verdade(Senha.Conferir("teste1234", hashNode), "senha certa aceita");
        Verificar.Verdade(!Senha.Conferir("teste12345", hashNode), "senha errada recusada");
        Verificar.Verdade(!Senha.Conferir("teste1234", null), "usuário inexistente recusado");
        Verificar.Verdade(!Senha.Conferir("x", "md5$a$b"), "formato desconhecido recusado");
    }
    [Teste] static void SenhaNovaConfere()
    {
        var h = Senha.Gerar("Abc!2026");
        Verificar.Verdade(h.StartsWith("scrypt$") && Senha.Conferir("Abc!2026", h), "nova senha");
        Verificar.Verdade(Senha.Gerar("Abc!2026") != h, "sal diferente a cada senha");
    }
    [Teste] static void SessaoAssinadaVenceEFalsificacaoERecusada()
    {
        Environment.SetEnvironmentVariable("SEGREDO_SESSAO", "teste-local-abcdefghijklmnopqrstuvwxyz0123");
        var s = new Sessao(new Configuracao());
        var v = s.Criar("7100");
        Verificar.Igual("7100", s.Verificar(v), "sessão válida");
        Verificar.Igual(null, s.Verificar(v.Replace("7100|", "9999|")), "matrícula trocada");
        Verificar.Igual(null, s.Verificar(s.Criar("7100", DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 13 * 3600)), "sessão vencida");
        Verificar.Igual(null, s.Verificar("lixo"), "cookie malformado");
        // cookie gerado pela versão anterior (Node) com o mesmo segredo continua válido
        var node = "7100|4102444800.ALS_7mYhFlQszU5E4anWCQvUC890Uv5p4U-D-Xn0boM";
        Verificar.Igual("7100", s.Verificar(node), "cookie da versão anterior");
    }
}

static class TestesEscopo
{
    static JsonObject Ds() => JsonNode.Parse("""
    {
      "regionais": [{ "id": "r1" }, { "id": "r2" }],
      "bases": [{ "id": "CAN", "regionalId": "r2" }, { "id": "ARA", "regionalId": "r1" }],
      "equipes": [{ "id": "e1", "baseId": "CAN", "regionalId": "r2", "supervisorId": "s1" }, { "id": "e2", "baseId": "ARA", "regionalId": "r1", "supervisorId": "s2" }],
      "profissionais": [
        { "id": "c1", "cargo": "consultor", "baseId": "CAN", "equipeId": "e1", "codSF": "sf1", "codTotvs": "t1", "email": "c1@x", "matricula": "c1" },
        { "id": "c2", "cargo": "consultor", "baseId": "CAN", "equipeId": "e1", "codSF": "sf2", "email": "c2@x", "matricula": "c2" },
        { "id": "c3", "cargo": "consultor", "baseId": "ARA", "equipeId": "e2", "codSF": "sf3", "email": "c3@x", "matricula": "c3" },
        { "id": "s1", "cargo": "supervisor", "baseId": "CAN", "email": "s1@x" },
        { "id": "p", "cargo": "presidente" }, { "id": "rg", "cargo": "regional", "regionalId": "r1" }
      ],
      "contas": [{ "id": "a", "baseId": "CAN", "codTotvs": "10" }, { "id": "b", "baseId": "ARA", "codTotvs": "20" }],
      "captacoes": [{ "id": 1, "vendedorSF": "sf1", "contaId": "a" }, { "id": 2, "vendedorSF": "sf3", "contaId": "b" }],
      "oportunidades": [], "ocorrencias": [], "os": [{ "nr": 1, "codCliente": "10" }, { "nr": 2, "codCliente": "20" }], "acordos": [], "representantes": [], "faturamento": [],
      "vendasRevenda": [{ "codEstabel": "CAN" }, { "codEstabel": "ARA" }], "revendaEquipe": [], "revendaMetas": [], "revendaMetasConsultor": [], "revendaLancamentos": [],
      "licitacaoEquipe": [{ "matricula": "L1" }], "licitacaoMes": [{ "competencia": "2026-10" }], "licitacaoContratos": [{ "cliente": "x" }]
    }
    """)!.AsObject();
    static JsonObject Quem(JsonObject ds, string id) => Escopo.Lista(ds, "profissionais").First(p => Escopo.Txt(p, "id") == id);
    static IEnumerable<string?> Ids(JsonObject d, string k, string campo = "id") => Escopo.Lista(d, k).Select(x => x[campo]?.ToJsonString().Trim('"'));

    [Teste] static void PresidenteVeTudo() { var ds = Ds(); Verificar.Verdade(ReferenceEquals(Escopo.Dataset(ds, Quem(ds, "p")), ds), "presidente recebe o dataset inteiro"); }
    [Teste] static void ConsultorSoRecebeAPropriaBase()
    {
        var ds = Ds(); var d = Escopo.Dataset(ds, Quem(ds, "c1"))!;
        Verificar.Lista(["1"], Ids(d, "captacoes"), "captações");
        Verificar.Lista(["1"], Ids(d, "os", "nr"), "OS");
        Verificar.Igual(1, Escopo.Lista(d, "vendasRevenda").Count(), "vendas da Revenda");
        Verificar.Lista(["c1", "c2", "s1"], Ids(d, "profissionais").OrderBy(x => x), "profissionais");
        Verificar.Igual("", Escopo.Txt(Escopo.Lista(d, "profissionais").First(p => Escopo.Txt(p, "id") == "c2"), "email"), "e-mail de colega");
        Verificar.Igual("c1@x", Escopo.Txt(Escopo.Lista(d, "profissionais").First(p => Escopo.Txt(p, "id") == "c1"), "email"), "o próprio e-mail");
        Verificar.Igual(0, Escopo.Lista(d, "licitacaoContratos").Count(), "sem Licitações");
    }
    [Teste] static void RegionalSoAPropriaRegional()
    {
        var ds = Ds(); var d = Escopo.Dataset(ds, Quem(ds, "rg"))!;
        Verificar.Lista(["ARA"], Ids(d, "bases"), "bases");
        Verificar.Lista(["2"], Ids(d, "captacoes"), "captações");
    }
    [Teste] static void QuemEstaEmLicitacoesRecebeLicitacoes()
    {
        var d = Escopo.Dataset(Ds(), JsonNode.Parse("""{ "id": "L1", "matricula": "L1", "cargo": "consultor" }""")!.AsObject())!;
        Verificar.Igual(1, Escopo.Lista(d, "licitacaoContratos").Count(), "contratos de Licitações");
    }
    [Teste] static void ConsultorNaoRecebeAjustesDeColegas()
    {
        var ds = Ds();
        var evs = JsonNode.Parse("""
          [{ "uid": "u1", "tipo": "ajuste", "dados": { "profId": "c2" } }, { "uid": "u2", "tipo": "ajuste", "dados": { "profId": "c1" } }, { "uid": "u3", "tipo": "contestar", "dados": { "profId": "c2" } },
           { "uid": "u4", "tipo": "responderContestacao", "dados": { "id": "u3" } }, { "uid": "u5", "tipo": "aprovacao", "dados": {} }]
        """)!.AsArray().OfType<JsonObject>().ToList();
        Verificar.Lista(["u2", "u5"], Escopo.Eventos(evs, Quem(ds, "c1")).Select(e => Escopo.Txt(e, "uid")), "eventos do consultor");
    }
}

static class TestesPermissoes
{
    static readonly JsonObject Ds = JsonNode.Parse("""
      { "equipes": [{ "id": "e1", "supervisorId": "s1", "regionalId": "r1", "modulo": "COM" }] }
    """)!.AsObject();
    static JsonObject P(string json) => JsonNode.Parse(json)!.AsObject();

    [Teste] static void SoAdministradorMexeEmRegra()
    {
        Verificar.Igual(null, Permissoes.Autorizar("regra", null, P("""{ "id": "a", "cargo": "admin" }"""), Ds), "admin");
        Verificar.Igual("Somente o administrador", Permissoes.Autorizar("completar", null, P("""{ "id": "c", "cargo": "consultor" }"""), Ds), "consultor");
    }
    [Teste] static void ConsultorSoContestaOQueEDele()
    {
        var c = P("""{ "id": "c1", "cargo": "consultor" }""");
        Verificar.Igual(null, Permissoes.Autorizar("contestar", P("""{ "profId": "c1" }"""), c, Ds), "o próprio");
        Verificar.Igual("Você só pode contestar os seus lançamentos", Permissoes.Autorizar("contestar", P("""{ "profId": "c2" }"""), c, Ds), "de colega");
    }
    [Teste] static void AprovacaoSegueAEtapaEAEquipe()
    {
        var dados = P("""{ "chave": "2026-11|e1", "evento": { "etapa": "supervisor" } }""");
        Verificar.Igual(null, Permissoes.Autorizar("aprovacao", dados, P("""{ "id": "s1", "cargo": "supervisor" }"""), Ds), "supervisor da equipe");
        Verificar.Igual("Só o supervisor da equipe aprova esta etapa", Permissoes.Autorizar("aprovacao", dados, P("""{ "id": "s9", "cargo": "supervisor" }"""), Ds), "outro supervisor");
        Verificar.Igual("Somente o administrador reabre um fechamento", Permissoes.Autorizar("aprovacao", P("""{ "chave": "2026-11|e1", "evento": { "etapa": "reabertura" } }"""), P("""{ "id": "g", "cargo": "gg", "modulo": "COM" }"""), Ds), "reabertura");
        Verificar.Igual("Equipe não encontrada", Permissoes.Autorizar("aprovacao", P("""{ "chave": "2026-11|zz" }"""), P("""{ "id": "a", "cargo": "admin" }"""), Ds), "equipe inexistente");
    }
    [Teste] static void DesligadoEBloqueado() =>
        Verificar.Igual("Usuário desligado: acesso bloqueado", Permissoes.Autorizar("contestar", null, P("""{ "id": "c1", "cargo": "consultor", "desligado": true }"""), Ds), "desligado");
    [Teste] static void AutorDaAprovacaoVemDaSessao()
    {
        var d = Permissoes.CarimbarAutor("aprovacao", P("""{ "evento": { "userId": "forjado" } }"""), P("""{ "id": "s1" }"""));
        Verificar.Igual("s1", Escopo.Txt(d["evento"], "userId"), "autor");
    }
}

static class TestesCarga
{
    static readonly JsonObject Cfg = Montar();
    static JsonObject Montar()
    {
        var c = JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "carga.json")))!.AsObject();
        c["regionais"] = JsonNode.Parse("""{ "lista": [{ "id": "R1", "nome": "Regional 1", "bases": ["6"] }] }""");
        return c;
    }
    static Dictionary<string, object?> L(params (string k, object? v)[] xs) => xs.ToDictionary(x => x.k, x => x.v);
    static readonly List<Dictionary<string, object?>> Estabelec =
    [
        L(("cod-estabel", "6"), ("nome", "Consigaz Distribuidora de Gas Ltda"), ("cidade", "CANOAS"), ("estado", "rs")),
        L(("cod-estabel", "10001"), ("nome", "U2-PAR PARTICIPACOES LTDA."), ("cidade", "Barueri"), ("estado", "SP")),
    ];
    static Dictionary<string, object?> X(long cod, long sup, string estab, string cargo, string dep = "0") => L(("cod-rep", cod), ("cod-super", sup), ("cod-estabel", estab), ("cargo", cargo), ("departamento", dep));
    static readonly List<Dictionary<string, object?>> ExtRepres =
    [
        X(100, 0, "6", "Gerente"), X(200, 0, "6", "SUPERVISOR"), X(301, 200, "6", "VENDEDOR"), X(302, 200, "6", "Vendedor"), X(303, 0, "6", "Vendedor"),
        X(304, 200, "6", "Consultor PV", "13104"), X(305, 200, "6", "Executivo GC"), X(306, 200, "6", "Vendedor"), X(400, 0, "10001", "Vendedor"), X(500, 0, "", "Vendedor"),
    ];
    static Dictionary<string, object?> R(long cod, string nome, string abrev, string? deslig, string email) => L(("cod-rep", cod), ("nome", nome), ("nome-abrev", abrev), ("dt-deslig", deslig), ("e-mail", email));
    static readonly List<Dictionary<string, object?>> Repres =
    [
        R(100, "ANA GERENTE", "ana", null, "ana@teste.local"), R(200, "BRUNO SUPERVISOR", "bruno", null, "bruno@teste.local"),
        R(301, "CARLA VENDEDORA", "carla", null, "comercial@teste.local"), R(302, "DIEGO VENDEDOR", "diego", null, "comercial@teste.local"),
        R(303, "ELIANA SEM EQUIPE", "eliana", null, ""), R(304, "FABIO POS VENDAS", "fabio", null, "fabio@teste.local"),
        R(305, "GUSTAVO EXECUTIVO", "gus", null, ""), R(306, "HELENA ANTIGA", "helena", "2020-01-10 00:00:00.0", ""), R(400, "FORA DA BASE", "x", null, ""),
    ];
    static readonly DateTime Hoje = new(2026, 12, 9);
    static Resultado Cad(ListaRh? rh = null, JsonObject? cfg = null, List<Dictionary<string, object?>>? ext = null) => Transformar.Cadastros(ext ?? ExtRepres, Repres, Estabelec, cfg ?? Cfg, Hoje, rh);
    static Dictionary<string, Dictionary<string, object?>> PorMat(Resultado r) => r.Tabelas["profissionais"].ToDictionary(x => (string)x["matricula"]!);

    [Teste] static void SoBasesOperacionais()
    {
        var b = Cad().Tabelas["bases"].Single();
        Verificar.Igual("6|Canoas|RS|R1", $"{b["id"]}|{b["nome"]}|{b["uf"]}|{b["regional_id"]}", "base");
    }
    [Teste] static void CargoViraPerfil()
    {
        var p = PorMat(Cad());
        Verificar.Igual("regional", p["100"]["cargo"]); Verificar.Igual("supervisor", p["200"]["cargo"]);
        Verificar.Igual("consultor", p["301"]["cargo"]); Verificar.Igual("COM", p["301"]["modulo"]); Verificar.Igual("PV", p["304"]["modulo"]);
        Verificar.Verdade(!p.ContainsKey("305"), "Executivo GC ignorado");
    }
    [Teste] static void ForaDaBaseEDesligadoAntigoNaoEntram()
    {
        var p = PorMat(Cad());
        foreach (var c in new[] { "306", "400", "500" }) Verificar.Verdade(!p.ContainsKey(c), $"{c} não entra");
    }
    [Teste] static void EquipeNasceDoSupervisor()
    {
        var r = Cad(); var e = r.Tabelas["equipes"].Single(); var p = PorMat(r);
        Verificar.Igual("EQ-200|200|6|R1|3", $"{e["id"]}|{e["supervisor_matricula"]}|{e["base_id"]}|{e["regional_id"]}|{e["posicoes"]}", "equipe");
        Verificar.Igual("EQ-200", p["301"]["equipe_id"]); Verificar.Igual(null, p["303"]["equipe_id"]);
    }
    [Teste] static void EmailCompartilhadoViraProvisorio()
    {
        var p = PorMat(Cad());
        Verificar.Igual("ana@teste.local", p["100"]["email"]);
        Verificar.Igual("301@sem-email.consigaz.invalid", p["301"]["email"]);
        Verificar.Igual("303@sem-email.consigaz.invalid", p["303"]["email"]);
    }
    [Teste] static void AvisosDizemOQueFicouDeFora()
    {
        var a = string.Join("\n", Cad().Avisos);
        Verificar.Verdade(a.Contains("sem supervisor válido") && a.Contains("executivo gc") && a.Contains("e-mail pessoal"), "avisos");
    }
    [Teste] static void RepresentanteComDepartamentoESupervisor()
    {
        var x = Cad().Tabelas["representantes"].Single(r => (string)r["codigo"]! == "304");
        Verificar.Igual("Pós-Vendas|200|1", $"{x["departamento"]}|{x["codigo_supervisor"]}|{x["ativo"]}");
    }
    [Teste] static void CodRepRepetidoNaoDuplica()
    {
        var r = Cad(ext: [.. ExtRepres, X(100, 0, "6", "Supervisor")]);
        Verificar.Igual(1, r.Tabelas["profissionais"].Count(x => (string)x["matricula"]! == "100"));
        Verificar.Igual("regional", PorMat(r)["100"]["cargo"]);
        Verificar.Verdade(string.Join("\n", r.Avisos).Contains("repetido"), "aviso de repetido");
    }
    [Teste] static void AcessosFixosEntramComoConfigurados()
    {
        var c = (JsonObject)Cfg.DeepClone();
        c["acessosFixos"] = JsonNode.Parse("""[{ "matricula": "0001", "nome": "Fulano", "cargo": "presidente", "email": "FULANO@teste.local" }]""");
        var p = PorMat(Cad(cfg: c))["0001"];
        Verificar.Igual("presidente|fulano@teste.local|1", $"{p["cargo"]}|{p["email"]}|{p["ativo"]}");
    }

    const string Csv = "﻿Código;Matrícula;Situação;E-mail;Desligamento;Supervisor\n100;9100;Ativo;ANA@teste.local;;\n200;9200;Ativo;bruno@teste.local;;\n"
        + "301;9301;Afastado;carla@teste.local;;200\n302;9302;Desligado;diego@teste.local;15/11/2026;\n303;9303;Ativo;e-mail-ruim;;200\n777;9777;Ativo;fantasma@teste.local;;\n";
    static ListaRh RhCsv() => Rh.LerLista(Rh.LinhasCsv(Csv));

    [Teste] static void LeCsvDoRhComAcentoEDataBrasileira()
    {
        var rh = RhCsv();
        var x = rh.PorCodigo["302"];
        Verificar.Igual("False|2026-11-15|9302", $"{x.Ativo}|{x.Desligamento}|{x.Matricula}");
        Verificar.Igual("ana@teste.local", rh.PorCodigo["100"].Email);
        Verificar.Verdade(string.Join(" ", rh.Avisos).Contains("1 e-mail"), "aviso de e-mail inválido");
    }
    [Teste] static void ListaDoRhExigeCodigoESituacao() => Verificar.Lanca(() => Rh.LerLista(Rh.LinhasCsv("nome;email\nx;y")), "codigo");
    [Teste] static void ListaDoRhDecideAtivoMatriculaEEmail()
    {
        var r = Cad(RhCsv()); var p = r.Tabelas["profissionais"].ToDictionary(x => (string)x["codigo_representante"]!);
        Verificar.Igual("9100|ana@teste.local|1", $"{p["100"]["matricula"]}|{p["100"]["email"]}|{p["100"]["ativo"]}");
        Verificar.Igual("1|carla@teste.local", $"{p["301"]["ativo"]}|{p["301"]["email"]}");
        Verificar.Igual("0|2026-11-15", $"{p["302"]["ativo"]}|{p["302"]["data_desligamento"]}");
        Verificar.Igual(0, p["304"]["ativo"]);
        Verificar.Igual("303@sem-email.consigaz.invalid", p["303"]["email"]);
        var a = string.Join("\n", r.Avisos);
        Verificar.Verdade(a.Contains("não constam na lista do RH") && a.Contains("777"), "avisos do RH");
        var e = r.Tabelas["equipes"][0];
        Verificar.Igual("9200|2", $"{e["supervisor_matricula"]}|{e["posicoes"]}", "equipe com matrícula do RH");
        Verificar.Igual("EQ-200", p["303"]["equipe_id"], "vínculo corrigido pelo RH");
    }
    [Teste] static void SemListaTodosAtivos() => Verificar.Verdade(Cad().Tabelas["profissionais"].All(x => (int)x["ativo"]! == 1), "todos ativos");

    [Teste] static void VendasDaRevendaSomamPorChave()
    {
        Verificar.Igual(480d, Transformar.PrimeiraQuantidade("480;480"));
        Dictionary<string, object?> V(string dia = "2026-10-05 00:00:00.0", string q = "480;480", string item = "gc0013") =>
            L(("cod-estabel", "6"), ("dt-emis-nota", dia), ("cod-emitente", 9L), ("cod-rep", 70000L), ("cod-canal-venda", 902L), ("it-codigo", item), ("qt-faturada", q), ("vl-tot-item", 100.5));
        var r = Transformar.VendasRevenda([V(), V("2026-10-20 00:00:00.0", "20;20"), V(item: "GC0020"), V(q: "abc")]);
        var t = r.Tabelas["vendas_revenda"];
        Verificar.Igual(2, t.Count);
        var g = t.Single(x => (string)x["item"]! == "GC0013");
        Verificar.Igual("2026-10|500|201|902|", $"{g["competencia"]}|{g["quantidade"]}|{g["valor"]}|{g["cod_canal"]}|{g["cod_rep2"]}");
        Verificar.Verdade(r.Avisos[0].StartsWith("1 linha"), "aviso");
    }
    [Teste] static void ConsultaDeVendasExcluiCanceladaELimitaOMes()
    {
        var q = Consultas.VendasRevenda(["6"], "2026-12").Sql;
        Verificar.Verdade(q.Contains("\"dt-cancela\" IS NULL") && q.Contains(">= '2026-12-01'") && q.Contains("< '2027-01-01'") && q.TrimStart().StartsWith("SELECT"), q);
    }
    [Teste] static void Representante2PeloCliente()
    {
        Dictionary<string, object?> V(long cli) => L(("cod-estabel", "6"), ("dt-emis-nota", "2026-10-05"), ("cod-emitente", cli), ("cod-rep", 90091L), ("cod-canal-venda", 902L), ("it-codigo", "gc0013"), ("qt-faturada", "10;10"), ("vl-tot-item", 100L));
        var v = Transformar.VendasRevenda([V(1), V(2)], new() { ["1"] = "70056" }).Tabelas["vendas_revenda"];
        Verificar.Igual("70056", v.Single(x => (string)x["cod_cliente"]! == "1")["cod_rep2"]);
        Verificar.Igual(null, v.Single(x => (string)x["cod_cliente"]! == "2")["cod_rep2"]);
        Verificar.Igual("GC0013", v[0]["item"]);
    }
    [Teste] static void UpsertPreservaUsuarioSalesforceERecusaNomeSuspeito()
    {
        var (sql, _) = Gravar.Upsert("profissionais", L(("matricula", "1"), ("nome", "A"), ("usuario_salesforce", null), ("ativo", 1)));
        Verificar.Verdade(!sql.Contains("usuario_salesforce=excluded") && sql.Contains("on conflict (matricula)"), sql);
        Verificar.Lanca(() => Gravar.Upsert("bases", L(("id; drop table x", 1))), "Nome inválido");
        var lm = Gravar.VendasRevenda(["2026-10"], ["6"]);
        Verificar.Igual("2026-10|6", $"{((string[])lm.Parametros[0]!)[0]}|{((string[])lm.Parametros[1]!)[0]}");
        Verificar.Igual("2026-11--", Gravar.Licitacao("2026-11'; drop table x;--").Parametros[0], "limpeza de Licitações só aceita AAAA-MM");
    }
    [Teste] static async Task ExecucaoCompletaEmSimulacaoNaoGrava()
    {
        var dados = new Dictionary<string, List<Dictionary<string, object?>>> { ["estabelec"] = Estabelec, ["extRepres"] = ExtRepres, ["repres"] = Repres };
        var r = await Executor.Executar(new FonteMemoria(dados), null, "2026-10", true, Cfg, hoje: Hoje);
        Verificar.Igual("False|6|0", $"{r.Gravado}|{r.Resumo["profissionais"]}|{r.Resumo["vendas_revenda"]}");
    }
    [Teste] static async Task FonteApiSoAceitaSelect()
    {
        try { await new FonteApi("http://127.0.0.1:1", null, null).Consultar(new("x", "mgcad", "DELETE FROM pub.\"repres\"")); }
        catch (InvalidOperationException e) when (e.Message.Contains("SELECT")) { return; }
        throw new Falha("deveria recusar");
    }
    [Teste] static void QuadroRhLigaPeloNomeENaoMisturaMatriculaRepetida()
    {
        List<List<string>> linhas =
        [
            ["", "", "", "", "", "", "Período de: 01/10/2026 a 31/10/2026"],
            ["Empresa", "Estab.", "Localidade", "Matrícula", "Nome", "Admissão", "Cargo Básico-Descrição", "Centro Custo-Descrição"],
            ["1", "006", "CANOAS", "333", "Ana Paula Souza", "2024-01-03", "CONSULTOR EXP DE NEGOCIOS", "REVENDA - (Canoas)"],
            ["1", "001", "BARUERI", "2616", "Bruno Lima", "2018-08-13", "CONSULTOR COMERCIAL SR", "VENDAS - (Barueri)"],
            ["8", "099", "CORPORATIVO", "2616", "Carla Dias", "2020-01-01", "ANALISTA", "ADM"],
        ];
        var rh = Rh.LerQuadro(linhas);
        Verificar.Verdade(rh.PorMatricula.ContainsKey("333") && !rh.PorMatricula.ContainsKey("2616"), "matrículas");
        Verificar.Verdade(string.Join(" ", rh.Avisos).Contains("mais de uma empresa"), "aviso");
        Verificar.Igual("333", Rh.Buscar(rh, "91001", "ANA PAULA SOUZA")?.Matricula, "pelo nome");
        Verificar.Igual("333", Rh.Buscar(rh, "333", "Ana Souza")?.Matricula, "pela matrícula com nome que bate");
        Verificar.Igual(null, Rh.Buscar(rh, "333", "Outra Pessoa"), "nome que não bate");
    }
    [Teste] static void RhDoTotvsLigaPeloNomeEMarcaDesligados()
    {
        Dictionary<string, object?> F(string estab, long mat, string nome, string? deslig) => L(("cdn_estab", estab), ("cdn_funcionario", mat), ("nom_pessoa_fisic", nome), ("dat_desligto_func", deslig));
        var rh = Rh.DoHcm([F("006", 333, "ANA PAULA SOUZA", null), F("010", 500, "BRUNO LIMA", "2026-11-30"), F("010", 501, "CARLA DIAS", "2027-01-12"), F("001", 333, "OUTRA PESSOA", null)], new DateTime(2026, 12, 15));
        Verificar.Igual("333", Rh.Buscar(rh, "91001", "Ana Paula Souza")?.Matricula, "pelo nome");
        Verificar.Verdade(!rh.PorMatricula.ContainsKey("333"), "matrícula de pessoas diferentes não liga");
        Verificar.Igual("False|2026-11-30", $"{rh.PorMatricula["500"].Ativo}|{rh.PorMatricula["500"].Desligamento}", "desligado");
        Verificar.Igual(true, rh.PorMatricula["501"].Ativo, "desligamento futuro continua ativo");
        Verificar.Verdade(Consultas.RhHcm(new DateTime(2026, 12, 15)).Sql.Contains(">= '2025-11-15'") && !Consultas.RhHcm(DateTime.Today).Sql.Contains("e_mail"), "consulta só com os campos permitidos");
    }
    [Teste] static void CargaAutomaticaRecarregaOMesAnteriorAteODia10()
    {
        Verificar.Lista(["2026-11", "2026-12"], Agendador.MesesParaRecarregar(new DateTime(2026, 12, 5)), "dia 5");
        Verificar.Lista(["2026-12"], Agendador.MesesParaRecarregar(new DateTime(2026, 12, 15)), "dia 15");
        Verificar.Lista(["2026-12", "2027-01"], Agendador.MesesParaRecarregar(new DateTime(2027, 1, 3)), "virada do ano");
    }
    [Teste] static void OsComTanqueRecipienteRepresentanteEAcordo()
    {
        Verificar.Igual("B190", Transformar.RecipienteDaDescricao("Tanque Estacionario Vertical B-190 Class"));
        Verificar.Igual("P13", Transformar.RecipienteDaDescricao("Botijão P-13 Classe 2.1"));
        var r = Transformar.OS(
            [L(("nr-ordem-servico", 2257189L), ("cod-motivo", 46L), ("situacao", 7L), ("cod-emitente", 385913L), ("dt-conclusao-servico", "2026-11-18"), ("cep", "80240-030"), ("nr-acordo-comercial", 99L)),
             L(("nr-ordem-servico", 5L), ("cod-motivo", 35L), ("situacao", 6L), ("cod-emitente", 1L), ("dt-conclusao-servico", "2026-11-20"), ("nr-acordo-comercial", 0L))],
            [L(("nr-ordem-servico", 2257189L), ("nr-sequencia", 1L), ("it-codigo", "PA0515"), ("qt-remessa", 2L), ("qt-retorno", 0L))],
            new() { ["PA0515"] = "Tanque Estacionario Vertical B-190 Class" }, new() { ["385913"] = "4102" },
            [L(("nr-acordo-comercial", 99L), ("cod-emitente", 385913L), ("cod-rep", 4102L), ("vl-servico", 1250L), ("situacao", 2L))]);
        var (a, b) = (r.Tabelas["ordens_servico"][0], r.Tabelas["ordens_servico"][1]);
        Verificar.Igual("2257189|Atendida|Tanque Estacionario Vertical B-190 Class|B190|2|4102|2026-11-18|80240030",
            $"{a["numero"]}|{a["situacao"]}|{a["item"]}|{a["recipiente"]}|{a["quantidade"]}|{a["codigo_representante"]}|{a["data_conclusao"]}|{a["cep"]}");
        Verificar.Igual("Aberta|", $"{b["situacao"]}|{b["data_conclusao"]}");
        var ac = r.Tabelas["acordos"][0];
        Verificar.Igual("99|Atendida|2026-11-18|1250|2257189", $"{ac["numero"]}|{ac["situacao"]}|{ac["data_conclusao"]}|{ac["valor_servico"]}|{ac["os_numero"]}");
        Verificar.Verdade(r.Avisos.Any(x => x.Contains("sem representante")), "aviso");
    }
}

sealed class FonteMemoria(Dictionary<string, List<Dictionary<string, object?>>> dados) : IFonteDatasul
{
    public Task<List<Dictionary<string, object?>>> Consultar(Consulta q) => Task.FromResult(dados.TryGetValue(q.Nome, out var l) ? l : []);
}
