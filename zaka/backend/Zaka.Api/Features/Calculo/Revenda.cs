// Comissão da Revenda. Regras do e-mail de 07/12/2026 (Gerência de Desenvolvimento de Negócios)
// e do documento "Processo de Comissão – Revenda Canoas" (09/12/2026). Valores sem DSR; o DSR
// entra no final sobre o total. Regras ainda sem resposta ficam em Pendencias ("a confirmar").
using static Zaka.Api.Features.Calculo.Calendario;

namespace Zaka.Api.Features.Calculo;

public sealed class VolPadNao { public double Pad { get; set; } public double Nao { get; set; } }

public sealed record LinhaVasilhame(string CodRep, string? CodRep2, string CodCliente, string Produto, double Quantidade, double? PrecoUnit);

public sealed class SemClassificacao
{
    public Dictionary<string, double> Itens { get; set; } = []; public Dictionary<string, double> Canais { get; set; } = []; public double SemRep2 { get; set; }
}

public sealed class ApuracaoVolumes
{
    public Dictionary<string, double> Base { get; set; } = [];
    public Dictionary<string, Dictionary<string, VolPadNao>> PorRep2 { get; set; } = [];
    public Dictionary<string, double> Vasilhame { get; set; } = [];
    public List<LinhaVasilhame> VasilhameLinhas { get; set; } = [];
    public SemClassificacao SemClassificacao { get; set; } = new();
}

public sealed class ParamsRev
{
    public Dictionary<string, double> InternoPorUn { get; init; } = new() { ["P2"] = 0.005, ["P5"] = 0.005, ["P13"] = 0.005, ["P20"] = 0.01, ["P45"] = 0.02, ["P90"] = 0.04 };
    public double InternoBonusP13 { get; init; } = 350; public double InternoBonusInd { get; init; } = 150;
    public double PadronizacaoDireto { get; init; } = 350; public double PadronizacaoTerceiro { get; init; } = 150;
    /// <summary>Consultor: R$ por unidade [não atingida, superada] para loja padronizada e não padronizada.</summary>
    public Dictionary<string, (double[] Pad, double[] Nao)> ConsultorPorUn { get; init; } = new()
    {
        ["P13"] = ([0.055, 0.062], [0.033, 0.037]), ["P20"] = ([0.085, 0.095], [0.05, 0.057]),
        ["P45"] = ([0.19, 0.213], [0.1144, 0.128]), ["P90"] = ([0.38, 0.38], [0.23, 0.23]),
    };
    public double ExpansaoClasseIII { get; init; } = 1700; public double ExpansaoClasseI_II { get; init; } = 800;
    public double NnPorLoja { get; init; } = 1000; public double NnDias { get; init; } = 180;
    public double GasbomPorLoja { get; init; } = 1000; public double SupPctCampanhas { get; init; } = 0.6;
    public (double[] P13, double[] Ind) Faixa1 { get; init; } = ([896, 1680, 2350, 2570], [224, 670, 1000, 1230]);
    public (double[] P13, double[] Ind) Faixa2 { get; init; } = ([1000, 1880, 2630, 2880], [250, 750, 1120, 1380]);
    public double LimiteP13 { get; init; } = 180000; public double LimiteIndKg { get; init; } = 200000;
    public static readonly ParamsRev Padrao = new();
}

public sealed record Pendencia(string Id, string Tema, string Entendimento, string Com);

public sealed class ResultadoCalc
{
    public Dictionary<string, double> Categorias { get; set; } = []; public double TotalSemDSR { get; set; } public List<string> Passos { get; set; } = [];
}

public sealed class PessoaRev
{
    public string CodRep { get; set; } = ""; public string Nome { get; set; } = ""; public string Funcao { get; set; } = ""; public string? Matricula { get; set; }
    public Dictionary<string, double> Categorias { get; set; } = []; public double TotalSemDSR { get; set; } public double Dsr { get; set; } public double Total { get; set; }
    public List<string> Passos { get; set; } = [];
}

public sealed record MetasMes(double MetaP13, double MetaP20, double MetaP45, double? MetaIndKg, double LbOrcadoP13, double LbOrcadoInd, double? MargemRealP13, double? MargemRealInd);
public sealed record PessoaEquipe(string CodRep, string Funcao, string Nome, string? Matricula);
public sealed record LancRev(string CodRep, string Tipo, double Quantidade, double Valor, string? Classe);

public sealed class DadosRevendaMes
{
    public string Competencia { get; set; } = ""; public string CodEstabel { get; set; } = ""; public string NomeBase { get; set; } = "";
    public List<LinhaVendaRev> Linhas { get; set; } = []; public List<PessoaEquipe> Equipe { get; set; } = [];
    public MetasMes? Metas { get; set; }
    public Dictionary<string, Dictionary<string, double>> MetasConsultor { get; set; } = [];
    public List<LancRev> Lancamentos { get; set; } = [];
    public double? DsrPct { get; set; }
}

public sealed record Faixas(int P13, int Ind);

public sealed class ApuracaoRevenda
{
    public List<PessoaRev> Pessoas { get; set; } = []; public List<string> Avisos { get; set; } = []; public ApuracaoVolumes Volumes { get; set; } = new();
    public double VolP13 { get; set; } public double KgInd { get; set; } public Faixas Faixa { get; set; } = new(1, 1); public double MetaIndKg { get; set; }
}

