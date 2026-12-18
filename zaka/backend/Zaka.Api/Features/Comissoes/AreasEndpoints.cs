// Revenda e Licitações: apuração do mês no servidor. Cada pessoa vê a própria comissão;
// administrador, presidente e gerentes veem a área inteira.
using Zaka.Api.Features.Acesso;
using Zaka.Api.Features.Calculo;

namespace Zaka.Api.Features.Comissoes;

internal static class AreasEndpoints
{
    /// <summary>Bases da Revenda em que a pessoa está na equipe (pelo código do representante ou pela matrícula).</summary>
    public static List<(string codEstabel, string codRep, string funcao)> ParticipacaoRevenda(Dataset ds, Profissional p)
    {
        var bases = (ds.VendasRevenda ?? []).Select(l => l.CodEstabel)
            .Concat((ds.RevendaEquipe ?? []).Select(e => e.CodEstabel))
            .Concat((ds.Manual?.EquipeRev ?? []).Values.Select(e => e.CodEstabel)).Distinct();
        var o = new List<(string, string, string)>();
        foreach (var b in bases)
            foreach (var e in Revenda.EquipeRevendaBase(ds, b))
                if ((!string.IsNullOrEmpty(p.CodTotvs) && e.CodRep == p.CodTotvs) || (!string.IsNullOrEmpty(p.Matricula) && !string.IsNullOrEmpty(e.Matricula) && e.Matricula == p.Matricula))
                    o.Add((b, e.CodRep, e.Funcao));
        return o;
    }

    public static List<LicitacaoPessoa> EquipeLicitacao(Dataset ds)
    {
        var real = (ds.LicitacaoEquipe ?? []).Where(p => p.Ativo != false).ToList();
        var mats = real.Select(p => p.Matricula).ToHashSet();
        var man = ds.Manual?.EquipeLic ?? [];
        return [.. real, .. Fmt.OrdemJs(man.Keys).Select(k => man[k]).Where(p => !mats.Contains(p.Matricula))];
    }

    private static readonly Dictionary<string, string> Funcao = new() { ["analista"] = "Analista", ["assistente"] = "Assistente", ["supervisora"] = "Supervisora" };

    internal static void MapAreas(this RouteGroupBuilder api)
    {
        api.MapGet("/revenda", async (HttpContext ctx, ServicoComissoes servico) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var c = await servico.Atual();
            var part = ParticipacaoRevenda(c.Ds, quem.Prof);
            if (!quem.Gestor && quem.Cargo != "regional" && part.Count == 0) return Comum.Erro(403, "Você não está na equipe da Revenda");
            var meses = Revenda.MesesRevenda(c.Ds).Select(m => new { m.competencia, bases = quem.Gestor || quem.Cargo == "regional" ? m.bases : m.bases.Where(b => part.Any(x => x.codEstabel == b)).ToList() });
            return Results.Json(new { meses, participacao = part.Select(x => new { x.codEstabel, x.codRep, x.funcao }), pendencias = Revenda.Pendencias }, MontarEstado.Json);
        }).WithName("RevendaMeses");

