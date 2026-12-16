-- Körd efter grund.sql: aktiviteter där lägst resultat vinner, t.ex. golf
alter table public.events add column lagst_vinner boolean not null default false;
-- Används inte längre: sidan sparar placeringen som 6, 5, 4, 3, 2, 1 i scores och sätter alltid false här