public sealed record OrigemVenda(string CodCliente, string Produto, string TipoLoja, double Quantidade, double Valor, bool Rep2Manual);

public static class Revenda
{
    private static string Brl(double v) => Fmt.Brl(v);
    /// <summary>Taxa por unidade com todas as casas (R$ 0,055), para a conta do extrato fechar à mão.</summary>
    private static string Taxa(double v) => "R$ " + Fmt.NumMinMax(v, 2, 4);
    private static string Num(double v) => Fmt.NumMinMax(v, 0, 3);
    private static string Pct(double v, int d = 1) => Fmt.Num(v * 100, d) + "%";

    public static readonly Dictionary<string, string> ItemProduto = new() { ["GC0013"] = "P13", ["GC0020"] = "P20", ["GC0045"] = "P45" };
    /// <summary>Cilindro vazio: P13 = PI0008 e P0013.000; P45 = P0045.000. P20 e P90 ainda não informados.</summary>
    public static readonly Dictionary<string, string> ItensVasilhame = new() { ["PI0008"] = "P13", ["P0013.000"] = "P13", ["P0045.000"] = "P45" };
    /// <summary>cod-canal-venda → tipo de loja (902/903 a confirmar, R21). Canal fora daqui não é classificado.</summary>
    public static readonly Dictionary<string, string> CanalTipo = new() { ["902"] = "padronizada", ["903"] = "nao_padronizada", ["908"] = "vasilhame" };
    private static readonly string[] Produtos = ["P2", "P5", "P13", "P20", "P45", "P90"];
    /// <summary>P2 e P5 pagam como P13.</summary>
    public static string ComoP13(string p) => p is "P2" or "P5" ? "P13" : p;

    public static readonly Pendencia[] Pendencias =
    [
        new("R7", "Classe do cliente (I, II, III)", "Informada pelo supervisor; o ESFT0015 não traz a classe", "Andressa"),
        new("R8", "Histórico mínimo de compra para expansão", "Sem mínimo; paga uma vez no mês do contrato", "Andressa"),
        new("R9", "Identificação das lojas do grupo N.N", "Coluna Grp Empresarial do ESFT0015", "Andressa"),
        new("R13", "P2 e P5 contam na meta de P13", "Contam como P13", "Andressa"),
        new("R15", "Meta proporcional (admissão, férias, afastamento)", "Meta integral, sem proporção", "Andressa"),
        new("R18", "Tabelas de vasilhame (vigência 08/2023) ainda valem", "Valem como na planilha", "Andressa"),
        new("R19", "Plano de expansão: R$ 2.800/1.500 da planilha ou R$ 1.700/800 do e-mail", "E-mail de 07/12", "Andressa"),
        new("R20", "Supervisor 60% do plano de expansão e do Gasbom", "60% do que cada consultor recebeu no mês", "Andressa"),
        new("R22", "Faixa do supervisor por indicador", "P13 pela faixa do volume de P13 (até 180.000 un) e Industrial pela do volume Industrial (até 200.000 kg), como na planilha do supervisor; Canoas cai na Faixa 1 nos dois", "Andressa"),
        new("R23", "Comissão de vasilhame pelo preço unitário da nota", "Tabela de faixas de preço (vigência 08/2023) aplicada ao Vl.Unit da NF; a planilha de out/2026 tem valores unitários digitados que não seguem a tabela", "Andressa"),
        new("R24", "Canal de venda na nota: 999 (ex.: cliente CONSIGAZ RS, transferência entre filiais) e 0 são a maior parte das linhas de Canoas em out/2026; 902/903 são minoria", "Conferido no Datasul em 09/12/2026. Linhas fora de 902/903/908 entram no volume da base e aparecem nos avisos, sem ir para consultor. Confirmar se 999 (transferência) deve sair do volume e de onde o ESFT0015 tira o canal da loja", "Fábio"),
        new("R25", "Origem do Representante 2 (carteira do consultor)", "Lido de ext-emitente.\"cod-repres-capta\" (ems2esp). Em Canoas, out/2026, os 39 clientes dos canais 902/903 se dividem entre 70056, 91110, 90407 (supervisor), 99112, 91263 e 1999 (Paolo, genérico); o Rep. 1 da nota é sempre 90091 (REVENDA)", "Fábio"),
        new("R26", "Botijão vendido pela Revenda (itens PA9002, PA9004, PA9005)", "No cadastro de itens são Botijão P-13, P-20 e P-45. Em Canoas, nov/2026, somaram cerca de 78 mil unidades nos canais 902/903 e hoje ficam fora do cálculo (nada é pago por palpite). Entram como vasilhame, com a tabela por faixa de preço?", "Fábio"),
        new("R21", "Canais 902 (vinculado PAD) e 903 (independente) são padronizada e não padronizada", "902 = padronizada, 903 = não padronizada, 908 = vasilhame", "Fábio"),
    ];

    private static double G(Dictionary<string, double> d, string k) => d.TryGetValue(k, out var v) ? v : 0;
    private static void Soma(Dictionary<string, double> d, string k, double v) => d[k] = G(d, k) + v;

