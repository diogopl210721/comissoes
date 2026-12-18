// Carga de Licitações a partir da planilha mensal de comissões (.xlsx).
// Lê só a primeira aba (Analista): os contratos são os mesmos das demais, que só mudam os percentuais.
// Nunca grava nome de pessoa: a planilha só entrega mês, Tabela, objetivo e contratos de clientes.
using System.Globalization;
using System.Text.RegularExpressions;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Carga;

using Linha = Dictionary<string, object?>;

public static class Licitacao
{
    private static string Sem(string s) => Rh.SemAcento(s).ToLowerInvariant();
    private static string Txt(Celula c) => c.Valor is null ? "" : c.Texto.Trim();
    private static double? Num(Celula c) => c.Valor switch
    {
        null => null,
        double d => d,
        DateTime => null,
        var v => double.TryParse(Convert.ToString(v, CultureInfo.InvariantCulture)?.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var n) ? n : null,
    };

    private static readonly (Regex re, string bloco, string? tipo)[] Blocos =
    [
        (new("novos.*granel"), "novo", "granel"), (new("novos.*cilindros"), "novo", "cilindros"),
        (new("renovacao.*granel|renovacao"), "renovacao", null), // tipo decidido pelo cabeçalho
        (new("dispensas.*granel"), "dispensa", "granel"), (new("dispensas.*cilindros"), "dispensa", "cilindros"),
        (new("reajuste"), "reajuste", null), (new("pecas"), "pecas", null),
    ];

    public sealed record Leitura(Linha Mes, List<Linha> Contratos, List<string> Avisos);

    public static Leitura Ler(Xlsx.Aba ws)
    {
        var avisos = new List<string>();
        var dt = ws.Em("C4").Valor;
        var competencia = dt switch
        {
            DateTime d => $"{d.Year}-{d.Month:00}",
            _ when Regex.IsMatch(Convert.ToString(dt, CultureInfo.InvariantCulture) ?? "", @"^\d{4}-\d{2}") => Convert.ToString(dt, CultureInfo.InvariantCulture)![..7],
            _ => null,
        };
        var tabela = Num(ws.Em("C6")); var objetivo = Num(ws.Em("C9"));
        if (competencia is null) throw new InvalidOperationException("Mês de referência (C4) não encontrado na planilha.");
        if (tabela is null or 0) throw new InvalidOperationException("Tabela (C6) não encontrada na planilha.");
        var contratos = new List<Linha>();
        string? bloco = null, tipo = null; var seq = 0;
        for (var r = 1; r <= ws.UltimaLinha; r++)
        {
            var b = Txt(ws.Em(r, 2)); var c = Txt(ws.Em(r, 3));
            if (Sem(b) == "codigo") // linha de cabeçalho de bloco
            {
                var t = Sem(c); var f = Sem(Txt(ws.Em(r, 6)));
                var achado = Blocos.FirstOrDefault(x => x.re.IsMatch(t));
                if (achado.bloco is not null)
                {
                    // cada bloco tem duas linhas de cabeçalho (mescladas); só a primeira traz "Tanques"/"Cilindros"/"Preço"
                    var primeira = Regex.IsMatch(f, "^(tanques|cilindros|preco)") || (achado.tipo is not null && achado.bloco != bloco);
                    if (primeira && c != "")
                    {
                        bloco = achado.bloco;
                        tipo = achado.tipo ?? (f.StartsWith("tanques") ? "granel" : f.StartsWith("cilindros") ? "cilindros" : null);
                        seq = 0;
                    }
                }
                continue;
            }
            if (Regex.IsMatch(b, "assinatura", RegexOptions.IgnoreCase) || Regex.IsMatch(c, "assinatura", RegexOptions.IgnoreCase)) { bloco = null; continue; }
            if (bloco is null || c == "" || Regex.IsMatch(c, "^total", RegexOptions.IgnoreCase)) continue;
            var l = new Linha
            {
                ["competencia"] = competencia, ["bloco"] = bloco, ["seq"] = ++seq, ["cod_cliente"] = b == "" ? null : b, ["cliente"] = c[..Math.Min(120, c.Length)],
                ["tipo"] = null, ["preco"] = null, ["b190"] = null, ["b500"] = null, ["b1000"] = null, ["b2000"] = null, ["b4000"] = null,
                ["p13"] = null, ["p20"] = null, ["p45"] = null, ["p90"] = null, ["vigencia_meses"] = null,
                ["preco_anterior"] = null, ["preco_majorado"] = null, ["consumo_restante_kg"] = null, ["valor"] = null, ["nf"] = null, ["descricao"] = null,
            };
            if (bloco == "reajuste") { l["preco_anterior"] = Num(ws.Em(r, 6)); l["preco_majorado"] = Num(ws.Em(r, 8)); l["consumo_restante_kg"] = Num(ws.Em(r, 10)); }
            else if (bloco == "pecas")
            {
                var nf = Txt(ws.Em(r, 4)); var desc = Txt(ws.Em(r, 8));
                l["nf"] = nf == "" ? null : nf; l["valor"] = Num(ws.Em(r, 6)); l["descricao"] = desc == "" ? null : desc[..Math.Min(300, desc.Length)];
            }
            else
            {
                l["tipo"] = tipo; l["preco"] = Num(ws.Em(r, 5));
                if (tipo == "granel") { l["b190"] = Num(ws.Em(r, 6)); l["b500"] = Num(ws.Em(r, 7)); l["b1000"] = Num(ws.Em(r, 8)); l["b2000"] = Num(ws.Em(r, 9)); l["b4000"] = Num(ws.Em(r, 10)); }
                else { l["p20"] = Num(ws.Em(r, 6)); l["p45"] = Num(ws.Em(r, 7)); l["p90"] = Num(ws.Em(r, 8)); l["p13"] = Num(ws.Em(r, 9)); l["vigencia_meses"] = Num(ws.Em(r, 10)); }
                if (l["preco"] is null) avisos.Add($"{bloco}/{c}: sem preço (linha {r}).");
                if (tipo == "cilindros" && bloco != "dispensa" && l["vigencia_meses"] is null or 0d) avisos.Add($"{bloco}/{c}: cilindros sem vigência; o cálculo vai ignorar a linha.");
            }
            contratos.Add(l);
        }
        return new(new Linha { ["competencia"] = competencia, ["tabela"] = tabela, ["objetivo_kg"] = objetivo ?? 0 }, contratos, avisos);
    }

    public static async Task<(ResultadoCarga r, string competencia)> Executar(string arquivo, IBanco? banco, bool simular)
    {
        var x = Ler(Xlsx.Abrir(arquivo).Abas[0]);
        var comp = (string)x.Mes["competencia"]!;
        var resumo = new Dictionary<string, int> { ["licitacao_mes"] = 1, ["licitacao_contratos"] = x.Contratos.Count };
        if (simular || banco is null) return (new(resumo, x.Avisos, false), comp);
        var g = await Gravar.Executar(banco, new() { ["licitacao_mes"] = [x.Mes], ["licitacao_contratos"] = x.Contratos }, [Gravar.Licitacao(comp)]);
        return (new(g, x.Avisos, true), comp);
    }
}
