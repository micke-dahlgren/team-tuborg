# Team Tuborg – Bedömningssport

Resultattavla för sex kompisar. Vanlig HTML, CSS och JavaScript utan byggsteg.

- `docs/` är själva sidan och publiceras med GitHub Pages.
- `docs/data.js` sköter inloggning, resultat och bilder i Supabase (projekt `team-tuborg`).
- `databas/` innehåller tabeller och åtkomstregler.
- `art/rita.py` ritar illustrationerna (kräver Chrome samt numpy, scipy och pillow).
- `.github/workflows/vaken.yml` hindrar att gratisdatabasen pausas.

## Inloggning

Var och en skapar sitt konto på sidan med namn, mejl, eget lösenord och gängets kod. Varje namn kan bara ha ett konto.

- Gängets kod är lösenordet på kontot `ganget@example.com` i Supabase. Det kontot används bara för koden.
- Har någon glömt sitt lösenord: ta bort personens konto under Authentication → Users, så kan hen skapa ett nytt. Kommentarerna blir kvar.
- `databas/ga-med/` är Edge Function-en som skapar kontona.

## Prova lokalt

`node test/server.js` startar sidan på http://localhost:4818 med exempeldata i minnet. Skapa ett konto med koden `prova-lokalt`.

## Byta medaljongens mittbild

Ersätt `docs/img/medaljong.webp` med en kvadratisk bild.

Ringtexterna är avsiktligt nonsens. Rätta dem inte.