    /// <summary>Transforma as linhas do ESFT0015 nos volumes do cálculo. Item comparado em maiúsculas.</summary>
    public static ApuracaoVolumes ApurarVolumes(IEnumerable<LinhaVendaRev> linhas)
    {
        var o = new ApuracaoVolumes();
        foreach (var l in linhas)
        {
            var item = l.Item.Trim().ToUpperInvariant();
            CanalTipo.TryGetValue(l.CodCanal, out var tipo);
            // Vasilhame = item de cilindro vazio OU canal de venda de vasilhame.
            if (tipo == "vasilhame" || ItensVasilhame.ContainsKey(item))
            {
                var prodV = ItensVasilhame.TryGetValue(item, out var pv) ? pv : ItemProduto.TryGetValue(item, out var pi) ? pi : null;
                if (prodV is null) { Soma(o.SemClassificacao.Itens, item, l.Quantidade); continue; }
                Soma(o.Vasilhame, prodV, l.Quantidade);
                o.VasilhameLinhas.Add(new(l.CodRep, l.CodRep2, l.CodCliente, prodV, l.Quantidade, l.Quantidade > 0 && l.Valor > 0 ? l.Valor / l.Quantidade : null));
                continue;
            }
            if (!ItemProduto.TryGetValue(item, out var prod)) { Soma(o.SemClassificacao.Itens, item, l.Quantidade); continue; }
            Soma(o.Base, prod, l.Quantidade);
            if (tipo is null) { Soma(o.SemClassificacao.Canais, l.CodCanal, l.Quantidade); continue; }
            if (string.IsNullOrEmpty(l.CodRep2)) { o.SemClassificacao.SemRep2 += l.Quantidade; continue; }
            if (!o.PorRep2.TryGetValue(l.CodRep2, out var porProd)) o.PorRep2[l.CodRep2] = porProd = [];
            if (!porProd.TryGetValue(prod, out var v)) porProd[prod] = v = new();
            if (tipo == "padronizada") v.Pad += l.Quantidade; else v.Nao += l.Quantidade;
        }
        return o;
    }

    private static double SomaCat(Dictionary<string, double> cat) => R2(cat.Values.Aggregate(0.0, (a, b) => a + b));

    // ---------- vendedor interno ----------
    public static ResultadoCalc CalcInterno(Dictionary<string, double> volumeBase, double metaBaseP13, double metaBaseIndKg, double vasP13, double vasP20P45, double padDireto, double padTerceiro, ParamsRev? p0 = null)
    {
        var p = p0 ?? ParamsRev.Padrao;
        var passos = new List<string>(); var cat = new Dictionary<string, double>();
        double porUn = 0;
        foreach (var prod in Produtos)
        {
            var q = G(volumeBase, prod); if (q == 0) continue;
            var v = q * p.InternoPorUn[prod]; porUn += v;
            passos.Add($"{prod}: {Num(q)} un × {Taxa(p.InternoPorUn[prod])} = {Brl(v)}");
        }
        cat["Comissão por unidade"] = R2(porUn);
        var volP13 = G(volumeBase, "P2") + G(volumeBase, "P5") + G(volumeBase, "P13");
        var kgInd = G(volumeBase, "P20") * 20 + G(volumeBase, "P45") * 45;
        var bP13 = metaBaseP13 > 0 && volP13 >= metaBaseP13 ? p.InternoBonusP13 : 0;
        var bInd = metaBaseIndKg > 0 && kgInd >= metaBaseIndKg ? p.InternoBonusInd : 0;
        passos.Add($"Bônus P13: {Num(volP13)} de {Num(metaBaseP13)} un ({Pct(metaBaseP13 != 0 ? volP13 / metaBaseP13 : 0)}) → {Brl(bP13)}");
        passos.Add($"Bônus Industrial: {Num(kgInd)} de {Num(metaBaseIndKg)} kg ({Pct(metaBaseIndKg != 0 ? kgInd / metaBaseIndKg : 0)}) → {Brl(bInd)}");
        cat["Bônus de meta P13"] = bP13; cat["Bônus de meta Industrial"] = bInd;
        cat["Vasilhame vendido"] = R2(vasP13 + vasP20P45);
        passos.Add($"Vasilhame: P13 {Brl(vasP13)} + P20/P45 {Brl(vasP20P45)} (faixas de preço)");
        var pad = padDireto * p.PadronizacaoDireto + padTerceiro * p.PadronizacaoTerceiro;
        cat["Padronização de loja"] = pad;
        passos.Add($"Padronização: {Calculos.Js(padDireto)} direto × {Brl(p.PadronizacaoDireto)} + {Calculos.Js(padTerceiro)} terceiro × {Brl(p.PadronizacaoTerceiro)} = {Brl(pad)}");
        return new ResultadoCalc { Categorias = cat, TotalSemDSR = SomaCat(cat), Passos = passos };
    }

