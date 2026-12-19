# FIRE Planner Web

Versione web installabile (PWA) dell'app macOS FIRE Planner: funziona nel browser su PC/Mac e si
installa come app su Android e iPhone, anche offline. Tutto resta sul dispositivo: nessun login,
nessun server, nessun dato inviato.

## Come lavorare con l'utente
- Parla sempre in italiano semplice, senza termini tecnici.
- Prima di scrivere codice: un breve piano a passi con le scelte da confermare, un passo alla volta.
- Ogni passo viene provato dall'utente (computer e telefono in verticale) prima del successivo.
- Commit e push solo quando l'utente lo chiede.

## Da dove viene
L'app Mac finita è in `/Users/zinz/Dev/FIRE APP` (GitHub `zinz-apps/fire-planner`). È il riferimento:
- `Sources/FIRECore/` — il calcolo da ricopiare fedelmente (`Simulator`, `MonteCarlo`, `MarketPhase`,
  `CashFlows`, `Scenarios`, `Money`, `YearMonth`, `Plan`).
- `Localization/Localizable.xcstrings` — i testi in inglese, italiano e spagnolo (172 voci).
- Il suo `CLAUDE.md` — regole e decisioni già prese con l'utente.

## Com'è fatta
File semplici: niente da installare, niente da "costruire".
- `js/core/` — il calcolo, senza schermate, copia fedele di `FIRECore`: `plan.js` (i dati inseriti),
  `simulator.js` (mese per mese), `montecarlo.js`, `phases.js`, `cashflows.js`, `money.js`
  (numeri ↔ testo), `yearmonth.js` (mesi e loro nomi), `formats.js` (lingua e Paese dei formati).
  Un piano è un oggetto semplice con gli stessi campi che salva l'app Mac.
- `js/i18n/` — le lingue: `strings.js` (copiato dal catalogo Mac con `python3 tools/strings.py`, mai a
  mano), `extra.js` (i pochissimi testi che servono solo al web, es. i nomi delle due schede),
  `lang.js` (lingua scelta e funzione `L("testo inglese", valori…)`).
- `js/app/` — la schermata: `main.js` (mette insieme tutto), `inputs.js` (i dati), `results.js`
  (esito, tre numeri, tabella), `chart.js` (grafico), `wording.js` (frasi di esito), `storage.js`
  (salvataggio sul dispositivo), `dom.js` (attrezzi e icone). Aspetto in `css/app.css`.
- `tests/` — il confronto con il Mac: `golden.json` (i risultati del Mac), `compare.js` (il confronto),
  `index.html` (la pagina «UGUALE / DIVERSO»).
- `tools/golden/` — fa produrre al calcolo vero del Mac i risultati dei piani di prova.

## Provare e controllare
- `tests/run.sh` → confronto veloce da terminale (usa il motore di Safari già presente su macOS).
- L'app: anteprima `fire-planner-web` → `http://localhost:8123/`. Sul telefono (stessa Wi-Fi):
  `python3 -m http.server 8124` nella cartella del progetto, poi `http://<indirizzo del Mac>:8124`.
- Pagina di prova: avviare l'anteprima `fire-planner-web` (`.claude/launch.json`, porta 8123) e
  aprire `http://localhost:8123/tests/`. Serve un piccolo server: aprendo il file con doppio clic non parte.
- `tools/golden/make.sh` → rigenera `tests/golden.json` dall'app Mac. Da rilanciare se il calcolo del
  Mac cambia o se si aggiunge un piano di prova (in `tools/golden/Sources/Golden/main.swift`).

## Regole da non dimenticare
- **Stessi risultati dell'app Mac.** Ogni modifica al calcolo va confrontata con i numeri prodotti
  dall'app Mac (stessi piani di prova, stessi risultati). Se il calcolo cambia sul Mac, va cambiato anche qui.
- Tutti gli importi sono in soldi di oggi; il calcolo è in termini reali. L'inflazione conta solo per le tasse.
- Il Cash si consuma per primo e rende 0% reale. Il risparmio mensile va tutto in Investito.
- Tasse: nessun costo di carico. Il valore di Investito oggi è il punto di partenza; si tassano solo
  i guadagni da oggi in poi.
