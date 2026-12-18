// Motor de cálculo do Comercial e do Pós-Vendas: recebe os registros das fontes, a versão
// de regras e o livro de pagamentos anteriores; devolve lançamentos com memória e resultados.
using System.Text.RegularExpressions;
using static Zaka.Api.Features.Calculo.Calendario;

namespace Zaka.Api.Features.Calculo;

public static partial class Motor
{
    private static readonly string[] TiposNovoNegocio = ["consumo_extra", "reativacao", "indicacao", "fid_contasim", "fid_pitstop", "fid_granel", "comodato"];

    [GeneratedRegex(@"\b(galpao|galpão|modulo|módulo|aviario|aviário|setor|nucleo|núcleo|barracao|barracão|pavilhao|pavilhão|granja|lote|quadra|bloco|torre|unidade|ponto|sala|sede|anexo|box|deposito|depósito|central)\s*\w{0,3}\b", RegexOptions.IgnoreCase | RegexOptions.ECMAScript)]
    private static partial Regex Designacoes();
    [GeneratedRegex("[^a-z0-9 ]")] private static partial Regex NaoAlfanumerico();
    [GeneratedRegex(@"\s+")] private static partial Regex Espacos();
    [GeneratedRegex(@"\D")] private static partial Regex NaoDigito();
    [GeneratedRegex("fornecedor", RegexOptions.IgnoreCase)] private static partial Regex Fornecedor();

    public static string NormalizarEndereco(string endereco, string cep)
    {
        var rua = RegrasBase.SemAcento(endereco).ToLowerInvariant();
        rua = Espacos().Replace(NaoAlfanumerico().Replace(Designacoes().Replace(rua, ""), " "), " ").Trim();
        var digitos = NaoDigito().Replace(cep, "");
        return $"{rua}|{(digitos.Length > 5 ? digitos[..5] : digitos)}";
    }

    public static string ChaveCaptacao(string codCliente, string endKey, string recipiente) => $"CAP|{codCliente}|{endKey}|{recipiente}";

    private static Dictionary<TK, TV> UltimoVence<TK, TV>(IEnumerable<TV> itens, Func<TV, TK> chave) where TK : notnull
    {
        var d = new Dictionary<TK, TV>();
        foreach (var i in itens) d[chave(i)] = i;
        return d;
    }

    private static bool Antes(string? a, string? b) => string.CompareOrdinal(a, b) < 0;
    private static bool AteInclusive(string? a, string? b) => string.CompareOrdinal(a, b) <= 0;

