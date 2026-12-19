# AVANTGARDET.md

Webbplats för Avantgardet, det kollektiva kontoret på Norra Hamngatan 14 i Göteborg.

- Publik del: kontorsrum och flexplatser, det som ingår, husets event (från missprym.tech/event), historik, bilder, film och planritning, intresseanmälan.
- Inloggning för hyresgäster: event, erbjudanden, husinfo och anslagstavla. Man loggar in med husets gemensamma lösenord (inga konton). Lösenordet finns inte i koden: erbjudanden, husinfo och anslagstavla ligger krypterade (AES-GCM, nyckel via PBKDF2) och låses upp i webbläsaren. Event är publika ändå. Byter man lösenord eller innehåll måste innehållet krypteras om.
- Design efter [humans](https://github.com/ChristerHolgerssonMissPrym/humans) (MISSPRYM.md): Bricolage Grotesque, Instrument Serif, Cutive Mono.

## Live

Sajten är publicerad på GitHub Pages: https://christerholgerssonmissprym.github.io/avantgardet/

## Filer

- `index.html` – hela sajten (HTML, CSS och JS i en fil, inget byggsteg)
- `img/` – bilder och film från kontorserbjudandet

## Kör lokalt

```sh
python3 -m http.server 8000
```

## Publicera

GitHub → Settings → Pages → "Deploy from a branch" → `main` / root.

## Intresseanmälan

Formuläret på den publika sidan skickar till `api/intresse`, som mejlar anmälan till assistant@missprym.com via Microsoft Graph (svar går direkt till den som anmälde). Det kräver i Azure Static Web Apps:

- `INTRESSE_FROM`: brevlådan som mejlet skickas från (i samma tenant som Graph-appen)
- applikationsbehörigheten `Mail.Send` för Graph-appen
- valfritt `INTRESSE_TO` för att byta mottagare

Om utskicket misslyckas visar sidan en mejllänk till assistant@missprym.com med anmälan ifylld.

## Att göra

- Pris för flexplats
- Riktigt innehåll för erbjudanden och anslagstavla i portalen
- Riktig inloggning (kräver backend, t.ex. Supabase, Netlify Identity eller liknande)
