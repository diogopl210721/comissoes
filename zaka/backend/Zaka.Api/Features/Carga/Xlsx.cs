// Leitor simples de planilhas .xlsx (sem biblioteca externa): textos, números, datas, fórmulas já calculadas
// e células mescladas (vale o valor da célula-mestra). Usado no Quadro RH e na planilha mensal de Licitações.
using System.Globalization;
using System.IO.Compression;
using System.Text.RegularExpressions;
using System.Xml.Linq;

namespace Zaka.Api.Features.Carga;

public sealed record Celula(object? Valor)
{
    public string Texto => Valor switch
    {
        null => "",
        DateTime d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        double n => n.ToString("R", CultureInfo.InvariantCulture),
        _ => Valor.ToString() ?? "",
    };
}

public sealed partial class Xlsx
{
    public List<Aba> Abas { get; } = [];

    public sealed class Aba(string nome)
    {
        public string Nome { get; } = nome;
        internal readonly Dictionary<(int l, int c), object?> Valores = new();
        internal readonly Dictionary<(int l, int c), (int l, int c)> Mestra = new();
        public int UltimaLinha { get; internal set; }
        public int UltimaColuna { get; internal set; }

        /// <summary>Célula por linha e coluna (começam em 1). Mesclada: valor da célula-mestra.</summary>
        public Celula Em(int linha, int coluna)
        {
            var k = Mestra.TryGetValue((linha, coluna), out var m) ? m : (linha, coluna);
            return new Celula(Valores.TryGetValue(k, out var v) ? v : null);
        }
        public Celula Em(string endereco) { var (l, c) = Endereco(endereco); return Em(l, c); }

        public IEnumerable<List<Celula>> Linhas()
        {
            for (var l = 1; l <= UltimaLinha; l++)
            {
                var linha = new List<Celula>();
                for (var c = 1; c <= UltimaColuna; c++) linha.Add(new Celula(Valores.TryGetValue((l, c), out var v) ? v : null));
                yield return linha;
            }
        }
    }

    [GeneratedRegex(@"^([A-Z]+)(\d+)$")] private static partial Regex Ref();
    public static (int linha, int coluna) Endereco(string r)
    {
        var m = Ref().Match(r.ToUpperInvariant());
        if (!m.Success) throw new FormatException($"Endereço inválido: {r}");
        var c = 0; foreach (var ch in m.Groups[1].Value) c = c * 26 + (ch - 'A' + 1);
        return (int.Parse(m.Groups[2].Value), c);
    }

    private static readonly HashSet<int> FormatosData = [14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47];

    public static Xlsx Abrir(string arquivo)
    {
        using var zip = ZipFile.OpenRead(arquivo);
        // Proteções: planilha descompactada acima de 50 MB, DTD (entidades) e mesclagens gigantes são recusadas.
        XDocument? Ler(string caminho)
        {
            var e = zip.GetEntry(caminho); if (e is null) return null;
            if (e.Length > 50_000_000) throw new InvalidDataException($"Planilha grande demais ({caminho})");
            using var s = e.Open();
            using var r = System.Xml.XmlReader.Create(s, new System.Xml.XmlReaderSettings { DtdProcessing = System.Xml.DtdProcessing.Prohibit, XmlResolver = null });
            return XDocument.Load(r);
        }
        XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        XNamespace nsr = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

        var compartilhados = Ler("xl/sharedStrings.xml")?.Root?.Elements(ns + "si").Select(si => string.Concat(si.Descendants(ns + "t").Select(t => t.Value))).ToList() ?? [];

        // Estilos: quais formatos de número são datas
        var estilos = Ler("xl/styles.xml");
        var formatosProprios = estilos?.Root?.Element(ns + "numFmts")?.Elements(ns + "numFmt")
            .ToDictionary(f => (int)f.Attribute("numFmtId")!, f => (string?)f.Attribute("formatCode") ?? "") ?? new();
        var ehData = estilos?.Root?.Element(ns + "cellXfs")?.Elements(ns + "xf").Select(xf =>
        {
            var id = (int?)xf.Attribute("numFmtId") ?? 0;
            if (FormatosData.Contains(id)) return true;
            if (!formatosProprios.TryGetValue(id, out var f)) return false;
            var limpo = Regex.Replace(f, "\"[^\"]*\"|\\[[^\\]]*\\]", "");
            return Regex.IsMatch(limpo, "[dmyDMY]") && !Regex.IsMatch(limpo, "^[#0.,%]+$");
        }).ToList() ?? [];

        var livro = Ler("xl/workbook.xml")!;
        var rels = Ler("xl/_rels/workbook.xml.rels")!;
        XNamespace nsp = "http://schemas.openxmlformats.org/package/2006/relationships";
        var alvos = rels.Root!.Elements(nsp + "Relationship").ToDictionary(r => (string)r.Attribute("Id")!, r => (string)r.Attribute("Target")!);
        var x = new Xlsx();
        foreach (var sh in livro.Root!.Element(ns + "sheets")!.Elements(ns + "sheet"))
        {
            var alvo = alvos[(string)sh.Attribute(nsr + "id")!].TrimStart('/');
            var caminho = alvo.StartsWith("xl/") ? alvo : $"xl/{alvo}";
            var doc = Ler(caminho); if (doc is null) continue;
            var aba = new Aba((string)sh.Attribute("name")!);
            foreach (var c in doc.Descendants(ns + "c"))
            {
                var (l, col) = Endereco((string)c.Attribute("r")!);
                if (l > 200_000 || col > 1_000) continue; // fora do tamanho de qualquer planilha de comissão
                var t = (string?)c.Attribute("t");
                var s = (int?)c.Attribute("s") ?? 0;
                var v = c.Element(ns + "v")?.Value;
                object? valor = t switch
                {
                    "s" when v is not null => compartilhados[int.Parse(v, CultureInfo.InvariantCulture)],
                    "inlineStr" => string.Concat(c.Descendants(ns + "t").Select(e => e.Value)),
                    "str" => v,
                    "b" => v == "1",
                    "e" => null,
                    _ when v is null => null,
                    _ when double.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out var n) =>
                        s < ehData.Count && ehData[s] ? DateTime.FromOADate(n) : n,
                    _ => v,
                };
                if (valor is string str && str.Length == 0) valor = null;
                aba.Valores[(l, col)] = valor;
                aba.UltimaLinha = Math.Max(aba.UltimaLinha, l);
                aba.UltimaColuna = Math.Max(aba.UltimaColuna, col);
            }
            foreach (var mc in doc.Descendants(ns + "mergeCell"))
            {
                var partes = ((string)mc.Attribute("ref")!).Split(':');
                var (l1, c1) = Endereco(partes[0]); var (l2, c2) = Endereco(partes[^1]);
                if ((long)(l2 - l1 + 1) * (c2 - c1 + 1) > 10_000) continue; // mesclagem absurda: ignorada
                for (var l = l1; l <= l2; l++) for (var c = c1; c <= c2; c++) if (l != l1 || c != c1) aba.Mestra[(l, c)] = (l1, c1);
            }
            x.Abas.Add(aba);
        }
        return x;
    }
}
