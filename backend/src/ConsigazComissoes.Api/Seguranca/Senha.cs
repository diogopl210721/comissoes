// Senha do login local: scrypt (N=16384, r=8, p=1, 32 bytes), no mesmo formato da versão anterior
// ("scrypt$<sal>$<hash hex>"), para que os usuários já cadastrados continuem entrando sem trocar a senha.
using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace ConsigazComissoes.Seguranca;

public static class Senha
{
    private const int N = 16384, R = 8, P = 1, Tamanho = 32;

    public static string Gerar(string senha)
    {
        var sal = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        return $"scrypt${sal}${Convert.ToHexString(Scrypt(Encoding.UTF8.GetBytes(senha), Encoding.UTF8.GetBytes(sal))).ToLowerInvariant()}";
    }

    private static readonly string HashFalso = Gerar(Convert.ToHexString(RandomNumberGenerator.GetBytes(8)));

    /// <summary>Confere a senha. Usuário inexistente (hash nulo) gasta o mesmo tempo e devolve false.</summary>
    public static bool Conferir(string senha, string? hash)
    {
        var partes = (hash ?? HashFalso).Split('$');
        if (partes.Length != 3 || partes[0] != "scrypt" || partes[1].Length == 0 || partes[2].Length == 0) return false;
        byte[] alvo;
        try { alvo = Convert.FromHexString(partes[2]); } catch (FormatException) { return false; }
        var calc = Scrypt(Encoding.UTF8.GetBytes(senha), Encoding.UTF8.GetBytes(partes[1]));
        return alvo.Length == calc.Length && CryptographicOperations.FixedTimeEquals(calc, alvo) && hash is not null;
    }

    /// <summary>scrypt (RFC 7914), igual ao crypto.scryptSync do Node com os parâmetros padrão.</summary>
    public static byte[] Scrypt(byte[] senha, byte[] sal, int n = N, int r = R, int p = P, int tamanho = Tamanho)
    {
        var b = Rfc2898DeriveBytes.Pbkdf2(senha, sal, 1, HashAlgorithmName.SHA256, p * 128 * r);
        var x = new uint[32 * r];
        var v = new uint[32 * r * n];
        var y = new uint[32 * r];
        for (var i = 0; i < p; i++)
        {
            var bloco = b.AsSpan(i * 128 * r, 128 * r);
            for (var k = 0; k < 32 * r; k++) x[k] = BinaryPrimitives.ReadUInt32LittleEndian(bloco[(k * 4)..]);
            for (var j = 0; j < n; j++) { Array.Copy(x, 0, v, j * 32 * r, 32 * r); BlockMix(x, y, r); }
            for (var j = 0; j < n; j++)
            {
                var idx = (int)(x[(2 * r - 1) * 16] & (uint)(n - 1));
                for (var k = 0; k < 32 * r; k++) x[k] ^= v[idx * 32 * r + k];
                BlockMix(x, y, r);
            }
            for (var k = 0; k < 32 * r; k++) BinaryPrimitives.WriteUInt32LittleEndian(bloco[(k * 4)..], x[k]);
        }
        return Rfc2898DeriveBytes.Pbkdf2(senha, b, 1, HashAlgorithmName.SHA256, tamanho);
    }

    private static void BlockMix(uint[] b, uint[] y, int r)
    {
        Span<uint> x = stackalloc uint[16];
        b.AsSpan((2 * r - 1) * 16, 16).CopyTo(x);
        for (var i = 0; i < 2 * r; i++)
        {
            for (var k = 0; k < 16; k++) x[k] ^= b[i * 16 + k];
            Salsa208(x);
            x.CopyTo(y.AsSpan(i * 16, 16));
        }
        for (var i = 0; i < r; i++) Array.Copy(y, (2 * i) * 16, b, i * 16, 16);
        for (var i = 0; i < r; i++) Array.Copy(y, (2 * i + 1) * 16, b, (r + i) * 16, 16);
    }

    private static uint Rot(uint a, int b) => (a << b) | (a >> (32 - b));

    private static void Salsa208(Span<uint> b)
    {
        Span<uint> x = stackalloc uint[16];
        b.CopyTo(x);
        for (var i = 0; i < 8; i += 2)
        {
            x[4] ^= Rot(x[0] + x[12], 7); x[8] ^= Rot(x[4] + x[0], 9); x[12] ^= Rot(x[8] + x[4], 13); x[0] ^= Rot(x[12] + x[8], 18);
            x[9] ^= Rot(x[5] + x[1], 7); x[13] ^= Rot(x[9] + x[5], 9); x[1] ^= Rot(x[13] + x[9], 13); x[5] ^= Rot(x[1] + x[13], 18);
            x[14] ^= Rot(x[10] + x[6], 7); x[2] ^= Rot(x[14] + x[10], 9); x[6] ^= Rot(x[2] + x[14], 13); x[10] ^= Rot(x[6] + x[2], 18);
            x[3] ^= Rot(x[15] + x[11], 7); x[7] ^= Rot(x[3] + x[15], 9); x[11] ^= Rot(x[7] + x[3], 13); x[15] ^= Rot(x[11] + x[7], 18);
            x[1] ^= Rot(x[0] + x[3], 7); x[2] ^= Rot(x[1] + x[0], 9); x[3] ^= Rot(x[2] + x[1], 13); x[0] ^= Rot(x[3] + x[2], 18);
            x[6] ^= Rot(x[5] + x[4], 7); x[7] ^= Rot(x[6] + x[5], 9); x[4] ^= Rot(x[7] + x[6], 13); x[5] ^= Rot(x[4] + x[7], 18);
            x[11] ^= Rot(x[10] + x[9], 7); x[8] ^= Rot(x[11] + x[10], 9); x[9] ^= Rot(x[8] + x[11], 13); x[10] ^= Rot(x[9] + x[8], 18);
            x[12] ^= Rot(x[15] + x[14], 7); x[13] ^= Rot(x[12] + x[15], 9); x[14] ^= Rot(x[13] + x[12], 13); x[15] ^= Rot(x[14] + x[13], 18);
        }
        for (var i = 0; i < 16; i++) b[i] += x[i];
    }
}
