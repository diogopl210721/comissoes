-- Tabelas da própria plataforma (não vêm do Salesforce nem do TOTVS)
create schema if not exists plataforma;

-- Registro de eventos: aprovações, devoluções, mudanças de regra e auditoria.
-- O estado da plataforma é a soma destes eventos, aplicados em ordem.
create table if not exists plataforma.eventos (
  id bigint generated always as identity primary key,
  sala varchar(30) not null default 'producao',
  uid varchar(60) not null unique,
  tipo varchar(40) not null,
  dados jsonb not null default '{}'::jsonb,
  autor varchar(20),
  criado_em timestamptz not null default now()
);
create index if not exists eventos_sala_id on plataforma.eventos (sala, id);

-- Trilha de auditoria: eventos nunca são alterados nem apagados (só inseridos).
create or replace function plataforma.eventos_somente_inclusao() returns trigger language plpgsql as $$
begin
  raise exception 'plataforma.eventos é somente inclusão (trilha de auditoria)';
end $$;
drop trigger if exists eventos_somente_inclusao on plataforma.eventos;
create trigger eventos_somente_inclusao before update or delete on plataforma.eventos
  for each row execute function plataforma.eventos_somente_inclusao();

-- Cada leitura do schema entrada fica registrada com hash (permite saber com qual carga cada fechamento foi feito).
create table if not exists plataforma.cargas (
  id bigint generated always as identity primary key,
  hash varchar(64) not null,
  linhas integer not null,
  dados text not null,
  lida_em timestamptz not null default now()
);

-- Somente para o servidor de referência (login local). Em produção use o AD / Microsoft Entra.
create table if not exists plataforma.usuarios (
  matricula varchar(20) primary key,
  login varchar(120) not null unique,
  senha_hash varchar(200) not null,
  atualizado_em timestamptz not null default now()
);