    // ---------- consultor de expansão ----------
    public static (ResultadoCalc r, Dictionary<string, bool> superada) CalcConsultor(Dictionary<string, VolPadNao> volume, Dictionary<string, double> meta,
        IReadOnlyList<string> expansoes, double nnLojas, double gasbomLojas, double vasilhame, ParamsRev? p0 = null)
    {
        var p = p0 ?? ParamsRev.Padrao;
        var passos = new List<string>(); var cat = new Dictionary<string, double>(); var superada = new Dictionary<string, bool>();
        var agr = new Dictionary<string, VolPadNao>();
        foreach (var (prod, v) in volume)
        {
            var k = ComoP13(prod);
            if (!agr.TryGetValue(k, out var a)) agr[k] = a = new();
            a.Pad += v.Pad; a.Nao += v.Nao;
        }
        double vol = 0;
        foreach (var k in new[] { "P13", "P20", "P45", "P90" })
        {
            if (!agr.TryGetValue(k, out var v)) continue;
            var total = v.Pad + v.Nao; var m = G(meta, k);
            var sup = k != "P90" && m > 0 && total >= m; // P90 paga igual nas duas colunas
            superada[k] = sup; var i = sup ? 1 : 0; var t = p.ConsultorPorUn[k];
            var val = v.Pad * t.Pad[i] + v.Nao * t.Nao[i]; vol += val;
            passos.Add($"{k}: {Num(total)} un {(k == "P90" ? "" : $"de meta {Num(m)} ({(sup ? "superada" : "não atingida")}): ")}padronizada {Num(v.Pad)} × {Taxa(t.Pad[i])} + não padronizada {Num(v.Nao)} × {Taxa(t.Nao[i])} = {Brl(val)}");
        }
        cat["Comissão por unidade"] = R2(vol);
        var exp = expansoes.Sum(c => c == "III+" ? p.ExpansaoClasseIII : p.ExpansaoClasseI_II);
        cat["Expansão da rede"] = exp; cat["Novos negócios (grupo N.N)"] = nnLojas * p.NnPorLoja;
        if (exp != 0) passos.Add($"Expansão: {expansoes.Count} loja(s) = {Brl(exp)}");
        if (nnLojas != 0) passos.Add($"N.N: {Calculos.Js(nnLojas)} × {Brl(p.NnPorLoja)} = {Brl(nnLojas * p.NnPorLoja)}");
        var gas = gasbomLojas * p.GasbomPorLoja;
        if (gas != 0) { cat["Reativação Gasbom"] = gas; passos.Add($"Gasbom: {Calculos.Js(gasbomLojas)} loja(s) × {Brl(p.GasbomPorLoja)} = {Brl(gas)}"); }
        if (vasilhame != 0) { cat["Vasilhame vendido"] = R2(vasilhame); passos.Add($"Vasilhame vendido (planilha de controle): {Brl(vasilhame)}"); }
        return (new ResultadoCalc { Categorias = cat, TotalSemDSR = SomaCat(cat), Passos = passos }, superada);
    }

    /// <summary>Meta individual: meta da base × participação dos clientes, inteiros pelo maior resto (a soma fecha com a meta da base).</summary>
    public static int[] DistribuirMeta(double metaBase, double[] participacoes)
    {
        var soma = participacoes.Sum(); if (soma == 0) soma = 1;
        var brutos = participacoes.Select(x => metaBase * x / soma).ToArray();
        var bas = brutos.Select(b => (int)Math.Floor(b)).ToArray();
        var resto = (int)Math.Floor(metaBase + 0.5) - bas.Sum();
        foreach (var o in brutos.Select((b, i) => (i, r: b - Math.Floor(b))).OrderByDescending(x => x.r).ThenBy(x => x.i))
        { if (resto <= 0) break; bas[o.i]++; resto--; }
        return bas;
    }

    // ---------- supervisor ----------
    public static int IndiceFaixa(double ating) => ating < 0.9 ? 0 : ating < 1 ? 1 : ating < 1.1 ? 2 : 3;
    /// <summary>Faixa de cada indicador, como na planilha do supervisor.</summary>
    public static Faixas FaixasDaBase(double volP13Mes, double kgIndMes, ParamsRev? p0 = null)
    {
        var p = p0 ?? ParamsRev.Padrao;
        return new(volP13Mes <= p.LimiteP13 ? 1 : 2, kgIndMes <= p.LimiteIndKg ? 1 : 2);
    }
    public static double LucroBrutoP13(double un, double margemKg) => R2(un * 13 * margemKg);
    public static double LucroBrutoInd(double kg, double margemKg) => R2(kg * margemKg);

    public static ResultadoCalc CalcSupervisor(Faixas fx, double metaVolP13, double realVolP13, double metaVolIndKg, double realVolIndKg,
        double metaLbP13, double realLbP13, double metaLbInd, double realLbInd, double vasilhame, double planoExpansao, double gasbom, ParamsRev? p0 = null)
    {
        var p = p0 ?? ParamsRev.Padrao;
        var tabP13 = (fx.P13 == 1 ? p.Faixa1 : p.Faixa2).P13;
        var tabInd = (fx.Ind == 1 ? p.Faixa1 : p.Faixa2).Ind;
        var itens = new List<(string nome, double ating, double valor)>();
        void Mk(string nome, double real, double meta, double[] tab)
        {
            // Sem meta informada não há atingimento: nada é pago por palpite.
            if (!(meta > 0)) { itens.Add((nome, double.NaN, 0)); return; }
            var ating = real / meta; itens.Add((nome, ating, tab[IndiceFaixa(ating)]));
        }
        Mk("Volume P13", realVolP13, metaVolP13, tabP13);
        Mk("Volume Industrial", realVolIndKg, metaVolIndKg, tabInd);
        Mk("Lucro bruto P13", realLbP13, metaLbP13, tabP13);
        Mk("Lucro bruto Industrial", realLbInd, metaLbInd, tabInd);
        var cat = new Dictionary<string, double>();
        foreach (var i in itens) cat[i.nome] = i.valor;
        cat["Venda de vasilhame"] = vasilhame; cat["Plano de expansão"] = planoExpansao; cat["Reativação Gasbom"] = gasbom;
        var passos = new List<string> { fx.P13 == fx.Ind ? $"Faixa {fx.P13} da base" : $"Faixa {fx.P13} no P13 e Faixa {fx.Ind} no Industrial" };
        passos.AddRange(itens.Select(i => double.IsNaN(i.ating) ? $"{i.nome}: meta não informada, aguardando a matriz de metas → R$ 0,00" : $"{i.nome}: atingimento {Pct(i.ating)} → {Brl(i.valor)}"));
        return new ResultadoCalc { Categorias = cat, TotalSemDSR = SomaCat(cat), Passos = passos };
    }