- Fasi di mercato: la % sostituisce il rendimento di base (non si somma); quelle sovrapposte o con
  date invertite restano in lista con un avviso ma il calcolo le ignora. Nel Monte Carlo non contano.
- Pensioni, entrate extra e altro capitale entrano nel Cash; le spese extra escono come la spesa normale.
- Monte Carlo: 1.000 casi, stesso «seme» finché non si preme Ricalcola.
- Confronto scenari: massimo 3 curve.
- I dati salvati hanno la stessa forma di quelli dell'app Mac; un campo nuovo ha sempre un valore di
  default, così i dati già salvati non si perdono.
- Lingue: inglese di riserva, italiano e spagnolo. I testi vengono dal catalogo dell'app Mac, non si
  riscrivono a mano. Numeri e mesi sempre dalle funzioni di formato, mai scritti a mano.
- Formati: inglese, italiano e spagnolo «di casa» (en_US, it_IT, es_ES) sono uguali al Mac. Per altre
  combinazioni lingua/Paese ogni browser segue le sue tabelle (es. «Sep»/«Sept»): differenze solo di
  scrittura. Caso noto: italiano scelto su un dispositivo impostato sugli USA → il Mac scrive
  «1,234.5 €», il browser «1.234,5 €».
- Il «seme» del Monte Carlo può essere un numero enorme: passarlo come testo, non come numero.
- Schermata: sotto i 900 px una colonna con due schede in basso («I tuoi dati», «Risultati») e in cima
  ai dati la riga di esito sempre visibile; sopra, due colonne come sul Mac. Ogni modifica passa da
  `app.change()` (salva e ridisegna). I campi non si ricostruiscono mentre si scrive: `sync()`.
- Interfaccia "for dummies": pulita, comoda da computer e da telefono in verticale.

## Predisposizione Pro
Per il lancio è tutto gratis. Le funzioni avanzate (Monte Carlo, confronto scenari, export del report
in PDF e in Markdown) chiedono il permesso in un unico punto del codice, che per ora risponde sempre «sì». In futuro lì si
metterà un codice di sblocco una tantum, senza toccare il resto.

## Pubblicazione
Alla fine tutto va su GitHub: `https://github.com/zinz-apps/fire-planner-web.git`.

## Non committare
`tools/golden/.build/`, `tools/golden/FIRECore` (collegamento all'app Mac), già in `.gitignore`.
Repository git solo locale (ramo `main`), niente ancora su GitHub. Commit e push solo quando l'utente lo chiede.

## Stato attuale (19 dic 2026)
Piano in 5 passi, uno alla volta, ognuno provato dall'utente prima del successivo.
1. **Fatto e salvato (commit):** il calcolo, uguale al Mac. 10 piani di prova, 7 stress test,
   9 combinazioni lingua/Paese: circa 49.600 valori confrontati. Calcoli uguali sia nel motore di
   Safari sia in quello di Chrome (differenze solo dalla tredicesima cifra in poi). In Chrome due
   combinazioni di formato (en_GB, en_IT) sono «QUASI»: tabelle del browser, non errori nostri.
   Stress test da 1.000 casi in circa un decimo di secondo sul Mac.
   Non ancora ricopiato: `Scenarios` (arriva col passo 4).
2. **Fatto, da provare dall'utente (computer e telefono):** schermata base. Dati (nascita, stop,
   età finale, Investito, Cash, risparmi, spese, cambio di spesa più avanti, cursori, valuta), riga
   di esito, tre numeri chiave, grafico (dito o mouse per leggere un mese), tabella anno per anno,
   3 lingue + automatica, «Torna all'esempio» con conferma, salvataggio automatico, chiaro/scuro.
   Il grafico disegna già fasce delle fasi e segni degli eventi (serviranno al passo 3).
   Provato solo nell'anteprima (Chrome); non ancora su un telefono vero né su Safari.
3. Da fare: fasi di mercato, pensioni, extra, altro capitale, cambio di spesa.
4. Da fare: scenari e confronto, Monte Carlo, export PDF e Markdown, predisposizione Pro.
5. Da fare: installabile e offline, poi pubblicazione su GitHub (decidere dove ospitarla).