        api.MapGet("/revenda/{competencia}/{codEstabel}", async (string competencia, string codEstabel, HttpContext ctx, ServicoComissoes servico) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var c = await servico.Atual();
            var minha = ParticipacaoRevenda(c.Ds, quem.Prof).FirstOrDefault(x => x.codEstabel == codEstabel);
            var regionalDaBase = quem.Cargo == "regional" && c.Ds.Bases.Any(b => b.Id == codEstabel && b.RegionalId == quem.Prof.RegionalId);
            var veTudo = quem.Gestor || regionalDaBase || minha.funcao == "supervisor";
            if (!veTudo && minha.codRep is null) return Comum.Erro(403, "Você não está na equipe da Revenda desta base");
            var d = Revenda.MontarDados(c.Ds, competencia, codEstabel);
            var ap = Revenda.ApurarMes(d);
            var pessoas = veTudo ? ap.Pessoas : ap.Pessoas.Where(p => p.CodRep == minha.codRep).ToList();
            var origens = pessoas.ToDictionary(p => p.CodRep, p => Revenda.OrigemDaPessoa(c.Ds, d, p.CodRep, p.Funcao));
            return Results.Json(new
            {
                competencia, codEstabel, nomeBase = d.NomeBase, dsrPct = d.DsrPct, metas = veTudo ? d.Metas : null,
                pessoas, avisos = veTudo ? ap.Avisos : [], volumes = veTudo ? ap.Volumes : null,
                ap.VolP13, ap.KgInd, ap.Faixa, ap.MetaIndKg, origens, veTudo,
                metasConsultor = d.MetasConsultor.Where(kv => pessoas.Any(p => p.CodRep == kv.Key)).ToDictionary(kv => kv.Key, kv => kv.Value),
                metaBase = d.Metas is null ? null : new { d.Metas.MetaP13, d.Metas.MetaP20, d.Metas.MetaP45 },
                limites = new { p13 = ParamsRev.Padrao.LimiteP13, indKg = ParamsRev.Padrao.LimiteIndKg },
            }, MontarEstado.Json);
        }).WithName("RevendaApuracao");

        api.MapGet("/licitacao", async (string? competencia, HttpContext ctx, ServicoComissoes servico) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var c = await servico.Atual();
            var equipe = EquipeLicitacao(c.Ds);
            var eu = equipe.FirstOrDefault(p => !string.IsNullOrEmpty(quem.Prof.Matricula) && p.Matricula == quem.Prof.Matricula);
            var veTudo = quem.Gestor || eu?.Papel == "supervisora";
            if (!veTudo && eu is null) return Comum.Erro(403, "Você não está na equipe de Licitações");
            var meses = (c.Ds.LicitacaoMes ?? []).Select(m => m.Competencia).OrderDescending(StringComparer.Ordinal).ToList();
            var comp = competencia is not null && meses.Contains(competencia) ? competencia : meses.FirstOrDefault();
            var mes = (c.Ds.LicitacaoMes ?? []).FirstOrDefault(m => m.Competencia == comp);
            if (mes is null) return Results.Json(new { meses, competencia = (string?)null, pessoas = Array.Empty<object>(), ignoradas = Array.Empty<string>(), pendencias = Licitacao.Pendencias, veTudo }, MontarEstado.Json);
            var tabDsr = Revenda.DsrComManual(c.Ds);
            var pagamento = Calendario.ProximaComp(mes.Competencia);
            var ignoradas = new List<string>();
            var contratos = (c.Ds.LicitacaoContratos ?? []).Where(x => x.Competencia == mes.Competencia).ToList();
            var pessoas = equipe.Where(p => veTudo || p.Matricula == eu!.Matricula).Select(p =>
            {
                var (entrada, ign) = Licitacao.MontarEntrada(p.Papel, mes, contratos);
                ignoradas = ign;
                var r = Licitacao.Calcular(entrada);
                double? dsrPct = null;
                if (!string.IsNullOrEmpty(p.Localidade))
                    foreach (var loc in Fmt.OrdemJs(tabDsr.Keys))
                        if (string.Equals(loc, p.Localidade, StringComparison.OrdinalIgnoreCase)) { dsrPct = tabDsr[loc].TryGetValue(pagamento, out var v) ? v : null; break; }
                var t = Revenda.AplicarDSR(r.TotalSemDSR, dsrPct ?? 0);
                return new
                {
                    p.Nome, p.Papel, funcao = Funcao.GetValueOrDefault(p.Papel, p.Papel), p.Matricula, p.Localidade, r.Categorias, r.TotalSemDSR, r.KgNovos, r.Atingido,
                    dsrPct, dsr = t.dsr, total = t.total,
                    passos = dsrPct is null ? [.. r.Passos, "DSR da localidade no mês do pagamento não informado (tabela dsr_localidade): total sem DSR"] : r.Passos.Concat(t.passos).ToList(),
                };
            }).ToList();
            return Results.Json(new { meses, competencia = mes.Competencia, tabela = mes.Tabela, objetivoKg = mes.ObjetivoKg, pessoas, ignoradas = veTudo ? ignoradas : [], pendencias = Licitacao.Pendencias, veTudo }, MontarEstado.Json);
        }).WithName("LicitacaoApuracao");
    }
}
