# AVANTGARDET.md

Webbplats för Avantgardet, det kollektiva kontoret på Norra Hamngatan 14 (och Miss Prym på Norra Hamngatan 6) i Göteborg.

- Publik del: kontorsrum och flexplatser, det som ingår, husets event (från missprym.tech/event), historik, bilder, film och planritning, intresseanmälan.
- Inloggning för hyresgäster: event, erbjudanden, husinfo och anslagstavla. **Prototyp:** inloggningen sker i webbläsaren (valfri e-post, koden `NH14`) och skyddar ingenting på riktigt.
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

## Att göra

- Pris för flexplats
- Mottagare för intresseanmälan (formuläret skickar inget i dag)
- Riktigt innehåll för erbjudanden och anslagstavla i portalen
- Riktig inloggning (kräver backend, t.ex. Supabase, Netlify Identity eller liknande)
