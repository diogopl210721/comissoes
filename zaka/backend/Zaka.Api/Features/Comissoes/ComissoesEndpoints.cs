// Comissões calculadas no servidor, fechamentos (aprovações) e o registro das ações de cada pessoa.
using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Zaka.Api.Features.Acesso;
using Zaka.Api.Features.Calculo;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Comissoes;

internal static partial class ComissoesEndpoints
{
    [GeneratedRegex("^[A-Za-z]{1,40}$")] private static partial Regex TipoValido();
    private static readonly ConcurrentDictionary<string, (DateTime ini, int n)> EventosPorPessoa = new();
    private static string Corta(string? s, int n) => s is null ? "" : s.Length > n ? s[..n] : s;
    private static string Agora() => DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss", CultureInfo.InvariantCulture);

    internal static void MapComissoes(this RouteGroupBuilder api)
    {
        // Dados das fontes, já filtrados pelo perfil (telas de consulta: captações, OS, pessoas).
        api.MapGet("/dados", async (HttpContext ctx, ServicoComissoes servico) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var c = await servico.Atual();
            var ds = Escopo.Dataset(c.Estado.Ds, quem.Json);
            return ds is null ? Comum.Erro(403, "Acesso bloqueado") : Results.Text(Ligacao.Json(ds), "application/json; charset=utf-8");
        }).WithName("Dados");

