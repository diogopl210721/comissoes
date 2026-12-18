// Regras puras de comissão. Cada função devolve o valor e os passos da conta em português,
// que viram a memória de cálculo mostrada ao profissional.
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Zaka.Api.Features.Calculo;

public static class Fmt
{
    private static readonly CultureInfo Br = CultureInfo.GetCultureInfo("pt-BR");
    /// <summary>Número em pt-BR arredondado como o navegador: metade para longe do zero sobre o decimal mais curto.</summary>
    public static string Num(double v, int d = 0)
    {
        if (double.IsNaN(v) || double.IsInfinity(v)) return v.ToString(Br);
        var dec = decimal.Parse(v.ToString("R", CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture);
        return Math.Round(dec, d, MidpointRounding.AwayFromZero).ToString("N" + d, Br);
    }
    public static string Brl(double v) => "R$ " + Num(v, 2);
    /// <summary>Como o toLocaleString com mínimo e máximo de casas (ex.: padrão do navegador = 0 a 3).</summary>
    public static string NumMinMax(double v, int min, int max)
    {
        if (double.IsNaN(v) || double.IsInfinity(v)) return v.ToString(Br);
        var dec = Math.Round(decimal.Parse(v.ToString("R", CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture), max, MidpointRounding.AwayFromZero);
        var formato = "#,##0" + (max > 0 ? "." + new string('0', min) + new string('#', max - min) : "");
        return dec.ToString(formato, Br);
    }
    /// <summary>Ordem das chaves de um objeto do JavaScript: números inteiros primeiro (crescente), depois a ordem de inserção.</summary>
    public static IEnumerable<string> OrdemJs(IEnumerable<string> chavesNaOrdemDeInsercao)
    {
        var l = chavesNaOrdemDeInsercao.ToList();
        static bool Indice(string k) => k.Length > 0 && k.All(char.IsAsciiDigit) && (k == "0" || k[0] != '0') && k.Length <= 10 && ulong.Parse(k, CultureInfo.InvariantCulture) < 4294967295UL;
        return l.Where(Indice).OrderBy(k => ulong.Parse(k, CultureInfo.InvariantCulture)).Concat(l.Where(k => !Indice(k)));
    }
    public static string Pct(double v, int d = 0) => Num(v * 100, d) + "%";
    public static string DataBr(string? iso) => iso is null ? "" : string.Join('/', iso.Split('-').Reverse());
    /// <summary>Mesma ordem do localeCompare do navegador (pt-BR).</summary>
    public static int Comparar(string? a, string? b) => string.Compare(a, b, Br, CompareOptions.None);
}

public static class Calendario
{
    public static readonly string[] FeriadosNacionais =
    [
        "2025-01-01", "2025-04-18", "2025-04-21", "2025-05-01", "2025-09-07", "2025-10-12", "2025-11-02", "2025-11-15", "2025-11-20", "2025-12-25",
        "2026-01-01", "2026-04-03", "2026-04-21", "2026-05-01", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-15", "2026-11-20", "2026-12-25",
        "2027-01-01", "2027-03-26", "2027-04-21", "2027-05-01", "2027-09-07", "2027-10-12", "2027-11-02", "2027-11-15", "2027-11-20", "2027-12-25",
    ];
    private static readonly string[] Meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    private static readonly string[] MesesLongos = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

    private static (int a, int m) Partes(string comp) { var p = comp.Split('-'); return (int.Parse(p[0], CultureInfo.InvariantCulture), int.Parse(p[1], CultureInfo.InvariantCulture)); }
    public static string ProximaComp(string comp) { var (a, m) = Partes(comp); return m == 12 ? $"{a + 1}-01" : $"{a}-{m + 1:00}"; }
    public static string CompAnterior(string comp) { var (a, m) = Partes(comp); return m == 1 ? $"{a - 1}-12" : $"{a}-{m - 1:00}"; }
    public static List<string> CompsEntre(string ini, string fim) { var r = new List<string>(); for (var c = ini; string.CompareOrdinal(c, fim) <= 0; c = ProximaComp(c)) r.Add(c); return r; }
    public static string? CompDe(string? data) => string.IsNullOrEmpty(data) ? null : data[..7];
    public static string NomeComp(string comp, bool longo = false) { var (a, m) = Partes(comp); return longo ? $"{MesesLongos[m - 1]}/{a}" : $"{Meses[m - 1]}/{a.ToString(CultureInfo.InvariantCulture)[2..]}"; }
    public static string FimDoMes(string comp) { var (a, m) = Partes(comp); return $"{comp}-{DateTime.DaysInMonth(a, m):00}"; }

    public static (int descanso, int uteis) DiasDoMes(string comp)
    {
        var (a, m) = Partes(comp);
        int descanso = 0, uteis = 0;
        for (var d = 1; d <= DateTime.DaysInMonth(a, m); d++)
        {
            var iso = $"{comp}-{d:00}";
            if (new DateTime(a, m, d).DayOfWeek == DayOfWeek.Sunday || FeriadosNacionais.Contains(iso)) descanso++; else uteis++;
        }
        return (descanso, uteis);
    }

    public sealed record Dsr(double Pct, string Memoria, string Referencia);

    /// <summary>DSR de uma competência = dias de descanso ÷ dias úteis do mês seguinte.</summary>
    public static Dsr DsrDaCompetencia(string comp, Dictionary<string, double>? manual, string modo = "auto")
    {
        if (modo == "manual" && manual is not null && manual.TryGetValue(comp, out var v))
            return new(v, $"Informado manualmente para {NomeComp(comp)}", comp);
        var refe = ProximaComp(comp);
        var (descanso, uteis) = DiasDoMes(refe);
        return new(Math.Floor((double)descanso / uteis * 10000 + 0.5) / 10000,
            $"Calendário de {NomeComp(refe)}: {descanso} dias de descanso ÷ {uteis} dias úteis", refe);
    }

    /// <summary>Arredonda em 2 casas como o Math.round do JavaScript (metade para cima).</summary>
    public static double R2(double v) => Math.Floor((v + 2.220446049250313e-16) * 100 + 0.5) / 100;
}

public static class RegrasBase
{
    public static readonly int[] MotivosCentral = [1, 2, 3, 29, 45];
    public const int MotivoNovaInstalacao = 46;
    public static readonly string[] PalavrasCondominio = ["condominio", "condominios", "edificio", "residencial", "residence", "construtora", "incorporadora", "incorporacoes",
        "empreendimento", "empreendimentos", "loteamento", "spe", "administradora de condominios", "gestao condominial", "sindico"];

    public static string SemAcento(string s)
    {
        var sb = new StringBuilder();
        foreach (var ch in s.Normalize(NormalizationForm.FormD)) if (ch < '\u0300' || ch > '\u036f') sb.Append(ch);
        return sb.ToString();
    }

    public sealed record Segmento(string Valor, bool Ajustado, string? Palavra = null);

    /// <summary>Condomínio pelo nome do cliente (especificação §4.5).</summary>
    public static Segmento SegmentoPeloNome(string nome, string atual, IReadOnlyList<string>? excecoes = null)
    {
        if (atual == "Condomínio") return new(atual, false);
        var n = " " + Regex.Replace(SemAcento(nome).ToLowerInvariant(), "[^a-z0-9 ]", " ") + " ";
        if ((excecoes ?? []).Any(e => n.Contains(e.ToLowerInvariant(), StringComparison.Ordinal))) return new(atual, false);
        var achou = PalavrasCondominio.FirstOrDefault(w => n.Contains($" {w} ", StringComparison.Ordinal));
        return achou is null ? new(atual, false) : new("Condomínio", true, achou);
    }
}

public static class Calculos
{
    public sealed record Captacao(double Valor, double Kg, double Giro, double KgRanking, double Base, double Adicional, bool GiroBaixo, bool ForaTabela, List<string> Passos);

    public static Captacao CalcCaptacao(string recipiente, double qtd, double consumo, double contratoMeses, string segmento, string situacao, Params p, bool planilha)
    {
        var c = p.Com;
        if (!p.Recipientes.TryGetValue(recipiente, out var cap))
            return new(0, 0, 0, 0, 0, 0, false, true, [$"Recipiente {recipiente} não está na tabela de recipientes"]);
        var passos = new List<string>();
        var kg = cap * qtd;
        var giro = kg > 0 ? consumo / kg : 0;
        var giroBaixo = kg > c.KgLimiteGiro && giro < c.GiroMinimo;
        var u = giroBaixo ? kg * c.ReducaoGiroBaixo : kg;
        passos.Add($"Kg = {Fmt.Num(cap)} kg ({recipiente}) × {Calculos.Js(qtd)} = {Fmt.Num(kg)} kg");
        passos.Add($"Giro = consumo {Fmt.Num(consumo)} kg ÷ {Fmt.Num(kg)} kg = {Fmt.Num(giro, 2)}");
        if (giroBaixo) passos.Add($"Giro abaixo de {Fmt.Num(c.GiroMinimo, 1)} com mais de {Fmt.Num(c.KgLimiteGiro)} kg: considera {Fmt.Pct(c.ReducaoGiroBaixo)} = {Fmt.Num(u)} kg");

        var metade = situacao is "Captação c/ Pendência" or "Receber Diferença Ass.";
        var bas = contratoMeses / 12 * c.FatorBase * (metade ? u / 2 : u);
        passos.Add($"Base = {Calculos.Js(contratoMeses)} meses ÷ 12 × {Fmt.Num(c.FatorBase, 2)} × {Fmt.Num(metade ? u / 2 : u)} kg{(metade ? " (50%)" : "")} = {Fmt.Brl(bas)}");

        var cond = segmento == "Condomínio";
        double adicional; string motivoAd;
        if (situacao == "Captação em outra linha")
        {
            if (giroBaixo && planilha) { adicional = cond ? c.AdReduzidoCond : c.AdReduzidoDemais; motivoAd = "planilha paga adicional em outra linha com giro baixo"; }
            else if (giroBaixo) { adicional = c.AdOutraLinhaGiroBaixo; motivoAd = "outra linha com giro baixo (parâmetro)"; }
            else { adicional = 0; motivoAd = "outra linha não recebe adicional de cliente novo"; }
        }
        else if (giroBaixo || metade) { adicional = cond ? c.AdReduzidoCond : c.AdReduzidoDemais; motivoAd = giroBaixo ? "giro baixo" : "pagamento de 50%"; }
        else { adicional = cond ? c.AdCompletaCond : c.AdCompletaDemais; motivoAd = "captação completa"; }
        passos.Add($"Adicional de cliente novo ({(cond ? "condomínio" : segmento.ToLowerInvariant())}, {motivoAd}) = {Fmt.Brl(adicional)}");
        var valor = Calendario.R2(bas + adicional);
        passos.Add($"Comissão = {Fmt.Brl(bas)} + {Fmt.Brl(adicional)} = {Fmt.Brl(valor)}");
        var kgRanking = situacao == "Receber Diferença Ass." ? 0 : u;
        return new(valor, kg, giro, kgRanking, Calendario.R2(bas), adicional, giroBaixo, false, passos);
    }

    public sealed record Simples(double Valor, List<string> Passos, bool SemEquip = false);

    public static Simples CalcTransferido(string? recipiente, double qtd, Params p, bool planilha)
    {
        if (string.IsNullOrEmpty(recipiente)) return new(0, ["Equipamento não localizado: comissão fica zerada até completar"], true);
        // A planilha procura em Dados!A2:B14, que exclui o B60000
        if (!p.Recipientes.TryGetValue(recipiente, out var cap) || (planilha && recipiente == "B60000"))
            return new(0, [$"Recipiente {recipiente} sem capacidade na tabela"]);
        var valor = Calendario.R2(p.Com.TransferidoPorKg * cap * qtd);
        return new(valor, [$"{Fmt.Brl(p.Com.TransferidoPorKg)} × {Fmt.Num(cap)} kg ({recipiente}) × {Calculos.Js(qtd)} = {Fmt.Brl(valor)}"]);
    }

    public static Simples CalcPremioMeta(double kgAtingido, double metaKg, Params p)
    {
        if (kgAtingido >= metaKg && metaKg > 0)
        {
            var v = Calendario.R2(kgAtingido / metaKg * p.Com.PremioMetaValor);
            return new(v, [$"{Fmt.Num(kgAtingido)} kg ÷ {Fmt.Num(metaKg)} kg × {Fmt.Brl(p.Com.PremioMetaValor)} = {Fmt.Brl(v)}"]);
        }
        return new(0, [$"{Fmt.Num(kgAtingido)} kg abaixo da meta de {Fmt.Num(metaKg)} kg"]);
    }

    public static Simples CalcPremioGranel(double qtdGranel, Params p)
    {
        if (qtdGranel >= p.Com.GranelMinimo)
        {
            var v = qtdGranel * p.Com.GranelValor;
            return new(v, [$"{Calculos.Js(qtdGranel)} captações granel × {Fmt.Brl(p.Com.GranelValor)} = {Fmt.Brl(v)}"]);
        }
        return new(0, [$"{Calculos.Js(qtdGranel)} captações granel; mínimo de {Calculos.Js(p.Com.GranelMinimo)}"]);
    }

    public static double PctPecas(double desconto, double parcelas, Params p, bool planilha)
    {
        if (planilha) return 0; // #REF! zera a comissão de peças no modelo
        if (desconto > p.Com.PecasDescontoMax + 1e-9) return 0; // aditivo: desconto limitado a 20%
        return desconto == 0 && parcelas <= p.Com.PecasMaxParcelas ? p.Com.PecasPctCheio : p.Com.PecasPctReduzido;
    }

    public static Simples CalcPecas(double valor, double desconto, double parcelas, Params p, bool planilha)
    {
        var pc = PctPecas(desconto, parcelas, p, planilha);
        var v = Calendario.R2(valor * pc);
        var c = p.Com;
        var regra = desconto > c.PecasDescontoMax + 1e-9 ? $"com desconto de {Fmt.Pct(desconto)}, acima do limite de {Fmt.Pct(c.PecasDescontoMax)}: sem comissão"
            : desconto == 0 && parcelas <= c.PecasMaxParcelas ? $"sem desconto e até {Calculos.Js(c.PecasMaxParcelas)} parcelas"
            : $"com desconto de até {Fmt.Pct(c.PecasDescontoMax)} ou a partir de {Calculos.Js(c.PecasMaxParcelas + 1)}x";
        return new(v, planilha ? ["Planilha: fórmula do % com #REF! devolve vazio e a comissão vira 0"] : [$"{Fmt.Brl(valor)} {regra}: {Fmt.Pct(pc)} = {Fmt.Brl(v)}"]);
    }

    public sealed record Supervisor(double Equipe, double Bonus, List<string> PassosEquipe, List<string> PassosBonus);

    public static Supervisor CalcSupervisorCom(double somaABCD, double somaE, double pctOcorrencias, Params p)
    {
        var c = p.Com;
        var eq = Calendario.R2(somaABCD * c.SupPctEquipe + somaE * c.SupPctPecas);
        var bonus = pctOcorrencias >= c.SupBonusMinimo ? Calendario.R2(c.SupBonusValor * pctOcorrencias) : 0;
        return new(eq, bonus,
        [
            $"{Fmt.Pct(c.SupPctEquipe)} × {Fmt.Brl(somaABCD)} (captações, transferidos e prêmios da equipe) = {Fmt.Brl(somaABCD * c.SupPctEquipe)}",
            $"{Fmt.Pct(c.SupPctPecas)} × {Fmt.Brl(somaE)} (peças da equipe) = {Fmt.Brl(somaE * c.SupPctPecas)}",
        ],
        [pctOcorrencias >= c.SupBonusMinimo
            ? $"{Fmt.Pct(pctOcorrencias, 1)} no prazo ≥ {Fmt.Pct(c.SupBonusMinimo)}: {Fmt.Brl(c.SupBonusValor)} × {Fmt.Pct(pctOcorrencias, 1)} = {Fmt.Brl(bonus)}"
            : $"{Fmt.Pct(pctOcorrencias, 1)} no prazo, abaixo de {Fmt.Pct(c.SupBonusMinimo)}: sem bônus"]);
    }

    public static FaixaLB FaixaDoLB(double pctAtingido, List<FaixaLB> faixas)
    {
        var ord = faixas.OrderBy(f => f.Min).ToList();
        var f = ord[0];
        foreach (var x in ord) if (pctAtingido >= x.Min) f = x;
        return f;
    }

    public sealed record LucroBruto(double PctAtingido, double ComissaoLB, double Ajustada, List<string> Passos);

    public static LucroBruto CalcLucroBrutoPV(double lucro, double meta, double atendimento, Params p)
    {
        var pa = meta > 0 ? lucro / meta : 0;
        var f = FaixaDoLB(pa, p.Pv.Faixas);
        var g = f.Valor;
        var cheio = atendimento >= p.Pv.OcorrenciaMinimo;
        var j = cheio ? g : Calendario.R2(g * atendimento / p.Pv.OcorrenciaMinimo);
        return new(pa, g, j,
        [
            $"Atingimento = {Fmt.Brl(lucro)} ÷ {Fmt.Brl(meta)} = {Fmt.Pct(pa, 2)}",
            $"Faixa a partir de {Fmt.Pct(f.Min)} → {Fmt.Brl(g)}",
            cheio
                ? $"Atendimento de ocorrências {Fmt.Pct(atendimento, 2)} ≥ {Fmt.Pct(p.Pv.OcorrenciaMinimo)}: comissão cheia {Fmt.Brl(j)}"
                : $"Atendimento {Fmt.Pct(atendimento, 2)} abaixo de {Fmt.Pct(p.Pv.OcorrenciaMinimo)}: {Fmt.Brl(g)} × {Fmt.Pct(atendimento, 2)} ÷ {Fmt.Pct(p.Pv.OcorrenciaMinimo)} = {Fmt.Brl(j)}",
        ]);
    }

    public sealed record NovoNegocio(double Valor, string Nome, List<string> Passos);

    public static NovoNegocio CalcNovoNegocio(string tipo, double baseKg, double precoKg, double valorComodato, Params p, bool condominio, double? consumoKgMes)
    {
        var pv = p.Pv;
        if (tipo == "comodato")
        {
            var vc = Calendario.R2(valorComodato * pv.PctComodato);
            return new(vc, "Retirada de comodato", [$"{Fmt.Brl(valorComodato)} × {Fmt.Pct(pv.PctComodato)} = {Fmt.Brl(vc)}"]);
        }
        var reatAlta = tipo == "reativacao" && (condominio || (consumoKgMes ?? 0) >= pv.ReativacaoKgAlta);
        var (pc0, nome) = tipo switch
        {
            "consumo_extra" => (pv.PctConsumoExtra, "Consumo extra"),
            "reativacao" => (pv.PctReativacao, "Reativação"),
            "indicacao" => (pv.PctIndicacao, "Indicação"),
            "fid_contasim" => (pv.PctFidelizacao, "Fidelização Conta Sim"),
            "fid_pitstop" => (pv.PctFidelizacao, "Fidelização Pit Stop"),
            "fid_granel" => (pv.PctFidelizacao, "Fidelização Cilindro/Granel"),
            _ => throw new ArgumentOutOfRangeException(nameof(tipo), tipo, "Tipo de novo negócio desconhecido"),
        };
        var pc = reatAlta ? pv.PctReativacaoAlta : pc0;
        var v = Calendario.R2(baseKg * precoKg * pc);
        var passos = new List<string> { $"{Fmt.Num(baseKg)} kg × R$ {Fmt.Num(precoKg, 4)}/kg × {Fmt.Pct(pc)} = {Fmt.Brl(v)}" };
        if (tipo == "reativacao")
            passos.Insert(0, reatAlta
                ? $"Reativação com {(condominio ? "cliente condomínio" : $"consumo de {Fmt.Num(consumoKgMes ?? 0)} kg/mês")}: {Fmt.Pct(pv.PctReativacaoAlta)}"
                : $"Reativação abaixo de {Fmt.Num(pv.ReativacaoKgAlta)} kg/mês: {Fmt.Pct(pv.PctReativacao)}");
        return new(v, nome, passos);
    }

    /// <summary>Número como o JavaScript escreve num texto (sem separador de milhar).</summary>
    public static string Js(double v) => v.ToString("R", CultureInfo.InvariantCulture);
}
