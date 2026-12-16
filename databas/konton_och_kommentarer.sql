-- Ett konto per person. Raden skapas av funktionen ga-med och försvinner om kontot tas bort,
-- så att samma person kan skapa ett nytt.
create table public.medlemmar (
  namn text primary key check (namn in ('Micke','Petter','Arvid','David','Nils','Johannes')),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.medlemmar enable row level security;
revoke all on public.medlemmar from anon, authenticated;
grant select on public.medlemmar to authenticated;
grant select, insert on public.medlemmar to service_role;
create policy egen_rad on public.medlemmar for select to authenticated using (user_id = (select auth.uid()));

create function privat.jag() returns text language sql stable set search_path = '' as
$$ select namn from public.medlemmar where user_id = (select auth.uid()) $$;
revoke all on function privat.jag() from public, anon;
grant execute on function privat.jag() to authenticated;

-- Det delade kontot ganget@example.com håller bara koden man anger när man skapar konto.
-- Det kommer åt sidan till och med 17 december 2026, så att öppna flikar hinner laddas om.
create or replace function privat.ar_ganget() returns boolean language sql stable set search_path = '' as
$$ select (select privat.jag()) is not null
  or coalesce((select auth.jwt() ->> 'email') = 'ganget@example.com' and now() < timestamptz '2026-12-18 00:00+01', false) $$;

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  author text not null default privat.jag() check (author in ('Micke','Petter','Arvid','David','Nils','Johannes')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_event_id_idx on public.comments(event_id);
alter table public.comments enable row level security;
revoke all on public.comments from anon, authenticated;
grant select, delete on public.comments to authenticated;
grant insert (event_id, body) on public.comments to authenticated;
create policy las on public.comments for select to authenticated using ((select privat.ar_ganget()));
create policy skriv on public.comments for insert to authenticated with check (author = (select privat.jag()));
create policy ta_bort_egen on public.comments for delete to authenticated using (author = (select privat.jag()));
