-- Körd efter grund.sql: aktiviteter där lägst resultat vinner, t.ex. golf
alter table public.events add column lagst_vinner boolean not null default false;
