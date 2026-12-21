// Cálculo do período no servidor, com cache: refaz só quando chegam dados novos das fontes
// ou um evento novo (aprovação, regra, ajuste...). Entrega a cada pessoa só o que ela pode ver.
using System.Text.Json.Nodes;
using Zaka.Api.Features.Calculo;
using Zaka.Api.Features.Dados;

namespace Zaka.Api.Features.Comissoes;

public sealed record EscopoPessoa(HashSet<string> ProfIds, HashSet<string> EquipeIds, bool Tudo, bool SoProprio);

public sealed record StatusEquipe(string Status, List<EventoAprov> Eventos, bool Alterado, double Total, int Bloqueados, double? ValorAprovado);

public sealed class Calculado
{
    public required Estado Estado { get; init; }
    public required Dataset Ds { get; init; }
    public required List<string> Comps { get; init; }
    public required string CompAtual { get; init; }
    public required string Hoje { get; init; }
    public required Dictionary<string, ResultadoCompetencia> Periodo { get; init; }
    public RegraVersao VersaoDe(string comp) => RegrasPadrao.DaCompetencia(Estado.Versoes, comp);
}

public sealed class ServicoComissoes(Plataforma plataforma, IBanco banco, Configuracao cfg)
{
    private readonly SemaphoreSlim _trava = new(1, 1);
    private (JsonObject? fonte, long ultimoEvento, string hoje, Calculado? r) _cache;

    public static string Hoje(Configuracao cfg) => cfg.DataReferencia ?? DateTime.Now.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Doze competências até o mês de referência.</summary>
    public static List<string> Competencias(string hoje)
    {
        var atual = hoje[..7];
        var ini = atual;
        for (var i = 0; i < 11; i++) ini = Calendario.CompAnterior(ini);
        return Calendario.CompsEntre(ini, atual);
    }

    public async Task<List<Evento>> Eventos()
    {
        var linhas = await banco.Consultar("select id, uid, criado_em, tipo, dados, autor from plataforma.eventos where sala = 'producao' order by id");
        return linhas.Select(r => new Evento(Convert.ToInt64(r["id"], System.Globalization.CultureInfo.InvariantCulture), (string?)r["uid"] ?? "",
            (r["criado_em"] is DateTime dt ? dt.ToUniversalTime() : DateTime.UtcNow).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", System.Globalization.CultureInfo.InvariantCulture),
            (string?)r["tipo"] ?? "", r["dados"] is string js ? JsonNode.Parse(js) as JsonObject : null, (string?)r["autor"])).ToList();
    }

    public async Task<Calculado> Atual()
    {
        var fonte = await plataforma.Atual();
        var ult = await banco.Consultar("select coalesce(max(id), 0) as id from plataforma.eventos where sala = 'producao'");
        var ultimo = Convert.ToInt64(ult[0]["id"], System.Globalization.CultureInfo.InvariantCulture);
        var hoje = Hoje(cfg);
        var c = _cache;
        if (c.r is not null && ReferenceEquals(c.fonte, fonte) && c.ultimoEvento == ultimo && c.hoje == hoje) return c.r;
        await _trava.WaitAsync();
        try
        {
            c = _cache;
            if (c.r is not null && ReferenceEquals(c.fonte, fonte) && c.ultimoEvento == ultimo && c.hoje == hoje) return c.r;
            var estado = MontarEstado.Reconstruir(fonte, await Eventos());
            var ds = MontarEstado.ParaCalculo(estado.Ds);
            var comps = Competencias(hoje);
            var periodo = AplicarAjustes(Motor.CalcularPeriodo(ds, comp => RegrasPadrao.DaCompetencia(estado.Versoes, comp), comps), estado.Ajustes);
            var r = new Calculado { Estado = estado, Ds = ds, Comps = comps, CompAtual = comps[^1], Hoje = hoje, Periodo = periodo };
            _cache = (fonte, ultimo, hoje, r);
            return r;
        }
        finally { _trava.Release(); }
    }

    /// <summary>Ajustes e estornos aprovados entram como lançamentos próprios, sem editar o histórico.</summary>
    public static Dictionary<string, ResultadoCompetencia> AplicarAjustes(Dictionary<string, ResultadoCompetencia> per, List<Ajuste> ajustes)
    {
        foreach (var a in ajustes)
        {
            if (!per.TryGetValue(a.Comp, out var r)) continue;
            var nome = a.Valor < 0 ? "Estorno" : "Ajuste";
            r.Lancamentos.Add(new Lancamento
            {
                Id = $"{a.Comp}|ajuste|{a.Id}", Comp = a.Comp, ProfId = a.ProfId, EquipeId = a.EquipeId, Modulo = a.Modulo, Tipo = "ajuste", Categoria = "Ajustes",
                Chave = $"AJU|{a.Id}", Parcela = "1/1", Valor = a.Valor, Classificacao = "liberado", Motivos = [a.Motivo], RegraVersao = "-",
                Data = a.Data.Length >= 10 ? a.Data[..10] : a.Data, Situacao = nome,
                Memoria = new Memoria { Formula = "Ajuste manual aprovado (não altera o histórico)", Passos = [$"{nome} de {Fmt.Brl(a.Valor)}: {a.Motivo}"], Origem = [new Origem("Plataforma", "Ajuste", a.Id, a.Ref ?? a.Motivo)] },
            });
            var x = r.Resultados.FirstOrDefault(y => y.ProfId == a.ProfId);
            if (x is not null)
            {
                x.Categorias["Ajustes"] = (x.Categorias.TryGetValue("Ajustes", out var v) ? v : 0) + a.Valor;
                x.TotalSemDSR += a.Valor; x.Total = Calendario.R2(x.Total + a.Valor);
            }
            else r.Resultados.Add(new ResultadoProf { ProfId = a.ProfId, EquipeId = a.EquipeId, Modulo = a.Modulo, Comp = a.Comp, Categorias = new() { ["Ajustes"] = a.Valor }, TotalSemDSR = a.Valor, Total = a.Valor });
        }
        return per;
    }

