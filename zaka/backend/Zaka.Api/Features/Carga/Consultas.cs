// SELECTs de leitura no Datasul (OpenEdge). Somente SELECT. Cada consulta diz em qual banco lógico roda.
// Colunas conferidas no Datasul real em 09 e 10/12/2026. Nada aqui grava no Datasul.
// Texto livre (endereço, descrição, nome) vai com SUBSTR: no Datasul real há registros maiores que a largura SQL da coluna,
// e o driver interrompe a leitura inteira (achado em 10/12/2026: es-ord-servico.endereco travava após 1.450 linhas).
using System.Text.RegularExpressions;

namespace Zaka.Api.Features.Carga;

public sealed record Consulta(string Nome, string Banco, string Sql);

public static partial class Consultas
{
    public static readonly Consulta[] Cadastros =
    [
        new("extRepres", "ems2esp", "SELECT \"cod-rep\",\"cod-super\",\"cod-estabel\",\"meta-mensal\",\"dt-admissao\",\"cargo\",\"nivel-consultor\",\"departamento\" FROM pub.\"ext-repres\""),
        new("repres", "mgcad", "SELECT \"cod-rep\",SUBSTR(\"nome\",1,120) AS \"nome\",\"nome-abrev\",\"dt-deslig\",SUBSTR(\"e-mail\",1,120) AS \"e-mail\" FROM pub.\"repres\""),
        new("estabelec", "mgcad", "SELECT \"cod-estabel\",\"nome\",\"cidade\",\"estado\" FROM pub.\"estabelec\""),
    ];

    [GeneratedRegex("[^0-9]")] private static partial Regex NaoDigito();
    [GeneratedRegex(@"[^0-9A-Za-z.\-]")] private static partial Regex NaoCodigo();
    [GeneratedRegex("[^0-9A-Za-z]")] private static partial Regex NaoAlfanum();

    public static List<string> SoNumeros(IEnumerable<object?> l) => l.Select(x => NaoDigito().Replace(Convert.ToString(x, System.Globalization.CultureInfo.InvariantCulture) ?? "", "")).Where(x => x != "").Distinct().ToList();
    public static List<string> SoCodigos(IEnumerable<object?> l) => l.Select(x => NaoCodigo().Replace(Convert.ToString(x, System.Globalization.CultureInfo.InvariantCulture) ?? "", "")).Where(x => x != "").Distinct().ToList();

    private static (string ini, string fim) Mes(string mes)
    {
        var p = mes.Split('-'); var a = int.Parse(p[0]); var m = int.Parse(p[1]);
        var prox = new DateTime(a, m, 1).AddMonths(1);
        return ($"{a}-{m:00}-01", prox.ToString("yyyy-MM-dd"));
    }

    /// <summary>Representante 2 (carteira do consultor): ext-emitente."cod-repres-capta" (ems2esp).</summary>
    public static Consulta? Rep2(IEnumerable<object?> clientes)
    {
        var l = SoNumeros(clientes);
        return l.Count == 0 ? null : new("rep2", "ems2esp", $"SELECT \"cod-emitente\",\"cod-repres-capta\" FROM pub.\"ext-emitente\" WHERE \"cod-emitente\" IN ({string.Join(',', l)})");
    }

    /// <summary>Notas do mês (AAAA-MM) dos estabelecimentos da Revenda. Nota cancelada fica de fora. Quantidade vem como texto ("480;480").</summary>
    public static Consulta VendasRevenda(IEnumerable<string> estabelecimentos, string mes)
    {
        var (ini, fim) = Mes(mes);
        var lista = string.Join(',', estabelecimentos.Select(e => $"'{NaoAlfanum().Replace(e, "")}'"));
        return new("vendasRevenda", "ems2mov", $"""
            SELECT i."cod-estabel", i."dt-emis-nota", n."cod-emitente", n."cod-rep", n."cod-canal-venda", i."it-codigo", i."qt-faturada", i."vl-tot-item"
            FROM pub."it-nota-fisc" i
            JOIN pub."nota-fiscal" n ON n."cod-estabel"=i."cod-estabel" AND n."serie"=i."serie" AND n."nr-nota-fis"=i."nr-nota-fis"
            WHERE i."cod-estabel" IN ({lista}) AND i."dt-emis-nota" >= '{ini}' AND i."dt-emis-nota" < '{fim}' AND n."dt-cancela" IS NULL
            """);
    }