    public static ResultadoCompetencia CalcularCompetencia(Dataset ds0, RegraVersao versao, string comp, IReadOnlyDictionary<string, string> pagos, bool planilha = false)
    {
        var ds = ResolverEquipes(ds0, comp);
        var p = versao.Params;
        var lanc = new List<Lancamento>();
        var pagosNovos = new Dictionary<string, string>();

        var profBySF = UltimoVence(ds.Profissionais.Where(x => !string.IsNullOrEmpty(x.CodSF)), x => x.CodSF!);
        var contaById = UltimoVence(ds.Contas, c => c.Id);
        var repByCod = UltimoVence(ds.Representantes, r => r.Cod);
        var osPorCliente = new Dictionary<string, List<TotvsOS>>();
        foreach (var o in ds.Os.Where(o => o.Sync))
        {
            if (!osPorCliente.TryGetValue(o.CodCliente, out var l)) osPorCliente[o.CodCliente] = l = [];
            l.Add(o);
        }
        List<TotvsOS> OsDo(string cod) => osPorCliente.TryGetValue(cod, out var l) ? l : [];
        var osByNr = UltimoVence(ds.Os.Where(o => o.Sync), o => o.Nr);
        var dsrInfo = planilha ? new Dsr(0.3043, "Planilha: DSR digitado (30,43%)", comp) : DsrDaCompetencia(comp, p.Dsr.Manual, p.Dsr.Modo);

        string? JaPago(string chave, params string[] parcelas)
        {
            if (planilha) return null;
            foreach (var pa in parcelas) if (pagos.TryGetValue($"{chave}#{pa}", out var c) && !string.IsNullOrEmpty(c)) return NomeComp(c);
            return null;
        }
        Equipe? EquipeComDaBase(string baseId) => ds.Equipes.FirstOrDefault(e => e.Modulo == "COM" && e.BaseId == baseId);
        int OrdemNaEquipe(Profissional prof) => ds.Profissionais
            .Where(x => x.EquipeId == prof.EquipeId && x.Cargo == "consultor" && x.Desligado != true)
            .OrderBy(x => x.Id, Comparer<string>.Create(Fmt.Comparar)).ToList().FindIndex(x => x.Id == prof.Id);
        var fimMes = FimDoMes(comp);

        Lancamento Add(Lancamento l)
        {
            l.Comp = comp; l.RegraVersao = versao.Id;
            if (string.IsNullOrEmpty(l.Data)) l.Data = fimMes;
            l.OrigemIds ??= l.Memoria.Origem.Select(o => o.Id).ToList();
            l.Id = $"{comp}|{l.Tipo}|{l.Chave}|{l.ProfId}|{lanc.Count}";
            lanc.Add(l);
            return l;
        }
        static Memoria Mem(string formula, List<string> passos, params Origem[] origem) => new() { Formula = formula, Passos = passos, Origem = [.. origem] };

        // ---------------- Captações (Comercial) ----------------
        var chavesNoMes = new HashSet<string>();
        var captsOrdenadas = ds.Captacoes.Where(c => c.Sync)
            .OrderBy(c => c.CriadoEm, Comparer<string>.Create(Fmt.Comparar)).ThenBy(c => c.Id, Comparer<string>.Create(Fmt.Comparar)).ToList();
        // Especificação §4.4: mesmo cliente + mesmo endereço + mesmo modelo no mesmo mês = uma captação (soma quantidade e consumo),
        // só quando a OS do mês confirma a quantidade somada; senão é registro duplicado (bloqueado mais abaixo).
        var somadas = new Dictionary<string, (double qtd, double consumo, List<string> ids)>();
        var absorvidas = new HashSet<string>();
        if (!planilha)
        {
            var grupos = new Dictionary<string, List<SFCaptacao>>();
            var ordemGrupos = new List<string>();
            foreach (var c in captsOrdenadas)
            {
                if (!contaById.TryGetValue(c.ContaId, out var conta) || string.IsNullOrEmpty(conta.CodTotvs) || CompDe(c.CriadoEm) != comp) continue;
                var k = $"{ChaveCaptacao(conta.CodTotvs, NormalizarEndereco(conta.Endereco, conta.Cep), c.Recipiente)}|{(c.NovaCaptacao ? "true" : "false")}";
                if (!grupos.TryGetValue(k, out var g)) { grupos[k] = g = []; ordemGrupos.Add(k); }
                g.Add(c);
            }
            foreach (var g in ordemGrupos.Select(k => grupos[k]))
            {
                if (g.Count < 2) continue;
                var conta = contaById[g[0].ContaId];
                var qtdOS = OsDo(conta.CodTotvs!).Where(o => o.Recipiente == g[0].Recipiente && CompDe(o.DtConclusao) == comp && o.Item.StartsWith("Tanque", StringComparison.Ordinal)).Sum(o => o.Qt);
                var somaQ = g.Sum(c => c.Qtd);
                if (qtdOS >= somaQ)
                {
                    somadas[g[0].Id] = (somaQ, g.Sum(c => c.Consumo), g.Select(c => c.Id).ToList());
                    foreach (var c in g.Skip(1)) absorvidas.Add(c.Id);
                }
            }
        }

        foreach (var c0 in captsOrdenadas)
        {
            if (absorvidas.Contains(c0.Id)) continue;
            var temSoma = somadas.TryGetValue(c0.Id, out var sm);
            var c = c0;
            if (temSoma) { c = c0.Copia(); c.Qtd = sm.qtd; c.Consumo = sm.consumo; }
            contaById.TryGetValue(c.ContaId, out var conta);
            profBySF.TryGetValue(c.VendedorSF, out var prof);
            var equipeId = prof?.EquipeId ?? (conta is not null ? EquipeComDaBase(conta.BaseId)?.Id : null) ?? "sem-equipe";
            var profId = prof?.Id ?? $"sem-id:{c.VendedorSF}";
            if (conta is null || string.IsNullOrEmpty(conta.CodTotvs))
            {
                if (CompDe(c.CriadoEm) == comp) Add(new Lancamento
                {
                    ProfId = profId, EquipeId = equipeId, Modulo = "COM", Tipo = "captacao", Categoria = "Captações",
                    Chave = $"CAP|sem-cliente|{c.Id}", Parcela = "1/1", Valor = 0, Data = c.CriadoEm, OrigemIds = [c.Id], Classificacao = "bloqueado",
                    Motivos = ["Cliente sem código TOTVS: não é possível cruzar com a OS"], Situacao = "Cliente sem identificação", ClienteNome = conta?.Nome,
                    Memoria = Mem("Sem cálculo", ["Cliente sem identificação no TOTVS"], new Origem("Salesforce", "Captação", c.Id, conta?.Nome ?? c.ContaId)),
                });
                continue;
            }
            var osTanques = OsDo(conta.CodTotvs).Where(o => o.Item.StartsWith("Tanque", StringComparison.Ordinal) && o.Recipiente == c.Recipiente && !string.IsNullOrEmpty(o.DtConclusao))
                .OrderBy(o => o.DtConclusao, Comparer<string?>.Create(Fmt.Comparar)).ToList();
            var osDoMes = osTanques.FirstOrDefault(o => CompDe(o.DtConclusao) == comp);
            var chave = ChaveCaptacao(conta.CodTotvs, NormalizarEndereco(conta.Endereco, conta.Cep), c.Recipiente);
            var primeiraOS = osTanques.FirstOrDefault();

            string? situacao = null;
            var parcela = "1/1";
            TotvsOS? osRef = null;
            bool AssinadoAte(string cmp) => c.Assinado && (string.IsNullOrEmpty(c.DataAssinatura) || AteInclusive(CompDe(c.DataAssinatura), cmp));

            if (osDoMes is not null && (ReferenceEquals(primeiraOS, osDoMes) || !c.NovaCaptacao || CompDe(c.CriadoEm) == comp))
            {
                osRef = osDoMes;
                if (!c.NovaCaptacao) situacao = "Captação em outra linha";
                else if (AssinadoAte(comp)) situacao = "Captação Completa";
                else { situacao = "Captação c/ Pendência"; parcela = "1/2"; }
            }
            else if (c.NovaCaptacao && c.Assinado && CompDe(c.DataAssinatura) == comp
                && pagos.TryGetValue($"{chave}#1/2", out var pago12) && !string.IsNullOrEmpty(pago12) && Antes(pago12, comp))
            {
                situacao = "Receber Diferença Ass."; parcela = "2/2"; osRef = primeiraOS;
            }

            // Especificação §4.2: precisa de OS de central (1, 2, 3, 29, 45) ou de nova instalação/virada (46) concluída até o fim do mês.
            if (!planilha && situacao is not null && situacao != "Receber Diferença Ass.")
            {
                var temCentral = OsDo(conta.CodTotvs).Any(o => !string.IsNullOrEmpty(o.DtConclusao) && AteInclusive(o.DtConclusao, fimMes)
                    && (RegrasBase.MotivosCentral.Contains(o.Motivo) || o.Motivo == RegrasBase.MotivoNovaInstalacao));
                if (!temCentral)
                {
                    Add(new Lancamento
                    {
                        ProfId = profId, EquipeId = equipeId, Modulo = "COM", Tipo = "captacao", Categoria = "Captações",
                        Chave = $"{chave}|semcentral", Parcela = "-", Valor = 0, Data = osRef?.DtConclusao ?? c.CriadoEm,
                        OrigemIds = osRef is not null ? [c.Id, osRef.Nr] : [c.Id], Classificacao = "atencao", Situacao = "Aguardando OS",
                        Motivos = ["Tanque entregue, mas falta a OS de central (motivos 1, 2, 3, 29 ou 45) ou de nova instalação/virada (46) concluída até o fim do mês"], ClienteNome = conta.Nome,
                        Memoria = Mem("Sem cálculo até a OS de central ou de nova instalação ser concluída", ["Regra da central e da nova instalação (especificação §4.2)"], new Origem("Salesforce", "Captação", c.Id, conta.Nome)),
                    });
                    continue;
                }
            }

            if (situacao is null)
            {
                if (CompDe(c.CriadoEm) == comp && osTanques.Count == 0) Add(new Lancamento
                {
                    ProfId = profId, EquipeId = equipeId, Modulo = "COM", Tipo = "captacao", Categoria = "Captações",
                    Chave = $"{chave}|aguardando", Parcela = "-", Valor = 0, Data = c.CriadoEm, OrigemIds = [c.Id], Classificacao = "atencao", Situacao = "Aguardando OS",
                    Motivos = ["Captação registrada sem OS de instalação concluída no TOTVS (só é paga após a conclusão)"], ClienteNome = conta.Nome,
                    Memoria = Mem("Sem cálculo até a OS ser concluída", ["Elegibilidade exige OS de tanque com data de conclusão do serviço no mês"], new Origem("Salesforce", "Captação", c.Id, conta.Nome)),
                });
                continue;
            }

            var seg = planilha ? new RegrasBase.Segmento(conta.Segmento, false) : RegrasBase.SegmentoPeloNome(conta.Nome, conta.Segmento);
            var calc = Calculos.CalcCaptacao(c.Recipiente, c.Qtd, c.Consumo, c.ContratoMeses, seg.Valor, situacao, p, planilha);
            var motivos = new List<string>();
            var classificacao = "liberado";
            var valor = calc.Valor;
            var kgRanking = calc.KgRanking;
            void Bloquear(string m) { motivos.Add(m); classificacao = "bloqueado"; }
            void Atencao(string m) { motivos.Add(m); if (classificacao != "bloqueado") classificacao = "atencao"; }

            if (prof is null) Bloquear($"Matrícula não localizada para o vendedor {c.VendedorSF} do Salesforce");
            if (string.IsNullOrEmpty(c.Nf) || string.IsNullOrEmpty(c.DataNf)) Bloquear("Campo obrigatório faltando: nota fiscal");
            var pago = parcela == "2/2" ? JaPago(chave, "2/2", "1/1") : JaPago(chave, "1/1", "1/2");
            if (pago is not null) Bloquear($"Já pago em {pago}: pagamento em duplicidade bloqueado pelo livro de comissões");
            if (!planilha && chavesNoMes.Contains($"{chave}#{parcela}")) Bloquear("Registro duplicado na mesma carga do Salesforce");
            chavesNoMes.Add($"{chave}#{parcela}");
            if (calc.ForaTabela) Atencao($"Recipiente {c.Recipiente} fora da tabela de recipientes");
            if (osRef is not null && osRef.Qt != c.Qtd) Atencao($"Divergência Salesforce × TOTVS: {Calculos.Js(c.Qtd)} equipamento(s) no Salesforce, {Calculos.Js(osRef.Qt)} na OS {osRef.Nr}");
            if (prof is not null && osRef is not null && !string.IsNullOrEmpty(prof.CodTotvs) && osRef.CodRepres != prof.CodTotvs) Atencao($"Vendedor do Salesforce diferente do representante da OS ({osRef.CodRepres})");
            if (!string.IsNullOrEmpty(prof?.CodTotvs) && repByCod.TryGetValue(prof.CodTotvs, out var rep0) && !rep0.Ativo && prof.Desligado != true) Atencao("Representante inativo no TOTVS (ESCD0114) com venda no mês");
            if (temSoma) motivos.Add($"Captação única por endereço: {sm.ids.Count} registros do mesmo modelo somados em uma linha ({Calculos.Js(sm.qtd)} equipamentos)");
            if (calc.GiroBaixo) motivos.Add("Giro baixo: capacidade considerada pela metade no ranking");
            if (seg.Ajustado) Atencao($"Segmento ajustado para Condomínio pelo nome do cliente (\"{seg.Palavra}\"); se for exceção, cadastre na lista de exceções");
            if (!planilha && !string.IsNullOrEmpty(prof?.CodTotvs))
            {
                repByCod.TryGetValue(prof.CodTotvs, out var rep);
                var supEscd = !string.IsNullOrEmpty(rep?.SupervisorCod) ? ds.Profissionais.FirstOrDefault(x => x.CodTotvs == rep.SupervisorCod) : null;
                if (supEscd is not null && !string.IsNullOrEmpty(supEscd.BaseId) && !string.IsNullOrEmpty(prof.BaseId) && supEscd.BaseId != prof.BaseId)
                    Atencao($"Conflito ESCD0114 × quadro: no TOTVS o supervisor é {supEscd.Nome} (outra base); vale o quadro");
            }
            if (planilha && situacao == "Receber Diferença Ass." && prof is not null && OrdemNaEquipe(prof) > 0)
            {
                valor = 0; motivos.Add("Planilha: abas CONSULTOR 2–4 usam a coluna P e zeram a 2ª parcela");
            }
            if (classificacao == "bloqueado") { valor = 0; kgRanking = 0; }

            var origem = new List<Origem> { new("Salesforce", "Captação", c.Id, $"{conta.Nome} · {Calculos.Js(c.Qtd)}× {c.Recipiente} · {Calculos.Js(c.ContratoMeses)} meses · NF {c.Nf ?? "—"}") };
            if (osRef is not null) origem.Add(new("TOTVS", "OS ESOS0301", osRef.Nr, $"{osRef.Item} · motivo {osRef.Motivo} · concluída em {Fmt.DataBr(osRef.DtConclusao)}"));
            var granel = c.Recipiente.StartsWith('B') && c.NovaCaptacao && situacao is "Captação Completa" or "Captação c/ Pendência";
            Add(new Lancamento
            {
                ProfId = profId, EquipeId = equipeId, Modulo = "COM", Tipo = "captacao", Categoria = "Captações",
                Data = (situacao == "Receber Diferença Ass." ? c.DataAssinatura : osRef?.DtConclusao) ?? "",
                OrigemIds = osRef is not null ? [c.Id, osRef.Nr] : [c.Id],
                Chave = chave, Parcela = parcela, Valor = valor, KgRanking = kgRanking, Granel = granel && classificacao != "bloqueado", Situacao = situacao,
                Classificacao = classificacao, Motivos = motivos, ClienteNome = conta.Nome,
                Memoria = new Memoria
                {
                    Formula = situacao is "Captação c/ Pendência" or "Receber Diferença Ass." ? "meses ÷ 12 × 0,35 × kg ÷ 2 + adicional" : "meses ÷ 12 × 0,35 × kg + adicional",
                    Passos = calc.Passos, Origem = origem,
                },
            });
            if (classificacao != "bloqueado") pagosNovos[$"{chave}#{parcela}"] = comp;
        }

        // ---------------- Transferidos ao Pós-Vendas ----------------
        static string NomeN(string n) => Espacos().Replace(RegrasBase.SemAcento(n).ToLowerInvariant(), " ").Trim();
        foreach (var oc in ds.Ocorrencias)
        {
            if (!oc.Sync || oc.Tipo != "transferencia" || CompDe(oc.Conclusao) != comp) continue;
            profBySF.TryGetValue(oc.OwnerSF, out var prof);
            contaById.TryGetValue(oc.ContaId, out var conta);
            var chave = $"TRF|{oc.Numero}";
            // Especificação §4.9: equipamento por casamento exato de nome: Matriz do mês → anteriores → "Cliente original".
            string? equip = oc.Recipiente; var qtdEq = oc.Qtd ?? 1; var ondeAchou = "";
            if (string.IsNullOrEmpty(equip) && !planilha && conta is not null)
            {
                SFCaptacao? Buscar(string nome)
                {
                    var mesmoNome = ds.Contas.Where(x => NomeN(x.Nome) == NomeN(nome)).ToList();
                    var porCidade = mesmoNome.Where(x => x.Cidade == conta.Cidade).ToList();
                    var alvo = (porCidade.Count > 0 ? porCidade : mesmoNome).Select(x => x.Id).ToHashSet();
                    return ds.Captacoes.Where(x => x.Sync && alvo.Contains(x.ContaId))
                        .OrderByDescending(x => CompDe(x.CriadoEm) == comp ? 1 : 0)
                        .ThenByDescending(x => x.CriadoEm, Comparer<string>.Create(Fmt.Comparar)).FirstOrDefault();
                }
                var achado = Buscar(conta.Nome) ?? (!string.IsNullOrEmpty(oc.ClienteOriginal) ? Buscar(oc.ClienteOriginal) : null);
                if (achado is not null)
                {
                    equip = achado.Recipiente; qtdEq = achado.Qtd;
                    ondeAchou = $"Equipamento localizado na Matriz de {achado.CriadoEm[..4]}{(achado.ContaId != conta.Id ? " (pelo cliente original)" : "")}: {Calculos.Js(achado.Qtd)}× {achado.Recipiente}";
                }
            }
            var t = Calculos.CalcTransferido(equip, qtdEq, p, planilha);
            var motivos = new List<string>();
            var passos = t.Passos.ToList();
            if (ondeAchou != "") { motivos.Add(ondeAchou); passos.Insert(0, ondeAchou); }
            var classificacao = "liberado";
            var valor = t.Valor;
            if (t.SemEquip) { classificacao = "atencao"; motivos.Add("Transferência sem equipamento identificado"); }
            var pago = JaPago(chave, "1/1");
            if (pago is not null) { classificacao = "bloqueado"; motivos.Add($"Transferido já pago em {pago}"); valor = 0; }
            if (prof is null) { classificacao = "bloqueado"; motivos.Add($"Proprietário {oc.OwnerSF} sem matrícula"); valor = 0; }
            Add(new Lancamento
            {
                ProfId = prof?.Id ?? $"sem-id:{oc.OwnerSF}", EquipeId = prof?.EquipeId ?? "sem-equipe", Modulo = "COM", Tipo = "transferido",
                Categoria = "Transferidos", Chave = chave, Parcela = "1/1", Valor = valor, Classificacao = classificacao, Motivos = motivos, ClienteNome = conta?.Nome,
                Data = oc.Conclusao!, OrigemIds = [oc.Id, oc.Numero],
                Memoria = Mem("R$ 0,25 × capacidade × quantidade", passos, new Origem("Salesforce", "Ocorrência (transferência ao Pós-Vendas)", oc.Numero, $"{conta?.Nome ?? ""} · concluída em {Fmt.DataBr(oc.Conclusao)}")),
            });
            if (classificacao != "bloqueado") pagosNovos[$"{chave}#1/1"] = comp;
        }

        // ---------------- Peças e serviços ----------------
        foreach (var op in ds.Oportunidades)
        {
            if (!op.Sync || CompDe(op.Fechamento) != comp) continue;
            profBySF.TryGetValue(op.OwnerSF, out var prof);
            contaById.TryGetValue(op.ContaId, out var conta);
            var chave = $"PEC|{op.Proposta}|{op.OsRef ?? "-"}";
            var calc = Calculos.CalcPecas(op.Valor, op.Desconto, op.Parcelas, p, planilha);
            var motivos = new List<string>();
            var classificacao = "liberado";
            var valor = calc.Valor;
            TotvsOS? os = null;
            if (!string.IsNullOrEmpty(op.OsRef)) osByNr.TryGetValue(op.OsRef, out os);
            if (os is null || string.IsNullOrEmpty(os.DtConclusao)) { classificacao = "bloqueado"; motivos.Add($"OS {op.OsRef ?? "(não informada)"} sem conclusão no TOTVS"); valor = 0; }
            var pago = JaPago(chave, "1/1");
            if (pago is not null) { classificacao = "bloqueado"; motivos.Add($"Peça já paga em {pago}"); valor = 0; }
            if (prof is null) { classificacao = "bloqueado"; motivos.Add($"Responsável {op.OwnerSF} sem matrícula"); valor = 0; }
            var origem = new List<Origem> { new("Salesforce", "Oportunidade ganha", op.Proposta, $"{op.Descricao} · {Fmt.Brl(op.Valor)} · desconto {Fmt.Pct(op.Desconto)} · {Calculos.Js(op.Parcelas)}x") };
            if (os is not null) origem.Add(new("TOTVS", "OS ESOS0301", os.Nr, $"{os.Item} · {(!string.IsNullOrEmpty(os.DtConclusao) ? "concluída em " + Fmt.DataBr(os.DtConclusao) : "aberta")}"));
            var ids = new List<string> { op.Id, op.Proposta };
            if (!string.IsNullOrEmpty(op.OsRef)) ids.Add(op.OsRef);
            Add(new Lancamento
            {
                ProfId = prof?.Id ?? $"sem-id:{op.OwnerSF}", EquipeId = prof?.EquipeId ?? "sem-equipe", Modulo = prof?.Modulo ?? "COM", Tipo = "pecas",
                Categoria = "Peças e serviços", Chave = chave, Parcela = "1/1", Valor = valor, Classificacao = classificacao, Motivos = motivos, ClienteNome = conta?.Nome,
                Data = op.Fechamento, OrigemIds = ids,
                Memoria = new Memoria { Formula = "20% sem desconto e até 5x; 10% com desconto de até 20% ou a partir de 6x; acima de 20% de desconto, sem comissão", Passos = calc.Passos, Origem = origem },
            });
            if (classificacao != "bloqueado") pagosNovos[$"{chave}#1/1"] = comp;
        }

        // ---------------- Acordos comerciais ESOS0306 ----------------
        // Especificação §4.7: "Atendida" com conclusão no mês; premissa de 1 parcela e 0% de desconto salvo informação;
        // não duplicar OS já lançada pelo Salesforce; sem equipe = não considerado.
        var osJaLancadas = ds.Oportunidades.Where(o => o.Sync && !string.IsNullOrEmpty(o.OsRef)).Select(o => o.OsRef!).ToHashSet();
        var profByTotvs = UltimoVence(ds.Profissionais.Where(x => !string.IsNullOrEmpty(x.CodTotvs)), x => x.CodTotvs!);
        var contaByTotvs = UltimoVence(ds.Contas.Where(c => !string.IsNullOrEmpty(c.CodTotvs)), c => c.CodTotvs!);
        foreach (var ac in ds.Acordos ?? [])
        {
            if (!ac.Sync || ac.Situacao != "Atendida" || CompDe(ac.DtConclusao) != comp) continue;
            profByTotvs.TryGetValue(ac.CodRepres, out var prof);
            contaByTotvs.TryGetValue(ac.CodCliente, out var conta);
            var chave = $"ACO|{ac.Nr}";
            var calc = Calculos.CalcPecas(ac.Valor, ac.Desconto ?? 0, ac.Parcelas ?? 1, p, planilha);
            var motivos = new List<string>();
            var classificacao = "liberado";
            var valor = calc.Valor;
            if (ac.Parcelas is null || ac.Desconto is null) motivos.Add("Acordo sem parcelas/desconto no TOTVS: considerado 1 parcela e 0% de desconto (premissa da especificação)");
            if (!string.IsNullOrEmpty(ac.OsRef) && osJaLancadas.Contains(ac.OsRef)) { classificacao = "bloqueado"; motivos.Add($"OS {ac.OsRef} já lançada pela oportunidade do Salesforce"); valor = 0; }
            var pago = JaPago(chave, "1/1");
            if (pago is not null) { classificacao = "bloqueado"; motivos.Add($"Acordo já pago em {pago}"); valor = 0; }
            var semEquipe = prof is null || string.IsNullOrEmpty(prof.EquipeId) || prof.Desligado == true || prof.Cargo != "consultor";
            if (semEquipe) { classificacao = "atencao"; motivos.Add($"Representante {ac.CodRepres} sem consultor ativo em equipe: não considerado"); valor = 0; }
            var ids = new List<string> { ac.Nr };
            if (!string.IsNullOrEmpty(ac.OsRef)) ids.Add(ac.OsRef);
            Add(new Lancamento
            {
                ProfId = prof?.Id ?? $"sem-id:{ac.CodRepres}", EquipeId = prof?.EquipeId ?? "sem-equipe", Modulo = prof?.Modulo ?? "COM", Tipo = "pecas",
                Categoria = "Peças e serviços", Chave = chave, Parcela = "1/1", Valor = valor, Classificacao = classificacao, Motivos = motivos, ClienteNome = conta?.Nome,
                Data = ac.DtConclusao!, OrigemIds = ids, Situacao = "Acordo ESOS0306",
                Memoria = Mem("Valor do serviço × 20% (1 parcela, sem desconto) ou 10%", calc.Passos, new Origem("TOTVS", "Acordo ESOS0306", ac.Nr, $"{Fmt.Brl(ac.Valor)} · concluído em {Fmt.DataBr(ac.DtConclusao)}")),
            });
            if (classificacao == "liberado" || (classificacao == "atencao" && !semEquipe)) pagosNovos[$"{chave}#1/1"] = comp;
        }

        // ---------------- Novos negócios (Pós-Vendas) ----------------
        foreach (var oc in ds.Ocorrencias)
        {
            if (!oc.Sync || !TiposNovoNegocio.Contains(oc.Tipo) || CompDe(oc.Conclusao) != comp) continue;
            profBySF.TryGetValue(oc.OwnerSF, out var prof);
            contaById.TryGetValue(oc.ContaId, out var conta);
            var chave = $"NN|{oc.Tipo}|{oc.ContaId}";
            var baseKg = oc.Tipo == "consumo_extra" && oc.TancagemAnterior is not null ? Math.Max(0, (oc.BaseKg ?? 0) - oc.TancagemAnterior.Value) : oc.BaseKg ?? 0;
            var nn = Calculos.CalcNovoNegocio(oc.Tipo, baseKg, oc.PrecoKg ?? 0, oc.Valor ?? 0, p, conta?.Segmento == "Condomínio", oc.ConsumoKgMes);
            var passos = nn.Passos.ToList();
            if (oc.Tipo == "consumo_extra" && oc.TancagemAnterior is not null)
                passos.Insert(0, $"Tancagem nova {Calculos.Js(oc.BaseKg ?? double.NaN)} kg − anterior {Calculos.Js(oc.TancagemAnterior.Value)} kg = {Calculos.Js(baseKg)} kg");
            var motivos = new List<string>();
            var classificacao = "liberado";
            var valor = nn.Valor;
            var pago = JaPago(chave, "1/1");
            if (pago is not null) { classificacao = "bloqueado"; motivos.Add($"{nn.Nome}: este cliente já gerou comissão em {pago}"); valor = 0; }
            if (prof is null) { classificacao = "bloqueado"; motivos.Add($"Responsável {oc.OwnerSF} sem matrícula"); valor = 0; }
            if (oc.Tipo == "comodato" && Fornecedor().IsMatch(oc.MotivoRetirada ?? "")) { classificacao = "bloqueado"; motivos.Add("Retirada por troca de fornecedor não gera comissão (aditivo 2.4.3)"); valor = 0; }
            if (oc.Tipo.StartsWith("fid_", StringComparison.Ordinal) && (oc.ContratoAssinado == false || oc.InstalacaoConcluida == false)) { classificacao = "bloqueado"; motivos.Add("Fidelização exige contrato assinado e instalação concluída (aditivo 2.5.2)"); valor = 0; }
            if (oc.Tipo == "reativacao" && oc.DiasSemConsumo is not null && oc.DiasSemConsumo < 120 && classificacao == "liberado")
            { classificacao = "atencao"; motivos.Add($"Cliente sem consumo há {Calculos.Js(oc.DiasSemConsumo.Value)} dias (inativo = 4 meses): validar com a gestão corporativa"); }
            Add(new Lancamento
            {
                ProfId = prof?.Id ?? $"sem-id:{oc.OwnerSF}", EquipeId = prof?.EquipeId ?? "sem-equipe", Modulo = "PV", Tipo = oc.Tipo.StartsWith("fid_", StringComparison.Ordinal) ? "fidelizacao" : oc.Tipo,
                Categoria = nn.Nome, Chave = chave, Parcela = "1/1", Valor = valor, Classificacao = classificacao, Motivos = motivos, ClienteNome = conta?.Nome,
                Data = oc.Conclusao!, OrigemIds = [oc.Id, oc.Numero],
                Memoria = Mem(nn.Nome, passos, new Origem("Salesforce", "Ocorrência de aprovação", oc.Numero, $"{conta?.Nome ?? ""} · aprovada em {Fmt.DataBr(oc.Conclusao)}")),
            });
            if (classificacao != "bloqueado") pagosNovos[$"{chave}#1/1"] = comp;
        }

        // ---------------- Consolidação por profissional ----------------
        var resultados = new List<ResultadoProf>();
        static double Soma(IEnumerable<Lancamento> ls, Func<Lancamento, bool>? f = null) => R2(ls.Where(l => l.Classificacao != "bloqueado" && (f is null || f(l))).Sum(l => l.Valor));
        Dsr DsrDe(Profissional prof)
        {
            var loc = prof.Localidade ?? ds.Bases.FirstOrDefault(b => b.Id == prof.BaseId)?.Nome;
            if (!planilha && loc is not null && ds.DsrLocalidade is not null && ds.DsrLocalidade.TryGetValue(loc, out var porComp) && porComp.TryGetValue(comp, out var pl))
                return new Dsr(pl, $"DSR da localidade {loc} (Quadro RH)", $"{loc}|{comp}");
            return dsrInfo;
        }
        double DsrLanc(Profissional prof, double totalSem, string? equipeId, string modulo)
        {
            var d = DsrDe(prof);
            var v = R2(totalSem * d.Pct);
            Add(new Lancamento
            {
                ProfId = prof.Id, EquipeId = equipeId, Modulo = modulo, Tipo = "dsr", Categoria = "DSR", Chave = $"DSR|{prof.Id}|{comp}", Parcela = "1/1", Valor = v,
                Classificacao = "liberado", Motivos = [],
                Memoria = Mem("total sem DSR × % DSR", [d.Memoria + $" = {Fmt.Pct(d.Pct, 2)}", $"{Fmt.Brl(totalSem)} × {Fmt.Pct(d.Pct, 2)} = {Fmt.Brl(v)}"], new Origem("Plataforma", "Calendário de DSR", d.Referencia, d.Memoria)),
            });
            return v;
        }

        // Consultores comerciais
        var resumoEquipeCom = new Dictionary<string, (double abcd, double e, double kg)>();
        foreach (var prof in ds.Profissionais.Where(x => x.Cargo == "consultor" && x.Modulo == "COM"))
        {
            var ls = lanc.Where(l => l.ProfId == prof.Id && l.Modulo == "COM").ToList();
            var a = Soma(ls, l => l.Tipo == "captacao");
            var b = Soma(ls, l => l.Tipo == "transferido");
            var e = Soma(ls, l => l.Tipo == "pecas");
            var kg = ls.Where(l => l.Tipo == "captacao" && l.Classificacao != "bloqueado").Sum(l => l.KgRanking ?? 0);
            var nGranel = ls.Count(l => l.Tipo == "captacao" && l.Granel == true);
            var nCapt = ls.Count(l => l.Tipo == "captacao" && l.Classificacao != "bloqueado" && l.Situacao is "Captação Completa" or "Captação c/ Pendência");
            var metaKg = p.Com.MetaKg;
            var pm = Calculos.CalcPremioMeta(kg, metaKg, p);
            var pg = Calculos.CalcPremioGranel(nGranel, p);
            var eqId = prof.EquipeId;
            var eqK = eqId ?? "\0";
            if (pm.Valor > 0) Add(new Lancamento { ProfId = prof.Id, EquipeId = eqId, Modulo = "COM", Tipo = "premio_meta", Categoria = "Prêmio meta", Chave = $"PM|{prof.Id}|{comp}", Parcela = "1/1", Valor = pm.Valor, Classificacao = "liberado", Motivos = [], Memoria = Mem("kg ÷ meta × R$ 500, se kg ≥ meta", pm.Passos, new Origem("Plataforma", "Soma das captações do mês", comp, $"{Fmt.Num(kg)} kg no ranking")) });
            if (pg.Valor > 0) Add(new Lancamento { ProfId = prof.Id, EquipeId = eqId, Modulo = "COM", Tipo = "premio_granel", Categoria = "Prêmio granel", Chave = $"PG|{prof.Id}|{comp}", Parcela = "1/1", Valor = pg.Valor, Classificacao = "liberado", Motivos = [], Memoria = Mem("nº captações granel × R$ 100, a partir de 5", pg.Passos, new Origem("Plataforma", "Captações granel do mês", comp, $"{nGranel} captações")) });
            var cc = pm.Valor; var dd = pg.Valor;
            var totalSem = R2(a + b + cc + dd + e);
            var dsr = totalSem > 0 ? DsrLanc(prof, totalSem, eqId, "COM") : 0;
            var eqAc = resumoEquipeCom.TryGetValue(eqK, out var x0) ? x0 : (0, 0, 0);
            resumoEquipeCom[eqK] = (eqAc.abcd + a + b + cc + dd, eqAc.e + e, eqAc.kg + kg);
            resultados.Add(new ResultadoProf
            {
                ProfId = prof.Id, EquipeId = eqId, Modulo = "COM", Comp = comp,
                Categorias = new() { ["Captações"] = a, ["Transferidos"] = b, ["Prêmio meta"] = cc, ["Prêmio granel"] = dd, ["Peças e serviços"] = e },
                TotalSemDSR = totalSem, DsrPct = DsrDe(prof).Pct, Dsr = dsr, Total = R2(totalSem + dsr), KgRanking = kg, MetaKg = metaKg, PctMeta = kg / metaKg,
                Captacoes = nCapt, Granel = nGranel, Bloqueados = ls.Count(l => l.Classificacao == "bloqueado"), Atencao = ls.Count(l => l.Classificacao == "atencao"),
            });
        }
        // Supervisores comerciais
        foreach (var eq in ds.Equipes.Where(e => e.Modulo == "COM"))
        {
            var sup = ds.Profissionais.FirstOrDefault(x => x.Id == eq.SupervisorId);
            if (sup is null) continue;
            var r = resumoEquipeCom.TryGetValue(eq.Id, out var rr) ? rr : (0, 0, 0);
            var pctOc = ds.OcorrenciasSup.TryGetValue(eq.Id, out var oce) && oce.TryGetValue(comp, out var po) ? po : 0;
            var s = Calculos.CalcSupervisorCom(r.abcd, r.e, pctOc, p);
            Add(new Lancamento { ProfId = sup.Id, EquipeId = eq.Id, Modulo = "COM", Tipo = "comissao_equipe", Categoria = "Comissão da equipe", Chave = $"SUP|{sup.Id}|{comp}", Parcela = "1/1", Valor = s.Equipe, Classificacao = "liberado", Motivos = [], Memoria = Mem("40% × (A+B+C+D) + 20% × E da equipe", s.PassosEquipe, new Origem("Plataforma", "Equipe", eq.Id, eq.Nome)) });
            if (s.Bonus > 0) Add(new Lancamento { ProfId = sup.Id, EquipeId = eq.Id, Modulo = "COM", Tipo = "bonus_ocorrencias", Categoria = "Bônus ocorrências", Chave = $"BOC|{sup.Id}|{comp}", Parcela = "1/1", Valor = s.Bonus, Classificacao = "liberado", Motivos = [], Memoria = Mem("R$ 1.000 × % no prazo, se ≥ 93%", s.PassosBonus, new Origem("Salesforce", "Histórico de ocorrências", $"{eq.Id}-{comp}", $"{Fmt.Pct(pctOc, 1)} no prazo")) });
            var totalSem = R2(s.Equipe + s.Bonus);
            var dsr = totalSem > 0 ? DsrLanc(sup, totalSem, eq.Id, "COM") : 0;
            var posicoes = ds.PosicoesMes is not null && ds.PosicoesMes.TryGetValue(eq.Id, out var pm0) && pm0.TryGetValue(comp, out var pos) ? pos : eq.Posicoes;
            var metaKg = posicoes * p.Com.MetaKg;
            resultados.Add(new ResultadoProf
            {
                ProfId = sup.Id, EquipeId = eq.Id, Modulo = "COM", Comp = comp,
                Categorias = new() { ["Comissão da equipe"] = s.Equipe, ["Bônus ocorrências"] = s.Bonus }, TotalSemDSR = totalSem, DsrPct = DsrDe(sup).Pct, Dsr = dsr,
                Total = R2(totalSem + dsr), KgRanking = r.kg, MetaKg = metaKg, PctMeta = metaKg != 0 ? r.kg / metaKg : 0, Atendimento = pctOc, Bloqueados = 0, Atencao = 0, Supervisor = true,
            });
        }

        // Pós-Vendas
        var somaEquipePV = new Dictionary<string, double>();
        foreach (var prof in ds.Profissionais.Where(x => x.Cargo == "consultor" && x.Modulo == "PV"))
        {
            var fat = ds.Faturamento.Where(f => f.CodRepres == prof.CodTotvs && f.Mes == comp).ToList();
            var lucro = R2(fat.Sum(f => f.Valor - f.Custo));
            var meta = ds.MetasPV.TryGetValue(prof.Id, out var mp) && mp.TryGetValue(comp, out var mv) ? mv : 0;
            var atend = ds.Ocorrencias.Where(o => o.Sync && o.Tipo == "atendimento" && o.OwnerSF == prof.CodSF && CompDe(o.Conclusao) == comp).ToList();
            var pctAt = atend.Count > 0 ? (double)atend.Count(o => o.NoPrazo) / atend.Count : 1;
            var lb = Calculos.CalcLucroBrutoPV(lucro, meta, pctAt, p);
            var eqId = prof.EquipeId;
            var eqK = eqId ?? "\0";
            if (meta > 0) Add(new Lancamento
            {
                ProfId = prof.Id, EquipeId = eqId, Modulo = "PV", Tipo = "lucro_bruto", Categoria = "Comissão × ocorrências", Chave = $"LB|{prof.Id}|{comp}", Parcela = "1/1",
                Valor = lb.Ajustada, Classificacao = "liberado", Motivos = p.Pv.Faixas.Count > 0 ? ["Faixas de lucro bruto fictícias, aguardando confirmação"] : [],
                Memoria = Mem("faixa do atingimento de lucro bruto, ajustada pelo atendimento de ocorrências", lb.Passos,
                    new Origem("TOTVS", "Faturamento de GLP", $"{prof.CodTotvs}-{comp}", $"{Fmt.Num(fat.Sum(f => f.Kg))} kg · lucro bruto {Fmt.Brl(lucro)}"),
                    new Origem("Salesforce", "Ocorrências atendidas", $"{prof.CodSF}-{comp}", $"{atend.Count(o => o.NoPrazo)} de {atend.Count} no prazo")),
            });
            var ls = lanc.Where(l => l.ProfId == prof.Id && l.Modulo == "PV" && l.Tipo != "dsr").ToList();
            double Cat(string t) => Soma(ls, l => l.Tipo == t);
            var categorias = new Dictionary<string, double>
            {
                ["Comissão × ocorrências"] = Cat("lucro_bruto"), ["Reativação"] = Cat("reativacao"), ["Consumo extra"] = Cat("consumo_extra"),
                ["Venda de peças"] = Cat("pecas"), ["Retirada de comodato"] = Cat("comodato"), ["Indicação"] = Cat("indicacao"), ["Fidelizações"] = Cat("fidelizacao"),
            };
            var totalSem = R2(categorias.Values.Sum());
            var dsr = totalSem > 0 ? DsrLanc(prof, totalSem, eqId, "PV") : 0;
            somaEquipePV[eqK] = (somaEquipePV.TryGetValue(eqK, out var se) ? se : 0) + totalSem - categorias["Indicação"];
            resultados.Add(new ResultadoProf
            {
                ProfId = prof.Id, EquipeId = eqId, Modulo = "PV", Comp = comp, Categorias = categorias, TotalSemDSR = totalSem, DsrPct = DsrDe(prof).Pct, Dsr = dsr,
                Total = R2(totalSem + dsr), LucroBruto = lucro, MetaLB = meta, PctLB = lb.PctAtingido, Atendimento = pctAt,
                Bloqueados = ls.Count(l => l.Classificacao == "bloqueado"), Atencao = ls.Count(l => l.Classificacao == "atencao"),
            });
        }
        foreach (var eq in ds.Equipes.Where(e => e.Modulo == "PV"))
        {
            var sup = ds.Profissionais.FirstOrDefault(x => x.Id == eq.SupervisorId);
            if (sup is null) continue;
            var bas = R2(somaEquipePV.TryGetValue(eq.Id, out var sb) ? sb : 0);
            var v = R2(bas * p.Pv.SupPct);
            Add(new Lancamento { ProfId = sup.Id, EquipeId = eq.Id, Modulo = "PV", Tipo = "comissao_equipe", Categoria = "Comissão da equipe", Chave = $"SUPPV|{sup.Id}|{comp}", Parcela = "1/1", Valor = v, Classificacao = "liberado", Motivos = ["Percentual fictício, aguardando confirmação"], Memoria = Mem("% do supervisor × comissões da equipe (exceto indicação)", [$"{Fmt.Pct(p.Pv.SupPct)} × {Fmt.Brl(bas)} = {Fmt.Brl(v)}"], new Origem("Plataforma", "Equipe", eq.Id, eq.Nome)) });
            var dsr = v > 0 ? DsrLanc(sup, v, eq.Id, "PV") : 0;
            resultados.Add(new ResultadoProf { Supervisor = true, ProfId = sup.Id, EquipeId = eq.Id, Modulo = "PV", Comp = comp, Categorias = new() { ["Comissão da equipe"] = v }, TotalSemDSR = v, DsrPct = DsrDe(sup).Pct, Dsr = dsr, Total = R2(v + dsr), Bloqueados = 0, Atencao = 0 });
        }

        var alertas = new List<Alerta>();
        if (!planilha)
        {
            var codsCadastrados = ds.Profissionais.Select(x => x.CodTotvs).Where(x => !string.IsNullOrEmpty(x)).ToHashSet();
            foreach (var r in ds.Representantes)
                if (r.Ativo && r.Departamento == "Comercial" && !codsCadastrados.Contains(r.Cod))
                    alertas.Add(new("Consultor ativo fora do quadro", $"Representante {r.Cod} ({r.Nome}) ativo no ESCD0114 sem posição no quadro"));
            foreach (var id in lanc.Where(l => l.Motivos.Any(m => m.StartsWith("Conflito ESCD0114", StringComparison.Ordinal))).Select(l => l.ProfId).Distinct())
                alertas.Add(new("Conflito ESCD × quadro", $"{ds.Profissionais.FirstOrDefault(x => x.Id == id)?.Nome ?? id}: supervisor do TOTVS é de outra base (vale o quadro)", id));
        }
        return new ResultadoCompetencia { Comp = comp, Lancamentos = lanc, Resultados = resultados, PagosNovos = pagosNovos, Alertas = alertas };
    }