    /// <summary>DSR: percentual da localidade no mês do pagamento, sobre o total sem DSR.</summary>
    public static (double dsr, double total, List<string> passos) AplicarDSR(double totalSemDSR, double dsrPct)
    {
        var dsr = R2(totalSemDSR * dsrPct);
        return (dsr, R2(totalSemDSR + dsr), [$"{Brl(totalSemDSR)} × {Pct(dsrPct, 2)} = {Brl(dsr)} de DSR; total {Brl(R2(totalSemDSR + dsr))}"]);
    }

    // ---------- vasilhame (tabela vigência 08/2023; a confirmar, R18) ----------
    public static double VasilhameP13Vendedor(double preco) => preco < 120 ? 0.2 : preco < 125 ? 0.4 : preco < 130 ? 0.7 : 1;
    public static double VasilhameP13Supervisor(double preco) => preco < 120 ? 0.2 : preco < 130 ? 0.35 : 0.7;
    public static double VasilhameP20(double preco) => preco < 601 ? 1.2 : preco < 635 ? 2.1 : 4;
    public static double VasilhameP45(double preco) => preco < 421 ? 1.2 : preco <= 450 ? 3.2 : 5;

    /// <summary>Vasilhame do supervisor: toda venda de vasilhame da base, pela tabela do supervisor sobre o preço da nota (R23).</summary>
    public static (double total, List<string> passos, double semPreco) VasilhameSupervisor(IEnumerable<LinhaVasilhame> linhas)
    {
        double total = 0, semPreco = 0; var passos = new List<string>();
        var acc = new Dictionary<string, (double q, double v)>();
        foreach (var l in linhas)
        {
            if (l.PrecoUnit is null) { semPreco += l.Quantidade; continue; }
            var u = l.Produto switch { "P20" => VasilhameP20(l.PrecoUnit.Value), "P45" => VasilhameP45(l.PrecoUnit.Value), "P13" => VasilhameP13Supervisor(l.PrecoUnit.Value), _ => 0 };
            var v = l.Quantidade * u; total += v;
            var k = $"{l.Produto} a {Brl(u)}/un";
            var a = acc.TryGetValue(k, out var x) ? x : (0, 0);
            acc[k] = (a.q + l.Quantidade, a.v + v);
        }
        foreach (var k in Fmt.OrdemJs(acc.Keys)) passos.Add($"Vasilhame {k}: {Num(acc[k].q)} un = {Brl(acc[k].v)}");
        if (semPreco != 0) passos.Add($"{Num(semPreco)} un de vasilhame sem preço na nota: não pagas");
        return (R2(total), passos, semPreco);
    }

