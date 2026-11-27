-- =====================================================================
-- Calendário: "Todo ano" e a ligação com o Calendário do iPhone
--
-- Rode este arquivo no SQL Editor do Supabase (Database > SQL Editor >
-- New query > cole > Run). É idempotente: rodar duas vezes não faz mal.
-- =====================================================================

-- 1. "Todo ano" no Repete do evento.
--
-- A regra do banco só aceitava semana, 15 dias e mês: sem isto, salvar um
-- evento anual voltaria erro. Troca a regra inteira por uma com 'yearly'.
alter table public.events
  add column if not exists recurrence text not null default 'none';

alter table public.events drop constraint if exists events_recurrence_check;
alter table public.events
  add constraint events_recurrence_check
  check (recurrence in ('none', 'weekly', 'biweekly', 'monthly', 'yearly'));


-- 2. O link que o iPhone assina (Morning Brief -> Calendário do iPhone).
--
-- Um por pessoa. O banco guarda só a impressão digital (SHA-256) do link,
-- como nas chaves do Claude: quem ler a tabela não consegue assinar nada.
-- Gerar outro troca a linha, e o link antigo para de funcionar na hora.
--
-- Criar é pelo servidor (rota /api/agenda-link), por isso não há política de
-- inserção nem de alteração. Ver e desligar é pelo navegador, com o RLS.
create table if not exists public.agenda_links (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  prefixo   text not null,
  hash      text not null unique,
  criado_em timestamptz not null default now(),
  lido_em   timestamptz
);

alter table public.agenda_links enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where tablename = 'agenda_links' and policyname = 'agenda_links_ver'
  ) then
    create policy agenda_links_ver on public.agenda_links
      for select using (auth.uid() = user_id);
  end if;
  if not exists (
    select 1 from pg_policies
     where tablename = 'agenda_links' and policyname = 'agenda_links_desligar'
  ) then
    create policy agenda_links_desligar on public.agenda_links
      for delete using (auth.uid() = user_id);
  end if;
end $$;


-- 3. Calendários de fora que o app mostra (Calendário do iPhone -> Morning Brief).
--
-- O endereço é o "Calendário Público" do iCloud (ou o link secreto do
-- Google). O servidor lê esse endereço e mostra os eventos, só para ver: o
-- app nunca escreve nele.
create table if not exists public.calendarios_externos (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome      text not null check (char_length(nome) between 1 and 60),
  url       text not null check (char_length(url) between 10 and 2000),
  criado_em timestamptz not null default now()
);

create index if not exists calendarios_externos_da_pessoa
  on public.calendarios_externos (user_id);

alter table public.calendarios_externos enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where tablename = 'calendarios_externos' and policyname = 'calendarios_externos_dono'
  ) then
    create policy calendarios_externos_dono on public.calendarios_externos
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;
