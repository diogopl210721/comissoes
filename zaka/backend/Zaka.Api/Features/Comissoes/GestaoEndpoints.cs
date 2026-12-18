// Telas do administrador: comparação com a planilha atual, simulação de regras antes de publicar,
// auditoria das cargas (recalcular com os dados de um dia) e dados a completar.
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Zaka.Api.Features.Acesso;
using Zaka.Api.Features.Calculo;
using Zaka.Api.Features.Carga;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Comissoes;

internal static class GestaoEndpoints
{
    private static IResult? SoAdm(HttpContext ctx) => Comum.DoContexto(ctx)!.Adm ? null : Comum.Erro(403, "Somente o administrador");

    internal static void MapGestao(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/gestao");

        // Como a planilha atual calcularia (mesmos dados, com as limitações dela) para mostrar as diferenças.
        g.MapGet("/planilha", async (HttpContext ctx, ServicoComissoes servico) =>
        {
            if (SoAdm(ctx) is { } r) return r;
            var c = await servico.Atual();
            return Results.Json(Motor.CalcularPeriodo(c.Ds, c.VersaoDe, c.Comps, planilha: true), MontarEstado.Json);
        }).WithName("ComparativoPlanilha");

        // Impacto de uma regra nova na competência atual, antes de publicar.
        g.MapPost("/simular", async (HttpContext ctx, JsonObject corpo, ServicoComissoes servico) =>
        {
            if (SoAdm(ctx) is { } r) return r;
            var novo = corpo["params"]?.Deserialize<Params>(MontarEstado.Json);
            if (novo is null || novo.Pv.Faixas.Count == 0) return Comum.Erro(400, "Parâmetros inválidos");
            var c = await servico.Atual();
            var pagos = new Dictionary<string, string>(Motor.ChavesHistoricas(c.Ds));
            foreach (var comp in c.Comps.Where(x => string.CompareOrdinal(x, c.CompAtual) < 0))
                foreach (var (k, v) in c.Periodo[comp].PagosNovos) pagos[k] = v;
            var vig = c.VersaoDe(c.CompAtual);
            var sim = Motor.CalcularCompetencia(c.Ds, new RegraVersao { Id = "simulação", VigenciaInicio = vig.VigenciaInicio, Params = novo, Autor = vig.Autor, Motivo = vig.Motivo, CriadoEm = vig.CriadoEm }, c.CompAtual, pagos);
            var atual = c.Periodo[c.CompAtual];
            var porEq = c.Ds.Equipes.Select(e => new
            {
                equipeId = e.Id,
                antes = Calendario.R2(atual.Resultados.Where(x => x.EquipeId == e.Id).Sum(x => x.Total)),
                depois = Calendario.R2(sim.Resultados.Where(x => x.EquipeId == e.Id).Sum(x => x.Total)),
            }).ToList();
            return Results.Json(new { antes = porEq.Sum(x => x.antes), depois = porEq.Sum(x => x.depois), porEq }, MontarEstado.Json);
        }).WithName("SimularRegra");

        g.MapGet("/cargas", async (HttpContext ctx, IBanco banco) =>
        {
            if (SoAdm(ctx) is { } r) return r;
            var l = await banco.Consultar("select id, hash, linhas, lida_em from plataforma.cargas order by id desc limit 100");
            return Results.Json(l.Select(x => new { id = Convert.ToInt64(x["id"], CultureInfo.InvariantCulture), hash = x["hash"], linhas = x["linhas"], lidaEm = x["lida_em"] }));
        }).WithName("Cargas");

        // Recalcula um mês com os dados exatamente como estavam numa carga anterior e compara com os de hoje.
        g.MapGet("/cargas/{id}/recalcular", async (string id, string mes, HttpContext ctx, IBanco banco, ServicoComissoes servico) =>
        {
            if (SoAdm(ctx) is { } r) return r;
            if (!long.TryParse(id, NumberStyles.None, CultureInfo.InvariantCulture, out var idCarga)) return Comum.Erro(404, "Carga não encontrada");
            var linhas = await banco.Consultar("select hash, dados from plataforma.cargas where id = $1", idCarga);
            if (linhas.Count == 0 || linhas[0]["dados"] is not string texto) return Comum.Erro(404, "Carga não encontrada");
            var c = await servico.Atual();
            if (!c.Comps.Contains(mes)) return Comum.Erro(400, "Competência fora do período");
            var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(texto))).ToLowerInvariant();
            var estado = MontarEstado.Reconstruir((JsonObject)JsonNode.Parse(texto)!, await servico.Eventos());
            var dsAntigo = MontarEstado.ParaCalculo(estado.Ds);
            var antigo = ServicoComissoes.AplicarAjustes(Motor.CalcularPeriodo(dsAntigo, comp => RegrasPadrao.DaCompetencia(estado.Versoes, comp), c.Comps.Where(x => string.CompareOrdinal(x, mes) <= 0)), estado.Ajustes)[mes];
            var atual = c.Periodo[mes];
            var ids = antigo.Resultados.Concat(atual.Resultados).Select(x => x.ProfId).Distinct();
            var res = ids.Select(pid => new
            {
                nome = dsAntigo.Profissionais.FirstOrDefault(p => p.Id == pid)?.Nome ?? pid,
                antes = antigo.Resultados.FirstOrDefault(x => x.ProfId == pid)?.Total ?? 0,
                agora = atual.Resultados.FirstOrDefault(x => x.ProfId == pid)?.Total ?? 0,
            }).OrderByDescending(x => Math.Abs(x.agora - x.antes)).ThenByDescending(x => x.agora).ToList();
            var registros = dsAntigo.Contas.Count + dsAntigo.Captacoes.Count + dsAntigo.Oportunidades.Count + dsAntigo.Ocorrencias.Count + dsAntigo.Os.Count + (dsAntigo.Acordos?.Count ?? 0);
            return Results.Json(new { hash, integra = (string?)linhas[0]["hash"] == hash, linhas = res, registros }, MontarEstado.Json);
        }).WithName("RecalcularCarga");

        g.MapGet("/diagnostico", async (HttpContext ctx, Plataforma plataforma, Ligacao ligacao, SituacaoCarga situacao) =>
        {
            if (SoAdm(ctx) is { } r) return r;
            try { await plataforma.Atual(); } catch (InvalidOperationException) { /* o diagnóstico mostra o erro */ }
            return Results.Json(new { banco = "PostgreSQL", ligacao = ligacao.UltimoDiagnostico, cargaAutomatica = situacao, microsoft = Acesso.LoginMicrosoft.Ativo });
        }).WithName("Diagnostico");

        // Dados a completar da Revenda: clientes sem Representante 2 e representantes fora da equipe.
        g.MapGet("/completar/revenda/{competencia}/{codEstabel}", async (string competencia, string codEstabel, HttpContext ctx, ServicoComissoes servico) =>
        {
            if (SoAdm(ctx) is { } r) return r;
            var c = await servico.Atual();
            return Results.Json(new
            {
                semRep2 = Revenda.ClientesSemRep2(c.Ds, competencia, codEstabel).Select(x => new { x.codCliente, x.quantidade, codRep1 = x.codRep1 }),
                repsSemEquipe = Revenda.RepsSemEquipe(c.Ds, competencia, codEstabel).Select(x => new { x.codRep, x.quantidade }),
                equipe = Revenda.EquipeRevendaBase(c.Ds, codEstabel),
                dsr = Revenda.DsrComManual(c.Ds),
            }, MontarEstado.Json);
        }).WithName("CompletarRevenda");
    }
}
