// Comissão de Licitações (Analista, Assistente e Supervisora). Regras da planilha
// "Comissões Modelo Area de licitação" e do fechamento de novembro/2026. Valores sem DSR;
// o DSR entra no final sobre o total. O que a planilha não deixa claro fica em Pendencias.
namespace Zaka.Api.Features.Calculo;

public sealed record ParamsLic(double NovosAlto, double NovosBaixo, double Renovacao, double Dispensas, double Reajuste, double Pecas);
public sealed record ItemGranel(string? Codigo, string Cliente, double Preco, Dictionary<string, double> Tanques);
public sealed record ItemCilindro(string? Codigo, string Cliente, double Preco, double? VigenciaMeses, double? P13, double? P20, double? P45, double? P90);
public sealed record ItemReajuste(string? Codigo, string Cliente, double PrecoAnterior, double PrecoMajorado, double ConsumoRestanteKg);
public sealed record ItemPecas(string? Codigo, string Cliente, string? Nf, double Valor, string? Descricao);

public sealed class EntradaLic
{
    public string Papel { get; set; } = "analista"; public double Tabela { get; set; } public double ObjetivoKg { get; set; }
    public List<ItemGranel> NovosGranel { get; set; } = []; public List<ItemCilindro> NovosCilindros { get; set; } = [];
    public List<ItemGranel> RenovGranel { get; set; } = []; public List<ItemCilindro> RenovCilindros { get; set; } = [];
    public List<ItemGranel> DispensasGranel { get; set; } = []; public List<ItemCilindro> DispensasCilindros { get; set; } = [];
    public List<ItemReajuste> Reajustes { get; set; } = []; public List<ItemPecas> Pecas { get; set; } = [];
}

public sealed class ResultadoLic
{
    public Dictionary<string, double> Categorias { get; set; } = []; public double KgNovos { get; set; } public double Atingido { get; set; }
    public double TotalSemDSR { get; set; } public List<string> Passos { get; set; } = [];
}

public static class Licitacao
{
    private static string Brl(double v) => Fmt.Brl(v);
    private static string Num(double v) => Fmt.NumMinMax(v, 0, 2);
    private static string Pct(double v, int d = 2) => Fmt.Num(v * 100, d) + "%";

    public const double FatorAssistente = 0.15;
    public static readonly Dictionary<string, ParamsLic> Params = new()
    {
        ["analista"] = new(0.04, 0.02, 0.015, 0.005, 0.05, 0.02),
        ["assistente"] = new(0.08 * FatorAssistente, 0.04 * FatorAssistente, 0.03 * FatorAssistente, 0.0016, 0.015, 0.015),
        ["supervisora"] = new(0.048, 0.024, 0.018, 0.006, 0.10, 0.02),
    };
    /// <summary>Cliente novo só paga a faixa alta com preço ≥ 55% da Tabela.</summary>
    public const double LimitePrecoTabela = 0.55;
    public static readonly (string Tanque, double Kg)[] CapacidadeTanque = [("b190", 190), ("b500", 500), ("b1000", 1000), ("b2000", 2000), ("b4000", 4000)];

    public static readonly Pendencia[] Pendencias =
    [
        new("LIC1", "Cilindros em cliente novo: dividir pela vigência como na renovação?", "sim, (P13×13+P20×20+P45×45+P90×90) ÷ vigência ÷ 4", "Supervisora"),
        new("LIC2", "Percentual de reajuste de preços (Analista 5%, Assistente 1,5%, Supervisora 10%)", "usa os percentuais da planilha, sobre (preço majorado − anterior) × consumo restante", "Supervisora"),
        new("LIC3", "Dispensas: percentual fixo, sem a regra de 55% da Tabela", "sim; Assistente com 0,16% (valor digitado na planilha, não é 15% de nada)", "Supervisora"),
        new("LIC4", "Objetivo de 10.000 kg: há gatilho ou escala por atingimento?", "não; é só informativo (3,8% no exemplo de novembro)", "Supervisora"),
        new("LIC5", "Abas \"HÉLIO\" e \"Total de Condomínios\" da planilha", "fora do cálculo até serem explicadas", "Supervisora"),
        new("LIC6", "DSR da Supervisora digitado 19,233% e dos demais 19,23%", "DSR vem do calendário da Folha por localidade, igual para todos", "RH / Folha"),
    ];

    public static double KgGranel(Dictionary<string, double> t) => CapacidadeTanque.Sum(c => (t.TryGetValue(c.Tanque, out var q) ? q : 0) * c.Kg);

    /// <summary>kg de cilindros ÷ vigência ÷ 4; dispensa não divide pela vigência.</summary>
    public static double? KgCilindros(ItemCilindro c, bool dividePelaVigencia)
    {
        var kg = (c.P13 ?? 0) * 13 + (c.P20 ?? 0) * 20 + (c.P45 ?? 0) * 45 + (c.P90 ?? 0) * 90;
        if (!dividePelaVigencia) return kg / 4;
        if (c.VigenciaMeses is not > 0) return null;
        return kg / c.VigenciaMeses.Value / 4;
    }

