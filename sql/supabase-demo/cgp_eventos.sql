-- Consigaz Performance (DEMONSTRAÇÃO, somente dados fictícios)
-- Registro de eventos compartilhado entre aparelhos + Realtime.
-- Remover depois: drop table public.cgp_eventos;

create table if not exists public.cgp_eventos (
  id bigint generated always as identity primary key,
  sala text not null default 'demo',
  tipo text not null check (char_length(tipo) <= 40),
  dados jsonb not null default '{}'::jsonb,
  autor text,
  origem text,
  criado_em timestamptz not null default now(),
  constraint cgp_eventos_tamanho check (pg_column_size(dados) < 20000)
);
create index if not exists cgp_eventos_sala_id on public.cgp_eventos (sala, id);

alter table public.cgp_eventos enable row level security;
create policy "cgp leitura demo" on public.cgp_eventos for select to anon, authenticated using (true);
create policy "cgp insercao demo" on public.cgp_eventos for insert to anon, authenticated with check (sala ~ '^[a-z0-9-]{1,30}$');

alter publication supabase_realtime add table public.cgp_eventos;
