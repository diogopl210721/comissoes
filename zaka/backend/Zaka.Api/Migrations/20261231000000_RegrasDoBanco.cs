// O livro de eventos (aprovações, regras, pagamentos) só aceita inclusão: ninguém altera nem apaga o histórico.
// O Entity Framework não modela gatilhos nem validações de valores (check), então esta migration cria os mesmos
// do 01_entrada.sql e do 02_plataforma.sql.
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Zaka.Api.Features.Dados.Modelo;

#nullable disable

namespace Zaka.Api.Migrations;

[DbContext(typeof(ComissoesDb))]
[Migration("20261231000000_RegrasDoBanco")]
public partial class RegrasDoBanco : Migration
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

            alter table entrada.revenda_equipe add constraint revenda_equipe_funcao_check check (funcao in ('supervisor','interno','consultor'));
            alter table entrada.revenda_lancamentos add constraint revenda_lancamentos_tipo_check check (tipo in ('vasilhame','padronizacao_direto','padronizacao_terceiro','expansao','nn','gasbom'));
            alter table entrada.revenda_lancamentos add constraint revenda_lancamentos_classe_check check (classe in ('I','II','III+'));
            alter table entrada.licitacao_equipe add constraint licitacao_equipe_papel_check check (papel in ('analista','assistente','supervisora'));
            alter table entrada.licitacao_contratos add constraint licitacao_contratos_bloco_check check (bloco in ('novo','renovacao','dispensa','reajuste','pecas'));
            alter table entrada.licitacao_contratos add constraint licitacao_contratos_tipo_check check (tipo in ('granel','cilindros'));
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            drop trigger if exists eventos_somente_inclusao on plataforma.eventos;
            drop function if exists plataforma.eventos_somente_inclusao();
            alter table entrada.revenda_equipe drop constraint if exists revenda_equipe_funcao_check;
            alter table entrada.revenda_lancamentos drop constraint if exists revenda_lancamentos_tipo_check;
            alter table entrada.revenda_lancamentos drop constraint if exists revenda_lancamentos_classe_check;
            alter table entrada.licitacao_equipe drop constraint if exists licitacao_equipe_papel_check;
            alter table entrada.licitacao_contratos drop constraint if exists licitacao_contratos_bloco_check;
            alter table entrada.licitacao_contratos drop constraint if exists licitacao_contratos_tipo_check;
            """);
    }
}