        // Comissões de todas as competências, com memória de cálculo, só do que a pessoa pode ver.
        api.MapGet("/comissoes", async (HttpContext ctx, ServicoComissoes servico) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var c = await servico.Atual();
            var esc = ServicoComissoes.Escopo(c.Ds, quem.Prof);
            var periodo = c.Periodo.ToDictionary(kv => kv.Key, kv => new ResultadoCompetencia
            {
                Comp = kv.Key,
                Lancamentos = kv.Value.Lancamentos.Where(l => ServicoComissoes.VeLancamento(esc, l)).ToList(),
                Resultados = kv.Value.Resultados.Where(r => ServicoComissoes.VeResultado(esc, r)).ToList(),
                Alertas = esc.Tudo ? kv.Value.Alertas : [],
            });
            var fechamentos = new Dictionary<string, object>();
            foreach (var comp in c.Comps)
                foreach (var eq in c.Ds.Equipes.Where(e => esc.Tudo || esc.EquipeIds.Contains(e.Id)))
                {
                    var s = ServicoComissoes.Status(c, comp, eq.Id);
                    fechamentos[$"{comp}|{eq.Id}"] = new { s.Status, s.Eventos, s.Alterado, s.Total, s.Bloqueados, s.ValorAprovado, podeAprovar = ServicoComissoes.PodeAprovar(c, quem.Prof, comp, eq) };
                }
            var e = c.Estado;
            return Results.Json(new
            {
                hoje = c.Hoje, compAtual = c.CompAtual, comps = c.Comps, periodo, fechamentos,
                versoes = e.Versoes,
                contestacoes = e.Contestacoes.Where(x => esc.Tudo || esc.ProfIds.Contains(x.ProfId)),
                ajustes = e.Ajustes.Where(x => esc.Tudo || esc.ProfIds.Contains(x.ProfId)),
                auditoria = quem.Adm ? e.Auditoria : [],
                rhEnviados = e.RhEnviados, rhPagos = e.RhPagos,
                participa = new
                {
                    revenda = AreasEndpoints.ParticipacaoRevenda(c.Ds, quem.Prof).Count > 0,
                    licitacao = AreasEndpoints.EquipeLicitacao(c.Ds).Any(p => !string.IsNullOrEmpty(quem.Prof.Matricula) && p.Matricula == quem.Prof.Matricula),
                },
            }, MontarEstado.Json);
        }).WithName("Comissoes");

        // "Dá pra ganhar mais" do consultor logado.
        api.MapGet("/potencial", async (string? comp, HttpContext ctx, ServicoComissoes servico) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var c = await servico.Atual();
            var compRef = comp is not null && c.Comps.Contains(comp) ? comp : c.CompAtual;
            var antes = c.Comps.Where(x => string.CompareOrdinal(x, compRef) < 0).ToList();
            var hist = antes.Skip(Math.Max(0, antes.Count - 3)).Select(x => c.Periodo[x]); // últimos 3 meses, como na tela
            var (itens, total, dsrPct) = Potencial.DoConsultor(c.Ds, c.Periodo[compRef], hist, c.VersaoDe(compRef).Params, quem.Id);
            return Results.Json(new { itens, total, dsrPct }, MontarEstado.Json);
        }).WithName("Potencial");

        // Registra uma ação (aprovação, ajuste, contestação, regra...). A permissão é conferida aqui.
        api.MapPost("/eventos", async (HttpContext ctx, JsonObject corpo, ServicoComissoes servico, IBanco banco) =>
        {
            var quem = Comum.DoContexto(ctx)!;
            var uid = corpo["uid"] is JsonValue u ? u.ToString() : null;
            var tipo = corpo["tipo"] is JsonValue tv && tv.TryGetValue<string>(out var ts) ? ts : null;
            if (string.IsNullOrEmpty(uid) || uid is "false" or "0" || tipo is null || !TipoValido().IsMatch(tipo)) return Comum.Erro(400, "Evento inválido");
            if (corpo["dados"] is not null and not JsonObject) return Comum.Erro(400, "Evento inválido");
            var dados = corpo["dados"] as JsonObject;
            if (dados is not null && Ligacao.Json(dados).Length > 20_000) return Comum.Erro(400, "Evento grande demais");
            var agora = DateTime.UtcNow;
            var cont = EventosPorPessoa.AddOrUpdate(quem.Id, _ => (agora, 1), (_, t) => agora - t.ini > TimeSpan.FromMinutes(1) ? (agora, 1) : (t.ini, t.n + 1));
            if (cont.n > 60) return Comum.Erro(429, "Muitas ações em pouco tempo. Aguarde um minuto.");

            var c = await servico.Atual();
            string? donoContestacao = null;
            if (tipo == "responderContestacao")
            {
                var idC = dados?["id"] is JsonValue iv ? iv.ToString() : null;
                donoContestacao = c.Estado.Contestacoes.FirstOrDefault(x => x.Id == idC)?.ProfId;
            }
            var recusa = Permissoes.Autorizar(tipo, dados, quem.Json, c.Estado.Ds, _ => donoContestacao);
            if (recusa is not null) return Comum.Erro(403, recusa);
            var gravar = Permissoes.CarimbarAutor(tipo, dados, quem.Json);

            if (tipo == "aprovacao")
            {
                // O valor aprovado é o total calculado aqui, nunca o que o navegador mandou.
                var partes = (gravar["chave"] is JsonValue cv ? cv.ToString() : "").Split('|');
                if (partes.Length != 2 || !c.Comps.Contains(partes[0])) return Comum.Erro(400, "Competência fora do período");
                var eq = c.Ds.Equipes.FirstOrDefault(x => x.Id == partes[1]);
                if (eq is null || gravar["evento"] is not JsonObject ev) return Comum.Erro(400, "Equipe não encontrada");
                var etapa = ev["etapa"] is JsonValue ef ? ef.ToString() : "";
                var st = ServicoComissoes.Status(c, partes[0], eq.Id);
                if (etapa is "supervisor" or "regional" or "geral")
                {
                    if (st.Status == "bloqueado") return Comum.Erro(409, "Há lançamentos bloqueados: resolva as exceções antes de aprovar");
                    if (!quem.Adm && !ServicoComissoes.PodeAprovar(c, quem.Prof, partes[0], eq)) return Comum.Erro(409, "Esta etapa não está aguardando a sua aprovação");
                }
                if (etapa == "devolucao" && string.IsNullOrWhiteSpace(ev["obs"]?.ToString())) return Comum.Erro(400, "Informe o motivo da devolução");
                ev["valor"] = st.Total; ev["data"] = Agora(); ev["obs"] = Corta(ev["obs"]?.ToString(), 1000);
            }
            if (tipo == "regra")
            {
                var v = gravar["versao"]?.Deserialize<RegraVersao>(MontarEstado.Json);
                if (v is null || !Regex.IsMatch(v.VigenciaInicio ?? "", @"^\d{4}-\d{2}$") || v.Params.Pv.Faixas.Count == 0) return Comum.Erro(400, "Versão de regras inválida");
                v.Id = $"v{c.Estado.Versoes.Count + 1}"; v.Autor = quem.Prof.Nome; v.CriadoEm = Agora();
                gravar["versao"] = JsonSerializer.SerializeToNode(v, MontarEstado.Json);
            }
            if (tipo == "importar")
            {
                var campo = gravar["campo"] is JsonValue fv ? fv.ToString() : "";
                if (!Importaveis.CampoChave.TryGetValue(campo, out var chave) || gravar["chave"]?.ToString() != chave || gravar["registros"] is not JsonArray { Count: <= 200 })
                    return Comum.Erro(400, "Importação inválida");
            }
            var id = await banco.InserirEvento("producao", Corta(uid, 60), tipo, Ligacao.Json(gravar), quem.Id);
            return Results.Json(new { id }, statusCode: 201);
        }).WithName("RegistrarEvento");
    }
}
