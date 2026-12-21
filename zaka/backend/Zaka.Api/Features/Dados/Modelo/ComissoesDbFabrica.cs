// Fábrica usada pelas ferramentas do Entity Framework (dotnet ef migrations ...) e pela partida da API.
// A conexão vem do ambiente: ConnectionStrings__DefaultConnection ou DB_URL. Nunca fica no código.
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Zaka.Api.Features.Dados.Modelo;

public sealed class ComissoesDbFabrica : IDesignTimeDbContextFactory<ComissoesDb>
{
    public ComissoesDb CreateDbContext(string[] args) => Criar(new Configuracao().DbUrl
        ?? throw new InvalidOperationException("Defina ConnectionStrings__DefaultConnection ou DB_URL (PostgreSQL)"));

    public static ComissoesDb Criar(string url)
    {
        var op = new DbContextOptionsBuilder<ComissoesDb>()
            .UseNpgsql(BancoPostgres.ConverterUrl(url), o => o.MigrationsHistoryTable("__ef_migrations", "plataforma"))
            .Options;
        return new ComissoesDb(op);
    }
}
