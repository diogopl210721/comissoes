// Comandos de linha de comando (rodados pela TI no servidor) e preparação do banco na partida.
//   dotnet ConsigazComissoes.Api.dll usuario <matricula> <login> <senha>     cria ou troca a senha de um usuário do login local
//   dotnet ConsigazComissoes.Api.dll carga [--mes AAAA-MM] [--simular]        roda a carga do Datasul uma vez
//   dotnet ConsigazComissoes.Api.dll carga-licitacao --arquivo x.xlsx [--simular]
using ConsigazComissoes.Carga;
using ConsigazComissoes.Dados;
using ConsigazComissoes.Seguranca;

namespace ConsigazComissoes;

public static class Ferramentas
{
    public static IBanco CriarBanco(Configuracao cfg) =>
#if SEM_PACOTES
        BancoPsql.DoAmbiente(cfg);
#else
        new BancoPostgres(cfg.DbUrl ?? throw new InvalidOperationException("Defina DB_URL (PostgreSQL)"));
#endif

    private static string? Arg(string[] args, string nome) { var i = Array.IndexOf(args, $"--{nome}"); return i >= 0 && i + 1 < args.Length && !args[i + 1].StartsWith("--") ? args[i + 1] : null; }

    /// <summary>Executa um comando, se for o caso. Devolve true quando o programa deve terminar (não sobe o servidor).</summary>
    public static async Task<bool> Executar(string[] args, Configuracao cfg)
    {
        switch (args[0])
        {
            case "usuario":
            {
                if (args.Length < 4) { Console.WriteLine("Uso: usuario <matricula> <login> <senha>"); Environment.ExitCode = 1; return true; }
                var banco = CriarBanco(cfg);
                await banco.Consultar("""
                    insert into plataforma.usuarios (matricula, login, senha_hash) values ($1, $2, $3)
                    on conflict (matricula) do update set login = excluded.login, senha_hash = excluded.senha_hash, atualizado_em = now()
                    """, args[1], args[2].ToLowerInvariant(), Senha.Gerar(args[3]));
                Console.WriteLine($"Usuário {args[2]} (matrícula {args[1]}) gravado.");
                return true;
            }
            case "carga":
            {
                var fonte = Fontes.DoAmbiente() ?? throw new InvalidOperationException("Datasul não configurado: defina DATASUL_FONTE e as variáveis da fonte (ver LEIA-ME)");
                var simular = args.Contains("--simular");
                var rh = await Agendador.LerRh(null, fonte);
                if (rh is null) Console.WriteLine("AVISO: sem lista do RH, todos os representantes do Datasul entram como ATIVOS e sem e-mail pessoal.");
                var r = await Executor.Executar(fonte, simular ? null : CriarBanco(cfg), Arg(args, "mes"), simular, Executor.LerConfig(Arg(args, "config")), rh);
                Console.WriteLine((r.Gravado ? "Gravado: " : "Simulação (nada foi gravado): ") + string.Join(", ", r.Resumo.Select(kv => $"{kv.Key}={kv.Value}")));
                foreach (var a in r.Avisos) Console.WriteLine($"AVISO: {a}");
                return true;
            }
            case "carga-licitacao":
            {
                var arq = Arg(args, "arquivo");
                if (arq is null) { Console.Error.WriteLine("Informe --arquivo <planilha.xlsx>"); Environment.ExitCode = 1; return true; }
                var simular = args.Contains("--simular");
                var (r, comp) = await Licitacao.Executar(Path.GetFullPath(arq), simular ? null : CriarBanco(cfg), simular);
                Console.WriteLine((r.Gravado ? "Gravado: " : "Simulação (nada foi gravado): ") + comp + " " + string.Join(", ", r.Resumo.Select(kv => $"{kv.Key}={kv.Value}")));
                foreach (var a in r.Avisos) Console.WriteLine($"AVISO: {a}");
                return true;
            }
            default:
                return false;
        }
    }

    /// <summary>Na partida, cria o que faltar das tabelas da plataforma (scripts idempotentes). PREPARAR_BANCO=0 desliga;
    /// PREPARAR_BANCO=completo cria também as tabelas de entrada (quando a TI não usa views próprias).</summary>
    public static async Task PrepararBanco(IBanco banco, Configuracao cfg, ILogger log)
    {
        if (cfg.PrepararBanco is "0" or "nao" or "não" or "false") return;
        string[] arquivos = cfg.PrepararBanco == "completo" ? ["01_entrada.sql", "02_plataforma.sql"] : ["02_plataforma.sql"];
        foreach (var a in arquivos)
        {
            var arq = Path.Combine(cfg.PastaSql, a);
            if (!File.Exists(arq)) { log.LogWarning("Preparar banco: {Arquivo} não encontrado", arq); continue; }
            try { await banco.ExecutarScript(await File.ReadAllTextAsync(arq)); log.LogInformation("Banco preparado: {Arquivo}", a); }
            catch (Exception e) { log.LogWarning("Preparar banco ({Arquivo}): {Erro}. Se o usuário não pode criar tabelas, a TI roda o script uma vez.", a, e.Message); }
        }
    }
}