    // ---------- apuração completa do mês ----------
    public static ApuracaoRevenda ApurarMes(DadosRevendaMes d, ParamsRev? p0 = null)
    {
        var p = p0 ?? ParamsRev.Padrao;
        var avisos = new List<string>();
        var vol = ApurarVolumes(d.Linhas);
        var bas = vol.Base;
        var volP13 = G(bas, "P2") + G(bas, "P5") + G(bas, "P13");
        var kgInd = G(bas, "P20") * 20 + G(bas, "P45") * 45;
        var faixa = FaixasDaBase(volP13, kgInd, p);
        var dsrPct = d.DsrPct ?? 0;
        if (d.DsrPct is null) avisos.Add("DSR da localidade no mês do pagamento não informado (tabela dsr_localidade): totais sem DSR");
        var sc = vol.SemClassificacao;
        if (sc.SemRep2 != 0) avisos.Add($"{Num(sc.SemRep2)} un sem Representante 2: contam no volume da base, mas não vão para nenhum consultor");
        foreach (var c in Fmt.OrdemJs(sc.Canais.Keys)) avisos.Add($"{Num(sc.Canais[c])} un no canal {c}, que não está na tabela de canais: fora da carteira dos consultores");
        foreach (var i in Fmt.OrdemJs(sc.Itens.Keys)) avisos.Add($"{Num(sc.Itens[i])} un do item {i}, sem produto definido: fora do cálculo");
        var m = d.Metas;
        if (m is null) avisos.Add("Matriz de metas da base não informada (tabela revenda_metas): bônus e faixas do supervisor ficam sem meta");
        var metaIndKg = m is not null ? m.MetaIndKg ?? m.MetaP20 * 20 + m.MetaP45 * 45 : 0;
        List<LancRev> Lanc(string cod, string tipo) => d.Lancamentos.Where(l => l.CodRep == cod && l.Tipo == tipo).ToList();
        static double SomaQ(IEnumerable<LancRev> xs) => xs.Sum(x => double.IsNaN(x.Quantidade) ? 0 : x.Quantidade);
        static double SomaV(IEnumerable<LancRev> xs) => xs.Sum(x => double.IsNaN(x.Valor) ? 0 : x.Valor);
        PessoaRev Fechar(PessoaEquipe e, ResultadoCalc r)
        {
            var t = AplicarDSR(r.TotalSemDSR, dsrPct);
            return new PessoaRev
            {
                CodRep = e.CodRep, Nome = e.Nome, Funcao = e.Funcao, Matricula = e.Matricula, Categorias = r.Categorias, TotalSemDSR = r.TotalSemDSR, Dsr = t.dsr, Total = t.total,
                Passos = [.. r.Passos, .. d.DsrPct is null ? [] : t.passos],
            };
        }
        var pessoas = new List<PessoaRev>();
        var resCons = new List<ResultadoCalc>();
        foreach (var e in d.Equipe.Where(e => e.Funcao == "consultor"))
        {
            if (!d.MetasConsultor.TryGetValue(e.CodRep, out var meta)) { meta = []; avisos.Add($"{e.Nome}: sem meta individual (tabela revenda_metas_consultor): paga como \"meta não atingida\""); }
            var expansoes = Lanc(e.CodRep, "expansao").SelectMany(l =>
                Enumerable.Repeat(l.Classe is "I" or "II" ? l.Classe : "III+", Math.Max(1, (int)Math.Floor((l.Quantidade == 0 || double.IsNaN(l.Quantidade) ? 1 : l.Quantidade) + 0.5)))).ToList();
            var (r, _) = CalcConsultor(vol.PorRep2.TryGetValue(e.CodRep, out var vr) ? vr : [], meta, expansoes,
                SomaQ(Lanc(e.CodRep, "nn")), SomaQ(Lanc(e.CodRep, "gasbom")), SomaV(Lanc(e.CodRep, "vasilhame")), p);
            pessoas.Add(Fechar(e, r));
            resCons.Add(r);
        }
        foreach (var e in d.Equipe.Where(x => x.Funcao == "interno"))
        {
            var r = CalcInterno(bas, m?.MetaP13 ?? 0, metaIndKg, SomaV(Lanc(e.CodRep, "vasilhame")), 0,
                SomaQ(Lanc(e.CodRep, "padronizacao_direto")), SomaQ(Lanc(e.CodRep, "padronizacao_terceiro")), p);
            pessoas.Add(Fechar(e, r));
        }
        foreach (var e in d.Equipe.Where(x => x.Funcao == "supervisor"))
        {
            var temMargem = m?.MargemRealP13 is not null && m.MargemRealInd is not null;
            if (m is not null && !temMargem) avisos.Add("Margem realizada da Controladoria ainda não informada (chega até o dia 10): o lucro bruto do supervisor fica sem atingimento");
            var vas = VasilhameSupervisor(vol.VasilhameLinhas);
            if (vas.semPreco != 0) avisos.Add($"{Num(vas.semPreco)} un de vasilhame sem preço na nota: fora da comissão do supervisor");
            var campanhas = resCons.Sum(r => G(r.Categorias, "Expansão da rede") + G(r.Categorias, "Novos negócios (grupo N.N)"));
            var gasCons = resCons.Sum(r => G(r.Categorias, "Reativação Gasbom"));
            var rs = CalcSupervisor(faixa, m?.MetaP13 ?? 0, volP13, metaIndKg, kgInd,
                m?.LbOrcadoP13 ?? 0, temMargem ? LucroBrutoP13(volP13, m!.MargemRealP13!.Value) : 0,
                m?.LbOrcadoInd ?? 0, temMargem ? LucroBrutoInd(kgInd, m!.MargemRealInd!.Value) : 0,
                vas.total, R2(campanhas * p.SupPctCampanhas), R2(gasCons * p.SupPctCampanhas), p);
            rs.Passos.AddRange(vas.passos);
            if (campanhas != 0) rs.Passos.Add($"Plano de expansão: {Pct(p.SupPctCampanhas, 0)} de {Brl(campanhas)} dos consultores");
            if (gasCons != 0) rs.Passos.Add($"Gasbom: {Pct(p.SupPctCampanhas, 0)} de {Brl(gasCons)} dos consultores");
            pessoas.Add(Fechar(e, rs));
        }
        if (d.Equipe.Count == 0) avisos.Add("Nenhuma pessoa cadastrada na equipe da Revenda desta base (tabela revenda_equipe)");
        var ordem = new Dictionary<string, int> { ["supervisor"] = 0, ["interno"] = 1, ["consultor"] = 2 };
        pessoas = pessoas.OrderBy(x => ordem.GetValueOrDefault(x.Funcao, 9)).ThenBy(x => x.Nome, Comparer<string>.Create(Fmt.Comparar)).ToList();
        return new ApuracaoRevenda { Pessoas = pessoas, Avisos = avisos, Volumes = vol, VolP13 = volP13, KgInd = kgInd, Faixa = faixa, MetaIndKg = metaIndKg };
    }