    /// <summary>Quem a pessoa enxerga: presidente e administrador tudo; gerente geral o próprio módulo; regional a regional;
    /// supervisor as equipes que supervisiona; consultor só a si mesmo.</summary>
    public static EscopoPessoa Escopo(Dataset ds, Profissional? quem)
    {
        var prof = new HashSet<string>(); var eqs = new HashSet<string>();
        if (quem is null) return new(prof, eqs, false, true);
        void Add(Equipe e) { eqs.Add(e.Id); prof.Add(e.SupervisorId); foreach (var p in ds.Profissionais.Where(p => p.EquipeId == e.Id)) prof.Add(p.Id); }
        switch (quem.Cargo)
        {
            case "presidente" or "admin": ds.Equipes.ForEach(Add); return new(prof, eqs, true, false);
            case "gg": ds.Equipes.Where(e => e.Modulo == quem.Modulo).ToList().ForEach(Add); break;
            case "regional": ds.Equipes.Where(e => e.RegionalId == quem.RegionalId).ToList().ForEach(Add); break;
            case "supervisor": ds.Equipes.Where(e => e.SupervisorId == quem.Id).ToList().ForEach(Add); break;
        }
        prof.Add(quem.Id);
        return new(prof, eqs, false, quem.Cargo == "consultor");
    }

    public static bool VeLancamento(EscopoPessoa e, Lancamento l) =>
        e.Tudo || e.ProfIds.Contains(l.ProfId) || (!e.SoProprio && l.ProfId.StartsWith("sem-id", StringComparison.Ordinal) && l.EquipeId is not null && e.EquipeIds.Contains(l.EquipeId));
    public static bool VeResultado(EscopoPessoa e, ResultadoProf r) =>
        e.Tudo || e.ProfIds.Contains(r.ProfId) || (!e.SoProprio && r.EquipeId is not null && e.EquipeIds.Contains(r.EquipeId));

    /// <summary>Situação do fechamento de uma equipe na competência (fluxo supervisor → regional → gerente geral).</summary>
    public static StatusEquipe Status(Calculado c, string comp, string eqId)
    {
        var eventos = c.Estado.Aprovacoes.TryGetValue($"{comp}|{eqId}", out var l) ? l : [];
        var r = c.Periodo[comp];
        var total = Calendario.R2(r.Resultados.Where(x => x.EquipeId == eqId).Sum(x => x.Total));
        var bloqueados = r.Lancamentos.Count(x => x.EquipeId == eqId && x.Classificacao == "bloqueado"
            && !x.Motivos.Any(m => m.Contains("Já pago", StringComparison.OrdinalIgnoreCase) || m.Contains("já gerou", StringComparison.OrdinalIgnoreCase) || m.Contains("duplicad", StringComparison.OrdinalIgnoreCase)));
        var ult = eventos.Count > 0 ? eventos[^1] : null;
        var status = ult?.Etapa switch
        {
            "supervisor" => "aguardando_regional", "regional" => "aguardando_geral", "geral" => "aprovado", "devolucao" => "devolvido", _ => "aguardando_supervisor",
        };
        var validas = eventos.Where(e => e.Etapa is not ("devolucao" or "reabertura")).ToList();
        double? valorAprovado = validas.Count > 0 ? validas[^1].Valor : null;
        var alterado = valorAprovado is not null && Math.Abs(valorAprovado.Value - total) > 0.009 && status != "devolvido" && ult?.Etapa != "reabertura";
        if (alterado && status != "aprovado") status = "aguardando_supervisor";
        if (status is "aguardando_supervisor" or "devolvido" && bloqueados > 0 && comp == c.CompAtual) status = "bloqueado";
        return new(status, eventos, alterado, total, bloqueados, valorAprovado);
    }

    public static bool PodeAprovar(Calculado c, Profissional? quem, string comp, Equipe eq)
    {
        if (quem is null) return false;
        var s = Status(c, comp, eq.Id).Status;
        return quem.Cargo switch
        {
            "supervisor" => eq.SupervisorId == quem.Id && s is "aguardando_supervisor" or "devolvido",
            "regional" => eq.RegionalId == quem.RegionalId && s == "aguardando_regional",
            "gg" => eq.Modulo == quem.Modulo && s == "aguardando_geral",
            _ => false,
        };
    }
}
