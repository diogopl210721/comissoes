// O livro de eventos (aprovações, regras, pagamentos) só aceita inclusão: ninguém altera nem apaga o histórico.
// O Entity Framework não modela gatilhos, então esta migration cria o mesmo gatilho do script 02_plataforma.sql.
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Zaka.Api.Features.Dados.Modelo;

#nullable disable

namespace Zaka.Api.Migrations;

[DbContext(typeof(ComissoesDb))]
[Migration("20261231000000_EventosSomenteInclusao")]
public partial class EventosSomenteInclusao : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            create or replace function plataforma.eventos_somente_inclusao() returns trigger language plpgsql as $$
            begin
              raise exception 'plataforma.eventos é somente inclusão (trilha de auditoria)';
            end $$;
            drop trigger if exists eventos_somente_inclusao on plataforma.eventos;
            create trigger eventos_somente_inclusao before update or delete on plataforma.eventos
              for each row execute function plataforma.eventos_somente_inclusao();
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            drop trigger if exists eventos_somente_inclusao on plataforma.eventos;
            drop function if exists plataforma.eventos_somente_inclusao();
            """);
    }
}
