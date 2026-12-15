// Dados do RH: quem está ativo, matrícula e e-mail, que o Datasul não tem.
// Três formas de chegar (variável ETL_LISTA_RH ou ETL_RH_SQL):
//   1) lista do RH em CSV (codigo, situacao, email, matricula, data_desligamento, supervisor)
//   2) Quadro RH da folha em .xlsx (Matrícula, Nome, Cargo, Estab., Localidade...)
//   3) consulta ao banco do RH liberado pela TI (mesmas colunas da lista CSV), via ETL_RH_SQL no próprio banco da plataforma
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace ConsigazComissoes.Carga;

public sealed class RegistroRh
{
    public bool Ativo { get; init; }
    public string? Matricula { get; init; }
    public string? Email { get; init; }
    public string? Desligamento { get; init; }
    public string? Supervisor { get; init; }
    public string? Nome { get; init; }
    public string? Cargo { get; init; }
    public bool Achado { get; set; }
}

public sealed class ListaRh
{
    public Dictionary<string, RegistroRh> PorCodigo { get; } = new();
    public Dictionary<string, RegistroRh> PorMatricula { get; } = new();
    public Dictionary<string, RegistroRh> PorNome { get; } = new();
    public List<string> Avisos { get; } = [];
    public bool Quadro { get; init; }
}

public static partial class Rh
{
    // Tabela própria: com InvariantGlobalization o Normalize não tira acentos em todos os servidores.
    private const string ComAcento = "ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÇçÑñÝýÿ";
    private const string SemAcentoTab = "AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNnYyy";
    public static string SemAcento(string s)
    {
        var sb = new StringBuilder(s.Length);
        foreach (var c in s)
        {
            if (c >= '\u0300' && c <= '\u036F') continue; // acento solto (texto já decomposto)
            var i = ComAcento.IndexOf(c);
            sb.Append(i >= 0 ? SemAcentoTab[i] : c);
        }
        return sb.ToString();
    }
    [GeneratedRegex(@"[\s-]+")] private static partial Regex Espacos();
    public static string Norm(string? s) => Espacos().Replace(SemAcento(s ?? "").ToLowerInvariant().Trim(), "_");
    [GeneratedRegex("[^A-Z ]")] private static partial Regex NaoLetra();
    [GeneratedRegex(@"\s+")] private static partial Regex Branco();
    public static string NomeNorm(string? s) => Branco().Replace(NaoLetra().Replace(SemAcento(s ?? "").ToUpperInvariant(), " "), " ").Trim();

    private static readonly Dictionary<string, string[]> Sinonimos = new()
    {
        ["codigo"] = ["codigo", "cod_rep", "codigo_representante", "cod_representante"], ["situacao"] = ["situacao", "status"], ["email"] = ["email", "e_mail"],
        ["matricula"] = ["matricula"], ["data_desligamento"] = ["data_desligamento", "desligamento", "dt_desligamento"], ["supervisor"] = ["supervisor", "cod_supervisor", "codigo_supervisor"],
    };
    private static readonly HashSet<string> Ativos = ["ativo", "ativa", "a", "1", "sim", "s", "afastado", "afastada", "ferias", "licenca"];

    public static List<List<string>> LinhasCsv(string texto)
    {
        var t = texto.TrimStart('﻿');
        var primeira = t.Split('\n', 2)[0];
        var sep = primeira.Count(c => c == ';') >= primeira.Count(c => c == ',') ? ';' : ',';
        var saida = new List<List<string>>(); var campo = new StringBuilder(); var linha = new List<string>(); var aspas = false;
        for (var i = 0; i < t.Length; i++)
        {
            var c = t[i];
            if (aspas) { if (c == '"' && i + 1 < t.Length && t[i + 1] == '"') { campo.Append('"'); i++; } else if (c == '"') aspas = false; else campo.Append(c); }
            else if (c == '"') aspas = true;
            else if (c == sep) { linha.Add(campo.ToString()); campo.Clear(); }
            else if (c is '\n' or '\r')
            {
                if (c == '\r' && i + 1 < t.Length && t[i + 1] == '\n') i++;
                linha.Add(campo.ToString()); campo.Clear();
                if (linha.Any(x => x.Trim() != "")) saida.Add(linha);
                linha = [];
            }
            else campo.Append(c);
        }
        linha.Add(campo.ToString()); if (linha.Any(x => x.Trim() != "")) saida.Add(linha);
        return saida;
    }

    [GeneratedRegex(@"^(\d{1,2})/(\d{1,2})/(\d{4})")] private static partial Regex DataBr();
    [GeneratedRegex(@"^(\d{4})-(\d{2})-(\d{2})")] private static partial Regex DataIsoRe();
    public static string? DataIso(string? v)
    {
        var s = (v ?? "").Trim(); if (s == "") return null;
        var br = DataBr().Match(s); if (br.Success) return $"{br.Groups[3].Value}-{br.Groups[2].Value.PadLeft(2, '0')}-{br.Groups[1].Value.PadLeft(2, '0')}";
        var iso = DataIsoRe().Match(s); return iso.Success ? iso.Value : null;
    }