    // ---------- monta o mês a partir do conjunto de dados ----------
    /// <summary>DSR por localidade: a tabela da Folha vale; o que o administrador completou só entra onde ela não tem o mês.</summary>
    public static Dictionary<string, Dictionary<string, double>> DsrComManual(Dataset ds)
    {
        var o = new Dictionary<string, Dictionary<string, double>>();
        foreach (var (loc, m) in ds.Manual?.Dsr ?? []) o[loc] = new(m);
        foreach (var (loc, m) in ds.DsrLocalidade ?? [])
        {
            if (!o.TryGetValue(loc, out var x)) o[loc] = x = [];
            foreach (var (k, v) in m) x[k] = v;
        }
        return o;
    }

    public sealed record MembroRev(string CodEstabel, string CodRep, string Funcao, string Nome, string? Matricula, bool? Ativo, bool Manual);

    /// <summary>Equipe da Revenda da base: a tabela revenda_equipe vale; o administrador completa quem não está nela.</summary>
    public static List<MembroRev> EquipeRevendaBase(Dataset ds, string codEstabel)
    {
        var real = (ds.RevendaEquipe ?? []).Where(e => e.CodEstabel == codEstabel).ToList();
        var cods = real.Select(e => e.CodRep).ToHashSet();
        var manual = ds.Manual?.EquipeRev ?? [];
        var man = Fmt.OrdemJs(manual.Keys).Select(k => manual[k]).Where(e => e.CodEstabel == codEstabel && !cods.Contains(e.CodRep))
            .Select(e => new MembroRev(e.CodEstabel, e.CodRep, e.Funcao, e.Nome, e.Matricula, true, true));
        return [.. real.Select(e => new MembroRev(e.CodEstabel, e.CodRep, e.Funcao, e.Nome, e.Matricula, e.Ativo, false)), .. man];
    }

    /// <summary>Carteira: o Representante 2 do TOTVS vale; o administrador completa os clientes que vieram sem ele.</summary>
    public static (string? codRep2, bool manual) Rep2Efetivo(Dataset ds, LinhaVendaRev l)
    {
        if (!string.IsNullOrEmpty(l.CodRep2)) return (l.CodRep2, false);
        var m = ds.Manual?.Carteira is { } c && c.TryGetValue($"{l.CodEstabel}|{l.CodCliente}", out var x) ? x.CodRep2 : null;
        return !string.IsNullOrEmpty(m) ? (m, true) : (null, false);
    }

    /// <summary>DSR da localidade da base no mês do pagamento ("Canoas-RS", "Canoas" ou o código da base).</summary>
    public static double? DsrDaBase(Dataset ds, string codEstabel, string competencia)
    {
        var tab = DsrComManual(ds); var pag = ProximaComp(competencia);
        var b = ds.Bases.FirstOrDefault(x => x.Id == codEstabel);
        static string SemAc(string x) => RegrasBase.SemAcento(x).ToLowerInvariant().Trim();
        var candidatos = new[] { b is not null ? $"{b.Nome}-{b.Uf}" : "", b?.Nome ?? "", codEstabel }.Where(x => x != "").Select(SemAc).ToList();
        foreach (var loc in Fmt.OrdemJs(tab.Keys))
            if (candidatos.Contains(SemAc(loc)) && tab[loc].TryGetValue(pag, out var v)) return v;
        return null;
    }

    /// <summary>Meses e bases com vendas da Revenda carregadas.</summary>
    public static List<(string competencia, List<string> bases)> MesesRevenda(Dataset ds)
    {
        var m = new Dictionary<string, HashSet<string>>();
        foreach (var l in ds.VendasRevenda ?? [])
        {
            if (!m.TryGetValue(l.Competencia, out var s)) m[l.Competencia] = s = [];
            s.Add(l.CodEstabel);
        }
        var cmp = Comparer<string>.Create(Fmt.Comparar);
        return m.OrderByDescending(x => x.Key, cmp).Select(x => (x.Key, x.Value.Order(StringComparer.Ordinal).ToList())).ToList();
    }