    // ---------- Pós-Vendas e Comercial: ordens de serviço (ESOS0301) e acordos (ESOS0306) ----------
    //   OS ............ pub."es-ord-servico" (ems2esp) + itens em pub."es-it-ordem-servico"; representante = emitente."cod-rep" do cliente
    //   situação OS ... 7 Atendida, 16 Executada, 10 Cancelada (include esinc/i01es334.i)
    //   acordo ........ pub."es-acordo-comercial-servico" (ems2esp); situação 1 Não efetivada, 2 Normal, 3 Cancelada

    public static Consulta OS(IEnumerable<string> estabelecimentos, string mes)
    {
        var (ini, fim) = Mes(mes);
        var lista = string.Join(',', SoCodigos(estabelecimentos).Select(e => $"'{e}'"));
        return new("os", "ems2esp", $"SELECT \"nr-ordem-servico\",\"cod-estabel\",\"cod-motivo\",\"situacao\",\"vl-servico\",\"cod-emitente\",\"cod-entrega\",SUBSTR(\"endereco\",1,200) AS \"endereco\",\"cep\",\"dt-conclusao-servico\",\"nr-acordo-comercial\" FROM pub.\"es-ord-servico\" WHERE \"cod-estabel\" IN ({lista}) AND \"dt-conclusao-servico\" >= '{ini}' AND \"dt-conclusao-servico\" < '{fim}'");
    }
    public static Consulta? ItensOS(IEnumerable<object?> nrs) { var l = SoNumeros(nrs); return l.Count == 0 ? null : new("itensOS", "ems2esp", $"SELECT \"nr-ordem-servico\",\"nr-sequencia\",\"it-codigo\",\"qt-remessa\",\"qt-retorno\" FROM pub.\"es-it-ordem-servico\" WHERE \"nr-ordem-servico\" IN ({string.Join(',', l)})"); }
    public static Consulta? DescItens(IEnumerable<object?> cods) { var l = SoCodigos(cods); return l.Count == 0 ? null : new("descItens", "mgcad", $"SELECT \"it-codigo\",SUBSTR(\"desc-item\",1,120) AS \"desc-item\" FROM pub.\"item\" WHERE \"it-codigo\" IN ({string.Join(',', l.Select(c => $"'{c}'"))})"); }
    public static Consulta? RepCliente(IEnumerable<object?> clis) { var l = SoNumeros(clis); return l.Count == 0 ? null : new("repCliente", "mgcad", $"SELECT \"cod-emitente\",\"cod-rep\" FROM pub.\"emitente\" WHERE \"cod-emitente\" IN ({string.Join(',', l)})"); }
    public static Consulta? Acordos(IEnumerable<object?> nrs) { var l = SoNumeros(nrs); return l.Count == 0 ? null : new("acordos", "ems2esp", $"SELECT \"nr-acordo-comercial\",\"cod-emitente\",\"cod-rep\",\"vl-servico\",\"situacao\",\"dt-cancelamento\" FROM pub.\"es-acordo-comercial-servico\" WHERE \"nr-acordo-comercial\" IN ({string.Join(',', l)})"); }

    /// <summary>RH do TOTVS (HCM, banco lógico "hcm"): matrícula, nome, estabelecimento e datas. Só esses campos:
    /// a tabela tem dados pessoais (documentos, conta bancária) que o sistema não lê. Inclui quem saiu nos últimos 13 meses
    /// para marcar como desligado. Conferido no Datasul real em 15/12/2026 (2.441 ativos; e-mail não liberado para leitura).</summary>
    public static Consulta RhHcm(DateTime hoje) =>
        new("rhHcm", "hcm", $"SELECT \"cdn_estab\",\"cdn_funcionario\",SUBSTR(\"nom_pessoa_fisic\",1,120) AS \"nom_pessoa_fisic\",\"dat_admis_func\",\"dat_desligto_func\" FROM pub.\"funcionario\" WHERE \"dat_desligto_func\" IS NULL OR \"dat_desligto_func\" >= '{hoje.AddMonths(-13):yyyy-MM-dd}'");
}