    /// <summary>Procura a pessoa do Datasul na lista do RH: pelo código, pelo nome completo, ou pela matrícula = código (se o nome bater).</summary>
    public static RegistroRh? Buscar(ListaRh? rh, string cod, string? nome)
    {
        if (rh is null) return null;
        if (rh.PorCodigo.TryGetValue(cod, out var direto)) return direto;
        var n = NomeNorm(nome);
        if (rh.PorNome.TryGetValue(n, out var porNome)) return porNome;
        // Matrícula igual ao código só vale se o nome bater (primeiro e último): números iguais de pessoas diferentes não se misturam.
        if (rh.PorMatricula.TryGetValue(cod, out var m))
        {
            if (m.Nome is { Length: > 0 })
            {
                var a = n.Split(' '); var b = NomeNorm(m.Nome).Split(' ');
                return a[0] == b[0] && a[^1] == b[^1] ? m : null;
            }
            return m;
        }
        return null;
    }

    [GeneratedRegex(@"^\d+$")] private static partial Regex SoDigitos();
    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]+$")] private static partial Regex EmailOk();

    /// <summary>Quadro RH da folha (planilha "Quadro"). Quem está no Quadro está ativo. Liga pela matrícula ou pelo nome completo.</summary>
    public static ListaRh LerQuadro(List<List<string>> linhas)
    {
        var iCab = linhas.FindIndex(l => { var n = l.Select(Norm).ToList(); return n.Contains("matricula") && n.Contains("nome"); });
        if (iCab < 0) throw new InvalidOperationException("Quadro RH sem as colunas \"Matrícula\" e \"Nome\"");
        var cab = linhas[iCab].Select(Norm).ToList();
        int Col(params string[] nomes) => cab.FindIndex(c => nomes.Any(n => c == n || c.StartsWith(n)));
        var ix = new Dictionary<string, int> { ["matricula"] = Col("matricula"), ["nome"] = Col("nome"), ["cargo"] = Col("cargo") };
        var rh = new ListaRh { Quadro = true };
        var duplicadosNome = 0; var total = 0; var matRepetida = new HashSet<string>(); var nomesRepetidos = new HashSet<string>();
        foreach (var l in linhas.Skip(iCab + 1))
        {
            string Gv(string k) => ix[k] < 0 || ix[k] >= l.Count ? "" : l[ix[k]].Trim();
            var mat = Gv("matricula"); if (mat.EndsWith(".0")) mat = mat[..^2];
            var nome = Gv("nome");
            if (mat == "" || nome == "" || !SoDigitos().IsMatch(mat)) continue;
            var reg = new RegistroRh { Ativo = true, Matricula = mat, Nome = nome, Cargo = Gv("cargo") };
            total++;
            if (rh.PorMatricula.ContainsKey(mat)) matRepetida.Add(mat);
            rh.PorMatricula[mat] = reg;
            var k = NomeNorm(nome);
            if (rh.PorNome.ContainsKey(k) || nomesRepetidos.Contains(k)) { duplicadosNome++; nomesRepetidos.Add(k); rh.PorNome.Remove(k); }
            else rh.PorNome[k] = reg;
        }
        foreach (var m in matRepetida) rh.PorMatricula.Remove(m); // matrícula repetida (empresas diferentes): só pelo nome
        if (matRepetida.Count > 0) rh.Avisos.Add($"RH: {matRepetida.Count} matrícula(s) aparecem em mais de uma empresa do grupo: essas pessoas são ligadas só pelo nome");
        if (duplicadosNome > 0) rh.Avisos.Add($"RH: {duplicadosNome} nome(s) repetido(s) no Quadro: essas pessoas só são ligadas pela matrícula");
        rh.Avisos.Add($"RH: Quadro com {total} pessoa(s) ativas; sem e-mail (o login Microsoft precisa do e-mail no cadastro)");
        return rh;
    }

    /// <summary>Lista do RH (CSV ou linhas de tabela com as mesmas colunas).</summary>
    public static ListaRh LerLista(List<List<string>> todas)
    {
        if (todas.Count == 0) throw new InvalidOperationException("Lista do RH vazia");
        var cab = todas[0]; var corpo = todas.Skip(1);
        var nomes = cab.Select(Norm).ToList();
        var idx = new Dictionary<string, int>();
        foreach (var (campo, syn) in Sinonimos) { var i = nomes.FindIndex(n => syn.Contains(n)); if (i >= 0) idx[campo] = i; }
        foreach (var obrig in new[] { "codigo", "situacao" })
            if (!idx.ContainsKey(obrig)) throw new InvalidOperationException($"Lista do RH sem a coluna \"{obrig}\" (colunas encontradas: {string.Join(", ", cab)})");
        var rh = new ListaRh(); var repetidos = 0; var semCodigo = 0; var emailsRuins = 0;
        foreach (var l in corpo)
        {
            string Gv(string c) => !idx.TryGetValue(c, out var i) || i >= l.Count ? "" : l[i].Trim();
            var codigo = Gv("codigo"); if (codigo == "") { semCodigo++; continue; }
            if (rh.PorCodigo.ContainsKey(codigo)) { repetidos++; continue; }
            var email = Gv("email").ToLowerInvariant();
            var ok = EmailOk().IsMatch(email); if (email != "" && !ok) emailsRuins++;
            rh.PorCodigo[codigo] = new RegistroRh
            {
                Ativo = Ativos.Contains(Norm(Gv("situacao"))), Matricula = Gv("matricula") is { Length: > 0 } m ? m : null, Email = ok ? email : null,
                Desligamento = DataIso(Gv("data_desligamento")), Supervisor = Gv("supervisor") is { Length: > 0 } s ? s : null,
            };
        }
        if (semCodigo > 0) rh.Avisos.Add($"RH: {semCodigo} linha(s) sem código foram ignoradas");
        if (repetidos > 0) rh.Avisos.Add($"RH: {repetidos} código(s) repetido(s) (usada a primeira linha)");
        if (emailsRuins > 0) rh.Avisos.Add($"RH: {emailsRuins} e-mail(s) inválido(s) ignorados");
        foreach (var v in rh.PorCodigo.Values) if (v.Matricula is not null) rh.PorMatricula[v.Matricula] = v;
        return rh;
    }

    /// <summary>Lê a lista do RH de um arquivo: CSV (lista do RH) ou .xlsx (lista do RH ou Quadro RH da folha).</summary>
    public static ListaRh LerArquivo(string arquivo)
    {
        if (arquivo.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase))
        {
            var planilha = Xlsx.Abrir(arquivo);
            var aba = planilha.Abas.FirstOrDefault(a => a.Nome.Contains("quadro", StringComparison.OrdinalIgnoreCase)) ?? planilha.Abas[0];
            var linhas = aba.Linhas().Select(l => l.Select(c => c.Texto).ToList()).Where(l => l.Any(c => c != "")).ToList();
            var cab = (linhas.FirstOrDefault(l => l.Any(c => c.Contains("matr", StringComparison.OrdinalIgnoreCase))) ?? []).Select(Norm).ToList();
            return cab.Contains("codigo") || cab.Contains("cod_rep") ? LerLista(linhas) : LerQuadro(linhas);
        }
        return LerLista(LinhasCsv(File.ReadAllText(arquivo)));
    }

    /// <summary>RH lido do TOTVS (HCM). Ativo = sem data de desligamento (ou com data ainda por vir). Liga pela matrícula ou pelo nome completo,
    /// como o Quadro RH. Matrícula repetida em estabelecimentos diferentes só liga pelo nome.</summary>
    public static ListaRh DoHcm(List<Dictionary<string, object?>> linhas, DateTime? hoje = null)
    {
        var rh = new ListaRh { Quadro = true };
        var matRepetida = new HashSet<string>(); var nomesRepetidos = new HashSet<string>(); var ativos = 0;
        foreach (var l in linhas)
        {
            var mat = Transformar.Txt(l.GetValueOrDefault("cdn_funcionario"));
            var nome = Transformar.Txt(l.GetValueOrDefault("nom_pessoa_fisic"));
            if (mat == "" || nome == "") continue;
            var deslig = Transformar.Dia(l.GetValueOrDefault("dat_desligto_func"));
            // desligamento com data futura (aviso prévio) continua ativo até a data
            var ativo = deslig is null || string.CompareOrdinal(deslig, (hoje ?? DateTime.Today).ToString("yyyy-MM-dd")) > 0;
            var reg = new RegistroRh { Ativo = ativo, Matricula = mat, Nome = nome, Desligamento = ativo ? null : deslig };
            if (reg.Ativo) ativos++;
            if (rh.PorMatricula.TryGetValue(mat, out var ja))
            {
                // a mesma pessoa pode aparecer de novo (transferência): vale o registro ativo
                if (Rh.NomeNorm(ja.Nome) != Rh.NomeNorm(nome)) matRepetida.Add(mat);
                else if (reg.Ativo) rh.PorMatricula[mat] = reg;
            }
            else rh.PorMatricula[mat] = reg;
            var k = NomeNorm(nome);
            if (rh.PorNome.TryGetValue(k, out var outro) && outro.Matricula != mat) { nomesRepetidos.Add(k); }
            else if (!rh.PorNome.ContainsKey(k) || reg.Ativo) rh.PorNome[k] = reg;
        }
        foreach (var m in matRepetida) rh.PorMatricula.Remove(m);
        foreach (var k in nomesRepetidos) rh.PorNome.Remove(k);
        if (matRepetida.Count > 0) rh.Avisos.Add($"RH (TOTVS): {matRepetida.Count} matrícula(s) de pessoas diferentes em estabelecimentos diferentes: ligadas só pelo nome");
        if (nomesRepetidos.Count > 0) rh.Avisos.Add($"RH (TOTVS): {nomesRepetidos.Count} nome(s) repetido(s): ligados só pela matrícula");
        rh.Avisos.Add($"RH (TOTVS): {ativos} pessoa(s) ativas; e-mail não vem do RH (o login Microsoft usa o e-mail do cadastro)");
        return rh;
    }
}