    public static DadosRevendaMes MontarDados(Dataset ds, string competencia, string codEstabel)
    {
        var equipe = EquipeRevendaBase(ds, codEstabel).Where(e => e.Ativo != false).ToList();
        var cods = equipe.Select(e => e.CodRep).ToHashSet();
        RevendaMetas? mt = (ds.RevendaMetas ?? []).FirstOrDefault(x => x.Competencia == competencia && x.CodEstabel == codEstabel);
        if (mt is null && ds.Manual?.MetasRev is { } mr) mr.TryGetValue($"{competencia}|{codEstabel}", out mt);
        var b = ds.Bases.FirstOrDefault(x => x.Id == codEstabel);
        var metasCons = new Dictionary<string, Dictionary<string, double>>();
        foreach (var x in (ds.RevendaMetasConsultor ?? []).Where(x => x.Competencia == competencia && cods.Contains(x.CodRep)))
            metasCons[x.CodRep] = new() { ["P13"] = x.P13, ["P20"] = x.P20, ["P45"] = x.P45, ["P90"] = x.P90 };
        return new DadosRevendaMes
        {
            Competencia = competencia, CodEstabel = codEstabel, NomeBase = b?.Nome ?? codEstabel,
            Linhas = (ds.VendasRevenda ?? []).Where(l => l.Competencia == competencia && l.CodEstabel == codEstabel).Select(l =>
            {
                if (!string.IsNullOrEmpty(l.CodRep2)) return l;
                var r = Rep2Efetivo(ds, l);
                if (r.codRep2 is null) return l;
                var n = l.Copia(); n.CodRep2 = r.codRep2; n.Rep2Manual = true; return n;
            }).ToList(),
            Equipe = equipe.Select(e => new PessoaEquipe(e.CodRep, e.Funcao, e.Nome, e.Matricula)).ToList(),
            Metas = mt is null ? null : new MetasMes(mt.MetaP13, mt.MetaP20, mt.MetaP45, mt.MetaIndKg, mt.LbOrcadoP13, mt.LbOrcadoInd, mt.MargemRealP13, mt.MargemRealInd),
            MetasConsultor = metasCons,
            Lancamentos = (ds.RevendaLancamentos ?? []).Where(x => x.Competencia == competencia && cods.Contains(x.CodRep)).Select(x => new LancRev(x.CodRep, x.Tipo, x.Quantidade, x.Valor, x.Classe)).ToList(),
            DsrPct = DsrDaBase(ds, codEstabel, competencia),
        };
    }

    private static readonly Dictionary<string, string> TipoRot = new() { ["padronizada"] = "Loja padronizada", ["nao_padronizada"] = "Loja não padronizada", ["vasilhame"] = "Vasilhame" };

    /// <summary>De onde veio o volume de cada pessoa, cliente a cliente (extrato "Minha comissão").</summary>
    public static List<OrigemVenda> OrigemDaPessoa(Dataset ds, DadosRevendaMes d, string codRep, string funcao)
    {
        var m = new Dictionary<string, (string cli, string prod, string tipo, double q, double v, bool man)>();
        foreach (var l in d.Linhas)
        {
            var r2 = Rep2Efetivo(ds, l);
            var minha = funcao == "supervisor" || (funcao == "consultor" ? r2.codRep2 == codRep : l.CodRep == codRep);
            if (!minha) continue;
            var it = (l.Item ?? "").Trim().ToUpperInvariant();
            var produto = ItensVasilhame.ContainsKey(it) ? "vasilhame" : ItemProduto.TryGetValue(it, out var pi) ? pi : "?";
            var tipoLoja = CanalTipo.TryGetValue(l.CodCanal, out var tp) && TipoRot.TryGetValue(tp, out var rot) ? rot : $"Canal {l.CodCanal}";
            var k = $"{l.CodCliente}|{produto}|{tipoLoja}";
            var o = m.TryGetValue(k, out var x) ? x : (l.CodCliente, produto, tipoLoja, 0, 0, l.Rep2Manual == true || r2.manual);
            m[k] = (o.cli, o.prod, o.tipo, o.q + l.Quantidade, o.v + (double.IsNaN(l.Valor) ? 0 : l.Valor), o.man);
        }
        return m.Values.Select(x => new OrigemVenda(x.cli, x.prod, x.tipo, x.q, x.v, x.man)).OrderByDescending(x => x.Quantidade).ToList();
    }

    /// <summary>Clientes da base sem Representante 2 (nem do TOTVS, nem completados): tela "Dados a completar".</summary>
    public static List<(string codCliente, double quantidade, string codRep1)> ClientesSemRep2(Dataset ds, string competencia, string codEstabel)
    {
        var m = new Dictionary<string, (string c, double q, string r)>();
        foreach (var l in ds.VendasRevenda ?? [])
        {
            if (l.Competencia != competencia || l.CodEstabel != codEstabel || ItensVasilhame.ContainsKey((l.Item ?? "").Trim().ToUpperInvariant())) continue;
            if (Rep2Efetivo(ds, l).codRep2 is not null) continue;
            var o = m.TryGetValue(l.CodCliente, out var x) ? x : (l.CodCliente, 0, l.CodRep);
            m[l.CodCliente] = (o.c, o.q + l.Quantidade, o.r);
        }
        return m.Values.OrderByDescending(x => x.q).Select(x => (x.c, x.q, x.r)).ToList();
    }

    /// <summary>Representantes que aparecem nas vendas da base e não estão na equipe da Revenda.</summary>
    public static List<(string codRep, double quantidade)> RepsSemEquipe(Dataset ds, string competencia, string codEstabel)
    {
        var eq = EquipeRevendaBase(ds, codEstabel).Select(e => e.CodRep).ToHashSet();
        var o = new Dictionary<string, double>();
        foreach (var l in ds.VendasRevenda ?? [])
        {
            if (l.Competencia != competencia || l.CodEstabel != codEstabel) continue;
            foreach (var c in new[] { l.CodRep, l.CodRep2 })
                if (!string.IsNullOrEmpty(c) && !eq.Contains(c)) o[c] = (o.TryGetValue(c, out var q) ? q : 0) + l.Quantidade;
        }
        return Fmt.OrdemJs(o.Keys).Select(k => (k, o[k])).OrderByDescending(x => x.Item2).ToList();
    }
}
