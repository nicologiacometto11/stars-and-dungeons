# Stars & Dungeons

Web app companion per un GDR da tavolo. Ogni giocatore ha un account e una scheda personaggio che resta salvata e si aggiorna a ogni sessione. Il Master ha una vista dedicata per gestire il Tavolo. Funziona dal browser e si può installare sul telefono.

## Cosa c'è

| Sezione | Cosa si fa |
| --- | --- |
| Scheda | Riserve, categorie, bonus, abilità, foto del personaggio |
| Zodiaco | Punti Rango sulle 12 costellazioni e abilità sbloccate |
| Oggetti | Inventario, equipaggiamento e Negozio |
| Bestiario | Mostri incontrati, studiabili con Sybil, divisi per ambiente |
| Craft e Ricevi | Forgiare armi, segnare bottino, Aureos e oggetti ricevuti |
| Tavolo | Partita condivisa: compagni, turni, richieste del Master, mostri in campo |

Stack: React 18, Vite 5, Supabase (login, database, Realtime).

## Avvio in locale

```bash
npm install
npm run dev      # http://localhost:5173
```

Senza configurare Supabase l'app parte in **modalità locale**: la scheda è salvata nel browser e il Tavolo non è disponibile.

## Configurare Supabase

1. Crea un progetto su https://supabase.com
2. Nel SQL Editor esegui, in quest'ordine: `supabase/schema.sql`, `tavolo.sql`, `tavolo2.sql` … `tavolo9.sql`, `keepalive.sql`
3. Authentication → Providers → Email: attivo (per i test puoi disattivare "Confirm email")
4. Copia `.env.example` in `.env` e inserisci Project URL e anon key (Project Settings → API)

Ogni giocatore modifica solo la propria scheda (Row Level Security). Il Master legge le schede dei giocatori al tavolo senza poterle modificare.

Il Master si nomina a mano, dopo che si è registrato:

```sql
insert into public.masters (user_id) select id from auth.users where email = 'email-del-master';
```

## Pubblicazione

Ogni push su `main` pubblica il sito su **GitHub Pages** (`.github/workflows/deploy.yml`). Servono i due secret del repository `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

## Controlli prima di un push

```bash
npm run verifica          # calcoli e schermate
npm run build
```

Test nel browser (Playwright, in modalità locale, senza Tavolo e Master):

```bash
cd e2e
npm install && npx playwright install chromium   # solo la prima volta
npx playwright test
```

## Manutenzione

- **Supabase in pausa.** Il piano gratuito ferma il progetto dopo un periodo di inattività. Un controllo automatico (`keepalive.yml`, lunedì e giovedì) prova a tenerlo sveglio, ma non sempre basta. Se il workflow fallisce, controlla la dashboard di Supabase e premi **Restore project**: i dati restano (entro 90 giorni).
- **Backup.** Il piano gratuito non ne fa di automatici: ogni giocatore esporta la propria scheda (l'app lo ricorda ogni 30 giorni).
- **Workflow programmati.** `attivita-mensile.yml` fa un commit il 1° del mese per evitare che GitHub li disattivi. Prima di lavorare in locale fai `git pull`.

## Dove si modificano i dati di gioco

| File | Contenuto |
| --- | --- |
| `src/data/zodiac.js` | Segni, soglie, abilità |
| `src/data/items.js` | Armi e oggetti (prezzi, requisiti, bonus) |
| `src/data/craft.js` | Materiali e ricette |
| `src/data/monsters.js` | Bestiario, una riga per mostro |
| `src/data/ambienti.json` | Mappe e immagini dei luoghi |

Immagini (l'id è il nome in minuscolo con i trattini):

- mostri: `public/images/monsters/<id>.webp`
- armi e oggetti: `public/images/oggetti/<id>.webp`, con l'id elencato in `src/data/immagini-oggetti.json`
- mappe e luoghi: `public/images/ambienti/<ambiente>/`

Tutti i calcoli stanno in `src/lib/rules.js`: nella scheda si salva solo lo stato di base, il resto si ricalcola.
