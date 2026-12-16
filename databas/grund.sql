create schema if not exists privat;
revoke all on schema privat from public, anon;
grant usage on schema privat to authenticated;

-- Gänget delar ett konto. Bara det kontot kommer åt något.
create function privat.ar_ganget() returns boolean language sql stable set search_path = '' as
$$ select coalesce((select auth.jwt() ->> 'email') = 'ganget@example.com', false) $$;
revoke all on function privat.ar_ganget() from public, anon;
grant execute on function privat.ar_ganget() to authenticated;

create function privat.giltiga_poang(p jsonb) returns boolean language sql immutable set search_path = '' as
$$ select jsonb_typeof(p) = 'object' and p <> '{}'::jsonb and not exists (
  select 1 from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) e
  where e.key not in ('Micke','Petter','Arvid','David','Nils','Johannes') or jsonb_typeof(e.value) <> 'number') $$;
grant execute on function privat.giltiga_poang(jsonb) to authenticated;

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  num integer not null unique,
  rule text not null default 'placering' check (rule in ('placering','poang','vinster')),
  created_at timestamptz not null default now()
);
create table public.events (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 80),
  date date not null,
  planner text not null check (planner in ('Micke','Petter','Arvid','David','Nils','Johannes')),
  descr text not null default '' check (char_length(descr) <= 1000),
  scores jsonb not null check (privat.giltiga_poang(scores)),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_season_id_idx on public.events(season_id);

alter table public.seasons enable row level security;
alter table public.events enable row level security;
revoke all on public.seasons, public.events from anon;
grant select, insert, update, delete on public.seasons, public.events to authenticated;
create policy ganget on public.seasons for all to authenticated using ((select privat.ar_ganget())) with check ((select privat.ar_ganget()));
create policy ganget on public.events for all to authenticated using ((select privat.ar_ganget())) with check ((select privat.ar_ganget()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bilder', 'bilder', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/gif']);
create policy ganget_bilder on storage.objects for all to authenticated
  using (bucket_id = 'bilder' and (select privat.ar_ganget())) with check (bucket_id = 'bilder' and (select privat.ar_ganget()));

-- Ofarligt anrop som håller gratisprojektet vaket
create function public.vaken() returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke all on function public.vaken() from public;
grant execute on function public.vaken() to anon, authenticated;
