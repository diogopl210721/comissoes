// "Dá pra ganhar mais": o que o consultor ainda pode receber no mês se resolver as pendências
// ou alcançar o próximo prêmio. Usa as mesmas regras do cálculo.
using Zaka.Api.Features.Calculo;

namespace Zaka.Api.Features.Comissoes;

public sealed record ItemPotencial(string Id, string Tipo, string Titulo, string Detalhe, double Valor, string Rota);

public static class Potencial
{
    private static string Moeda(double v, int casas = 2) => "R$\u00a0" + Fmt.NumMinMax(v, casas, casas);
    private static string Inteiro(double v) => Fmt.NumMinMax(v, 0, 3);

    public static (List<ItemPotencial> itens, double total, double dsrPct) DoConsultor(Dataset ds, ResultadoCompetencia r, IEnumerable<ResultadoCompetencia> hist, Params p, string profId)
    {
        var itens = new List<ItemPotencial>();
        var eu = r.Resultados.FirstOrDefault(x => x.ProfId == profId);
        var prof = ds.Profissionais.FirstOrDefault(x => x.Id == profId);
        var dsrPct = eu?.DsrPct ?? r.Resultados.FirstOrDefault()?.DsrPct ?? 0;
        var capById = new Dictionary<string, SFCaptacao>(); foreach (var c in ds.Captacoes) capById[c.Id] = c;
        var contaById = new Dictionary<string, SFConta>(); foreach (var c in ds.Contas) contaById[c.Id] = c;
        bool Meus(Lancamento l) => l.ProfId == profId;
        double ValorCap(string capId, string sit)
        {
            if (!capById.TryGetValue(capId, out var c)) return 0;
            var seg = contaById.TryGetValue(c.ContaId, out var conta) ? conta.Segmento : "Empresa";
            return Calculos.CalcCaptacao(c.Recipiente, c.Qtd, c.Consumo, c.ContratoMeses, seg, sit, p, false).Valor;
        }

        if (prof?.Modulo == "COM")
        {
            double kgPendente = 0;
            foreach (var l in r.Lancamentos.Where(Meus))
            {
                var capId = l.OrigemIds?.FirstOrDefault();
                // 1. Instalação pendente (OS de tanque, central ou nova instalação)
                if (l.Tipo == "captacao" && l.Situacao == "Aguardando OS" && capId is not null)
                {
                    if (!capById.TryGetValue(capId, out var c)) continue;
                    var sit = !c.NovaCaptacao ? "Captação em outra linha" : c.Assinado ? "Captação Completa" : "Captação c/ Pendência";
                    var v = ValorCap(capId, sit);
                    kgPendente += Calculos.CalcCaptacao(c.Recipiente, c.Qtd, c.Consumo, c.ContratoMeses, "Empresa", sit, p, false).KgRanking;
                    if (v > 0) itens.Add(new(l.Id, "pendencia", $"Concluir a instalação · {l.ClienteNome ?? ""}",
                        l.Motivos.FirstOrDefault()?.Contains("central", StringComparison.Ordinal) == true ? "Falta a OS de central ou de nova instalação no TOTVS" : "Falta a OS de instalação concluída no TOTVS", v, "vendas"));
                }
                // 2. Nota fiscal faltando
                if (l.Tipo == "captacao" && l.Classificacao == "bloqueado" && l.Motivos.Any(m => m.Contains("nota fiscal", StringComparison.Ordinal)) && capId is not null && !string.IsNullOrEmpty(l.Situacao))
                {
                    var v = ValorCap(capId, l.Situacao);
                    if (v > 0) itens.Add(new(l.Id, "pendencia", $"Informar a nota fiscal · {l.ClienteNome ?? ""}", "A captação está bloqueada até a NF aparecer", v, "comissoes?cls=bloqueado"));
                }
                // 3. Peças com OS ainda aberta
                if (l.Tipo == "pecas" && l.Classificacao == "bloqueado" && l.Motivos.Any(m => m.Contains("sem conclusão", StringComparison.Ordinal)))
                {
                    var op = ds.Oportunidades.FirstOrDefault(o => o.Id == l.OrigemIds?.FirstOrDefault());
                    if (op is not null)
                    {
                        var v = Calculos.CalcPecas(op.Valor, op.Desconto, op.Parcelas, p, false).Valor;
                        if (v > 0) itens.Add(new(l.Id, "pendencia", $"Concluir a OS da venda de peças · {l.ClienteNome ?? ""}", $"Proposta {op.Proposta}", v, "vendas"));
                    }
                }
            }
            // 4. Contratos sem assinatura: a 2ª parcela (50%) é liberada quando assinar
            var vistos = new HashSet<string>();
            foreach (var l in new[] { r }.Concat(hist).SelectMany(x => x.Lancamentos).Where(l => Meus(l) && l.Tipo == "captacao" && l.Situacao == "Captação c/ Pendência" && l.Classificacao != "bloqueado"))
            {
                var capId = l.OrigemIds?.FirstOrDefault();
                if (capId is null || !vistos.Add(capId)) continue;
                if (!capById.TryGetValue(capId, out var c) || c.Assinado) continue;
                var v = ValorCap(capId, "Receber Diferença Ass.");
                if (v > 0) itens.Add(new($"ass-{capId}", "pendencia", $"Pegar a assinatura do contrato · {l.ClienteNome ?? ""}", "Libera os outros 50% da captação", v, "vendas"));
            }
            // 5. Prêmio de meta
            var kg = eu?.KgRanking ?? 0; var meta = eu?.MetaKg ?? p.Com.MetaKg;
            if (kg < meta)
            {
                var falta = meta - kg;
                itens.Add(new("meta", "premio", $"Faltam {Inteiro(Math.Ceiling(falta))} kg para o prêmio de meta",
                    kgPendente >= falta ? "As instalações pendentes já completam a meta" : $"Com as instalações pendentes, faltariam {Inteiro(Math.Max(0, Math.Ceiling(falta - kgPendente)))} kg", p.Com.PremioMetaValor, "vendas"));
            }
            else itens.Add(new("meta+", "dica", "Meta batida", $"Cada 1.000 kg a mais soma {Moeda(p.Com.PremioMetaValor / p.Com.MetaKg * 1000)} ao prêmio", 0, "vendas"));
            // 6. Prêmio granel
            var g = eu?.Granel ?? 0;
            if (g < p.Com.GranelMinimo)
            {
                var falta = p.Com.GranelMinimo - g;
                itens.Add(new("granel", "premio", $"Mais {Calculos.Js(falta)} captaç{(falta > 1 ? "ões" : "ão")} granel para o prêmio",
                    $"Com {Calculos.Js(p.Com.GranelMinimo)} captações granel no mês você recebe R$ {Calculos.Js(p.Com.GranelValor)} por captação", p.Com.GranelMinimo * p.Com.GranelValor, "vendas"));
            }
            else itens.Add(new("granel+", "dica", "Prêmio granel liberado", $"Cada captação granel a mais soma R$ {Calculos.Js(p.Com.GranelValor)}", 0, "vendas"));
        }
        else if (prof?.Modulo == "PV" && eu is not null)
        {
            var pa = eu.PctLB ?? 0; var metaLB = eu.MetaLB ?? 0;
            var atual = Calculos.FaixaDoLB(pa, p.Pv.Faixas);
            var prox = p.Pv.Faixas.OrderBy(f => f.Min).FirstOrDefault(f => f.Min > pa);
            if (prox is not null && metaLB > 0)
            {
                var falta = prox.Min * metaLB - (eu.LucroBruto ?? 0);
                itens.Add(new("faixa", "premio", $"Faltam {Moeda(falta, 0)} de lucro bruto para a próxima faixa", $"Faixa de {Calculos.Js(Math.Floor(prox.Min * 100 + 0.5))}% paga {Moeda(prox.Valor)}", prox.Valor - atual.Valor, "vendas"));
            }
            var at = eu.Atendimento ?? 0;
            if (at < p.Pv.OcorrenciaMinimo && atual.Valor > 0)
            {
                var perda = atual.Valor - atual.Valor * at / p.Pv.OcorrenciaMinimo;
                itens.Add(new("ocorr", "pendencia", $"Ocorrências no prazo: {Calculos.Js(Math.Floor(at * 100 + 0.5))}% (mínimo {Calculos.Js(Math.Floor(p.Pv.OcorrenciaMinimo * 100 + 0.5))}%)",
                    "Fechar as ocorrências em aberto dentro do prazo devolve a comissão cheia", Math.Floor(perda * 100 + 0.5) / 100, "vendas"));
            }
        }
        var total = itens.Sum(i => i.Valor);
        return (itens.OrderBy(i => i.Tipo == "dica" ? 1 : 0).ThenByDescending(i => i.Valor).ToList(), total, dsrPct);
    }
}