    /// <summary>Calcula várias competências em ordem, alimentando o livro de pagamentos mês a mês.</summary>
    public static Dictionary<string, ResultadoCompetencia> CalcularPeriodo(Dataset ds, Func<string, RegraVersao> versaoDe, IEnumerable<string> comps, bool planilha = false,
        IReadOnlyDictionary<string, ResultadoCompetencia>? congelados = null)
    {
        var pagos = planilha ? [] : ChavesHistoricas(ds);
        var outp = new Dictionary<string, ResultadoCompetencia>();
        foreach (var comp in comps)
        {
            var r = congelados is not null && !planilha && congelados.TryGetValue(comp, out var cg) ? cg : CalcularCompetencia(ds, versaoDe(comp), comp, pagos, planilha);
            foreach (var (k, v) in r.PagosNovos) pagos[k] = v;
            outp[comp] = r;
        }
        return outp;
    }

    /// <summary>Transferência entre equipes (§4.6): antes da vigência o consultor pertence à equipe de origem.</summary>
    public static Dataset ResolverEquipes(Dataset ds, string comp)
    {
        if (ds.TransferenciasEquipe is not { Count: > 0 }) return ds;
        var profs = ds.Profissionais.Select(p =>
        {
            var ts = ds.TransferenciasEquipe.Where(t => t.ProfId == p.Id).OrderBy(t => t.Vigencia, Comparer<string>.Create(Fmt.Comparar)).ToList();
            if (ts.Count == 0) return p;
            var vig = ts.LastOrDefault(t => AteInclusive(t.Vigencia, comp));
            var equipeId = vig is not null ? vig.EquipeDestino : ts[0].EquipeOrigem;
            if (equipeId == p.EquipeId) return p;
            var eq = ds.Equipes.FirstOrDefault(e => e.Id == equipeId);
            var n = p.Copia();
            n.EquipeId = equipeId; n.BaseId = eq?.BaseId ?? p.BaseId; n.RegionalId = eq?.RegionalId ?? p.RegionalId;
            return n;
        }).ToList();
        var novo = ds.Copia();
        novo.Profissionais = profs;
        return novo;
    }