    public static ResultadoLic Calcular(EntradaLic e)
    {
        var p = Params[e.Papel];
        var limite = e.Tabela * LimitePrecoTabela;
        var passos = new List<string>();
        var nome = e.Papel switch { "analista" => "Analista", "assistente" => "Assistente", _ => "Supervisora" };
        passos.Add($"{nome}: Tabela {Brl(e.Tabela)}/kg; cliente novo paga a faixa alta ({Pct(p.NovosAlto)}) com preço ≥ {Brl(limite)} ({Pct(LimitePrecoTabela, 0)} da Tabela), senão {Pct(p.NovosBaixo)}.");

        (double kgTotal, double total) Bloco(string titulo, List<ItemGranel> granel, List<ItemCilindro> cil, Func<double, double> taxa, bool vig)
        {
            double kgTotal = 0, total = 0;
            foreach (var g in granel)
            {
                var kg = KgGranel(g.Tanques); var pc = taxa(g.Preco); var v = kg * g.Preco * pc;
                kgTotal += kg; total += v;
                passos.Add($"{titulo} · {g.Cliente} (granel): {Num(kg)} kg × {Brl(g.Preco)} × {Pct(pc)} = {Brl(v)}.");
            }
            foreach (var c in cil)
            {
                var kg = KgCilindros(c, vig);
                if (kg is null) { passos.Add($"{titulo} · {c.Cliente} (cilindros): sem vigência informada, NÃO calculado."); continue; }
                var pc = taxa(c.Preco); var v = kg.Value * c.Preco * pc;
                kgTotal += kg.Value; total += v;
                passos.Add($"{titulo} · {c.Cliente} (cilindros): {Num(kg.Value)} kg{(vig ? $" (por mês, vigência {Calculos.Js(c.VigenciaMeses!.Value)})" : "")} × {Brl(c.Preco)} × {Pct(pc)} = {Brl(v)}.");
            }
            return (kgTotal, total);
        }

        var novos = Bloco("Novo", e.NovosGranel, e.NovosCilindros, pr => pr + 1e-9 >= limite ? p.NovosAlto : p.NovosBaixo, true);
        var renov = Bloco("Renovação", e.RenovGranel, e.RenovCilindros, _ => p.Renovacao, true);
        var disp = Bloco("Dispensa", e.DispensasGranel, e.DispensasCilindros, _ => p.Dispensas, false);

        double reaj = 0;
        foreach (var r in e.Reajustes)
        {
            var v = (r.PrecoMajorado - r.PrecoAnterior) * r.ConsumoRestanteKg * p.Reajuste;
            reaj += v;
            passos.Add($"Reajuste · {r.Cliente}: ({Brl(r.PrecoMajorado)} − {Brl(r.PrecoAnterior)}) × {Num(r.ConsumoRestanteKg)} kg × {Pct(p.Reajuste)} = {Brl(v)}.");
        }
        double pecas = 0;
        foreach (var x in e.Pecas)
        {
            var v = x.Valor * p.Pecas;
            pecas += v;
            passos.Add($"Peças e serviços · {x.Cliente}{(!string.IsNullOrEmpty(x.Nf) ? $" (NF {x.Nf})" : "")}: {Brl(x.Valor)} × {Pct(p.Pecas)} = {Brl(v)}.");
        }

        var categorias = new Dictionary<string, double>
        {
            ["Clientes novos"] = novos.total, ["Clientes renovação"] = renov.total, ["Clientes dispensas"] = disp.total, ["Ação de reajustes"] = reaj, ["Peças e serviços"] = pecas,
        };
        var totalSemDSR = novos.total + renov.total + disp.total + reaj + pecas;
        var atingido = e.ObjetivoKg > 0 ? novos.kgTotal / e.ObjetivoKg : 0;
        passos.Add($"Total sem DSR: {Brl(totalSemDSR)}. Volume de novos {Num(novos.kgTotal)} kg = {Pct(atingido, 1)} do objetivo de {Num(e.ObjetivoKg)} kg (informativo, não altera o valor).");
        return new ResultadoLic { Categorias = categorias, KgNovos = novos.kgTotal, Atingido = atingido, TotalSemDSR = totalSemDSR, Passos = passos };
    }

    /// <summary>Converte as linhas do banco (um mês) na entrada do cálculo. Bloco desconhecido ou sem tipo vai para ignoradas.</summary>
    public static (EntradaLic entrada, List<string> ignoradas) MontarEntrada(string papel, LicitacaoMes mes, IEnumerable<LinhaContratoLic> linhas)
    {
        var e = new EntradaLic { Papel = papel, Tabela = mes.Tabela, ObjetivoKg = mes.ObjetivoKg };
        var ignoradas = new List<string>();
        foreach (var l in linhas)
        {
            if (l.Bloco == "reajuste") { e.Reajustes.Add(new(l.CodCliente, l.Cliente, l.PrecoAnterior ?? 0, l.PrecoMajorado ?? 0, l.ConsumoRestanteKg ?? 0)); continue; }
            if (l.Bloco == "pecas") { e.Pecas.Add(new(l.CodCliente, l.Cliente, l.Nf, l.Valor ?? 0, l.Descricao)); continue; }
            var dest = l.Bloco switch
            {
                "novo" => (e.NovosGranel, e.NovosCilindros), "renovacao" => (e.RenovGranel, e.RenovCilindros), "dispensa" => (e.DispensasGranel, e.DispensasCilindros),
                _ => ((List<ItemGranel>, List<ItemCilindro>)?)null,
            };
            if (dest is null || (l.Tipo != "granel" && l.Tipo != "cilindros")) { ignoradas.Add($"{l.Bloco}/{l.Cliente}"); continue; }
            if (l.Tipo == "granel") dest.Value.Item1.Add(new(l.CodCliente, l.Cliente, l.Preco ?? 0, l.Tanques ?? []));
            else dest.Value.Item2.Add(new(l.CodCliente, l.Cliente, l.Preco ?? 0, l.VigenciaMeses is > 0 or < 0 ? l.VigenciaMeses : null, l.P13, l.P20, l.P45, l.P90));
        }
        return (e, ignoradas);
    }
}
