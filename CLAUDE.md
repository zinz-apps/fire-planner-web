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
- `js/app/` — la schermata: `main.js` (mette insieme tutto), `inputs.js` (i dati e le liste),
  `scenarios-view.js` (scenari), `results.js` (esito, numeri, tabella, vista Monte Carlo), `chart.js`
  (grafico e ventaglio), `stress.js` + `stress-worker.js` (Monte Carlo calcolato in sottofondo),
  `report.js` (report: contenuto, Markdown, PDF), `wording.js` (frasi), `storage.js` (salvataggio sul
  dispositivo), `dom.js` (attrezzi e icone). Aspetto in `css/app.css` (in fondo: il report su carta).
- Guida (pulsante «?»): `js/app/guide.js`, testi in `js/i18n/guide.js` (solo web, tre lingue con le
  stesse chiavi). I numeri dell'esempio li calcola il motore vero all'apertura, non sono scritti a mano.
- `js/pro.js` — il cancello delle funzioni Pro (vedi sotto).
- Installabile e offline: `manifest.webmanifest`, `icons/` (disegnate da `swift tools/make-icons.swift`),
  `sw.js` (la copia dell'app sul dispositivo; **mai a mano**, lo scrive `python3 tools/make-offline.py`).
- `tests/` — il confronto con il Mac: `golden.json` (i risultati del Mac), `compare.js` (il confronto),
  `index.html` (la pagina «UGUALE / DIVERSO»), `report.html` (un report di prova: stampandola si vede il PDF).
- `tools/golden/` — fa produrre al calcolo vero del Mac i risultati dei piani di prova.

## Provare e controllare
- `tests/run.sh` → confronto veloce da terminale (usa il motore di Safari già presente su macOS).
- L'app: anteprima `fire-planner-web` → `http://localhost:8123/` (usa `tools/serve.py`, che vieta al
  browser di tenere copie vecchie). Telefono, stessa Wi-Fi: `python3 tools/serve.py 8124 --wifi`.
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
- **Solo web, per ora:** entrate extra e altro capitale hanno la spunta «Investi questi soldi» (campo
  `invest`). Spenta = Liquidità, identico al Mac. Accesa = l'importo entra nell'Investito e si tassano
  solo i guadagni successivi. Il Mac non ce l'ha: quando si aggiunge là (deciso: più avanti), usare lo
  stesso campo `invest` e far confrontare anche questi casi. Controlli in `tests/compare.js`
  (`checkInvestOption`). I suoi testi sono in `js/i18n/extra.js`.
- Monte Carlo: 1.000 casi, stesso «seme» finché non si preme Ricalcola.
- Confronto scenari: massimo 3 curve. Gli scenari si salvano col piano dentro (`{id, name, plan}`), non
  nella forma «impacchettata» del Mac: tra le due app non c'è scambio di file, per ora.
- PDF: nessuna libreria. `report.js` impagina il report in `#print-report` e apre la stampa del
  dispositivo, dove «Salva come PDF» crea il file (il nome viene dal titolo della pagina).
- Report: lo stress test ha una parte sua con frase, cinque righe e ventaglio (richiesta dell'utente;
  sul Mac sono solo cinque righe tra i gruppi).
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
- **Dopo qualsiasi modifica ai file dell'app e prima di pubblicare: `python3 tools/make-offline.py`.**
  Riscrive `sw.js` con l'elenco dei file e una «versione» calcolata dal contenuto; è la versione
  nuova che fa scaricare l'aggiornamento ai dispositivi. Se si dimentica, chi ha l'app installata
  resta alla vecchia. `tests/run.sh` avvisa se `sw.js` non è aggiornato.
- La copia offline si attiva solo su `https` (il sito vero). In locale non c'è, così le modifiche si
  vedono subito; per provarla: `http://localhost:8123/?offline` (poi cancellare i dati del sito).
- Icona: la fiamma è disegnata a mano; quella del Mac usa un simbolo Apple che non può uscire dalle
  piattaforme Apple.
- Niente deve allargare la pagina oltre lo schermo: su Android una barra in alto troppo larga ha
  spinto fuori la scheda «Risultati» e il menu lingua. Provare sempre a 360 e 320 px di larghezza, in
  inglese con lingua «Automatic (system)» (il testo più lungo). Sotto i 620 px la barra ha solo icone.
- Mai passare `condizione && elemento` direttamente a `replaceChildren`: se è falso scrive «false»
  sulla pagina. Usare `h(...)`, che lo scarta, o `.filter(Boolean)`.
- Nessuno script o file caricato da fuori, mai. L'unico link esterno è «Offrimi un caffè» (Ko-fi,
  `js/app/coffee.js`, con l'icona dell'app): in alto accanto al titolo; sul telefono scritta piccola su due righe, sotto i 350 px solo l'icona.
- Interfaccia "for dummies": pulita, comoda da computer e da telefono in verticale.

## Predisposizione Pro
Per il lancio è tutto gratis. Le funzioni avanzate (Monte Carlo, confronto scenari, export del report
in PDF e in Markdown) chiedono il permesso a `canUse("…")` in `js/pro.js`, che per ora risponde sempre
«sì». In futuro il codice di sblocco una tantum si mette lì e solo lì (le istruzioni sono nel file).
Una funzione Pro nuova deve passare da `canUse` prima di fare qualsiasi cosa.

## Pubblicazione
- Codice: `https://github.com/zinz-apps/fire-planner-web` (pubblico, ramo `main`).
- App: `https://zinz-apps.github.io/fire-planner-web/` (GitHub Pages, serve la cartella principale di
  `main`). Pubblico perché Pages gratis lo richiede; scelta dell'utente.
- Per pubblicare una modifica: `python3 tools/make-offline.py`, `tests/run.sh`, commit, push. Pages
  si ricostruisce da solo in circa un minuto; i dispositivi prendono la versione nuova alla riapertura.
- Push solo quando l'utente lo chiede.

## Non committare
`tools/golden/.build/`, `tools/golden/FIRECore` (collegamento all'app Mac), già in `.gitignore`.
Commit e push solo quando l'utente lo chiede.

## Stato attuale (20 dic 2026)
I 5 passi del piano sono fatti e l'app è pubblicata; l'utente l'ha provata su Android.
- Calcolo uguale al Mac (circa 53.400 valori confrontati da `tests/run.sh`), schermata base, liste
  (fasi, pensioni, extra, altro capitale), scenari con confronto, Monte Carlo, export PDF e Markdown,
  cancello Pro, installabile e offline.
- Aggiunte dopo: link «Offrimi un caffè» accanto al titolo; Guida in sei parti con esempio pratico
  (fatta, provata solo nell'anteprima, **non ancora salvata né pubblicata**).
- Diverso dal Mac, da portare là: spunta «Investi questi soldi», sezione Monte Carlo nel report, Guida.
- Mai provati su dispositivi veri: installazione e uso offline su iPhone, stampa/PDF e condivisione
  del Markdown sul telefono, Monte Carlo su un telefono lento.
- Idee rimaste fuori: PDF con un tocco invece della stampa, dominio proprio, sblocco Pro a pagamento.
- In arrivo, in un altro progetto: app Android nativa (`/Users/zinz/Dev/fire-planner-android`) con
  AdMob e acquisto Pro; userà `tests/golden.json` di questo progetto per il confronto dei calcoli.
