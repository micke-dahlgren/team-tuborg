# Team Tuborg – Bedömningssport

Resultattavla för sex kompisar. Vanlig HTML, CSS och JavaScript utan byggsteg.

- `docs/` är själva sidan och publiceras med GitHub Pages.
- `docs/data.js` sköter inloggning, resultat och bilder i Supabase (projekt `team-tuborg`).
- `databas/` innehåller tabeller och åtkomstregler.
- `art/rita.py` ritar illustrationerna (kräver Chrome samt numpy, scipy och pillow).
- `.github/workflows/vaken.yml` hindrar att gratisdatabasen pausas.

## Inloggning

Alla delar kontot `ganget@example.com`. Lösenordet är den gemensamma koden och ligger bara i Supabase.
Lägg till eller byt den under Authentication → Users.

## Prova lokalt

`node test/server.js` startar sidan på http://localhost:4818 med exempeldata i minnet. Koden är `prova-lokalt`.

## Byta medaljongens mittbild

Ersätt `docs/img/medaljong.webp` med en kvadratisk bild.

Ringtexterna är avsiktligt nonsens. Rätta dem inte.