    /// <summary>Converte a carga do livro atual (pagamentos anteriores à plataforma) nas chaves anti-duplicidade.</summary>
    public static Dictionary<string, string> ChavesHistoricas(Dataset ds)
    {
        var o = new Dictionary<string, string>();
        foreach (var h in ds.PagosHistoricos ?? [])
        {
            var parc = h.Parcela ?? "1/1";
            if (h.Tipo == "captacao" && !string.IsNullOrEmpty(h.CodCliente) && !string.IsNullOrEmpty(h.Recipiente))
                o[$"{ChaveCaptacao(h.CodCliente, NormalizarEndereco(h.Endereco ?? "", h.Cep ?? ""), h.Recipiente)}#{parc}"] = h.Comp;
            if (h.Tipo == "transferido" && !string.IsNullOrEmpty(h.Ocorrencia)) o[$"TRF|{h.Ocorrencia}#1/1"] = h.Comp;
            if (h.Tipo == "pecas" && !string.IsNullOrEmpty(h.Proposta)) o[$"PEC|{h.Proposta}|{h.Os ?? "-"}#1/1"] = h.Comp;
            if (h.Tipo == "acordo" && !string.IsNullOrEmpty(h.Acordo)) o[$"ACO|{h.Acordo}#1/1"] = h.Comp;
        }
        return o;
    }
}
