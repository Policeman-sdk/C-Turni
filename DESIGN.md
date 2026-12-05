# C-TURNI · DESIGN SYSTEM "FLUID BENTO TECH" (v3.0)
> **Linguaggio Visivo Istituzionale ad Alta Densità (Linear / Scrolltide / Vercel)**  
> *Riferimento Operativo:* Integrazione 1:1 su DOM completo di index.html (v4.2).

---

## 1. Architettura Visiva a 4 Livelli

### L0 — Sfondi SVG Dinamici (Fluid GPU Atmospheres)
Il fondo non è statico né piatto: un layer fisso (`position: fixed; inset: 0; z-index: -1; pointer-events: none`) ospita un SVG vettoriale con mesh gradient fluido a 3 o 4 stop cromatici arricchito da una texture noise a bassa opacità (`3-5%`) e micro-simboli istituzionali in filigrana vettoriale (`opacity: 0.04-0.07`):
- **Carabinieri (Default Dark):** Nero asfalto (`#070a0e`) sfumato verso il blu notte e rosso brunito, con filigrana geometrica della Fiamma dell'Arma a bagliore d'oro ambrato.
- **Forestale Dark:** Sottobosco verde pino profondo (`#080d09`), salvia scuro e muschio con accento smeraldo vivo.
- **Arma / Notte:** Zaffiro profondo, indaco e cobalto operativo con micro-griglie tattiche.
- **Rosa Dark:** Porpora notturno e magenta brunito con bagliore fluido caldo.
- **Varianti Giorno (Light):** Canvas satinato chiaro ad alto contrasto con aurore pastello ed hairline scure al posto dei riflessi.

### L1 & L2 — Bento Grid & Glass Panels
- **Bordi:** Sempre `1px solid var(--border-subtle)` (es. `rgba(255, 255, 255, 0.07)` sui dark).
- **Hairline Superiore (Luce):** `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08)`.
- **Raggi di Curvatura:** Serrati e tecnici: `10px` per chip e badge, `12px` per input e celle, `14px` per widget e card standard, massimo `16px` per Hero Card e modali.
- **Superfici:** Vetro scuro fumé satinato ad alta opacità (`rgba(13, 18, 25, 0.78)`) con `backdrop-filter: blur(16px)` dove non interferisce con lo scroll.

### L3 — Floating Action Sheet & Modali
- **Pillola di Navigazione:** Flottante a 24px di raggio, centrata (`max-width: 460px`), trasparenza azzerata sui contenitori padre per eliminare qualsiasi riquadro bianco[cite: 9, 11].
- **FAB Centrale (+):** Sfera/squircle 48x48px con gradiente d'accento che al tocco espande l'Action Sheet senza "X" rozze[cite: 9, 11].
- **Modali a Comparsa:** Bottom sheet fluidi con angoli arrotondati, maniglia di trascinamento magnetica e drag-to-dismiss.

---

## 2. Token di Stile e Palette

```css
:root {
  --radius-xs: 6px;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-pill: 9999px;

  --border-subtle: rgba(255, 255, 255, 0.07);
  --border-prominent: rgba(255, 255, 255, 0.14);
  --border-glow: rgba(200, 169, 110, 0.35);

  --shadow-bento: 0 2px 8px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.3);
  --hairline-top: inset 0 1px 0 rgba(255, 255, 255, 0.09);

  --font-mono: "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
}

```

---

## 3. Implementazione della Sandbox (v3.0 "Fluid Bento Tech")

Il Design System è applicato **sul DOM reale di `index.html`**: nessuna schermata
ridotta, nessun blocco omesso. La sandbox è una copia 1:1 dell'interfaccia che
gira **100% offline** (nessuna richiesta di rete, nessun SDK Firebase).

| File | Ruolo | Contenuto |
|---|---|---|
| `test-index.html` | Scheletro DOM 1:1 | head di produzione offlinizzato (`test-style.css`, nessuna CDN), nuovo layer `#nf-bg` (L0), **tutto** il markup di `index.html` (splash, auth, 9 pagine, 30 modali, widget, drawer, FAB sheet), script inline di produzione (FAB + day-sheet), dock di collaudo, `Game/carabiniere-runner.js` (locale), `test-auth.js`, `test-app.js` |
| `test-style.css` | Base 1:1 + override | `style.css` di produzione **verbatim** (6408 righe, zero URL esterni) + **§19 Fluid Bento Tech v3.0** |
| `test-app.js` | Motore offline + adattatore DOM | §0 contesto e utility · §1 dati dimostrativi · §2 shell (toast, modali, nav) · §3 dashboard · §4 calendario/sheet/WhatsApp · §5 agenda, to-do, alert, notifiche · §6 reparto, straordinari, salvadanaio, studio · §7 impostazioni, tesserino, tema · §8 picker e modali operativi · §9 membri, comando, registrazione · §10 autostub, self-test, boot |
| `test-auth.js` | Accesso offline | 5 profili dimostrativi, `AuthModule`/`BiometricModule` compatibili con gli `onclick` di produzione, sessione simulata, selettore "Accesso rapido dimostrativo" |

### 3.1 Livello di override §19 (in coda a `test-style.css`)

- **19.1 Token**: `--radius-bento:14px`, `--radius-lg:16px`, `--radius-md:12px`,
  `--radius-chip:10px`, `--radius-pill:9999px`, `--border-subtle`,
  `--hairline-top`, `--shadow-bento`, `--glass:rgba(13,18,25,.78)`, `--font-mono`.
- **19.2 L0 Fluid Atmosphere**: `#nf-bg` SVG fisso (`z-index:-1`), 4 mesh
  gradient, texture `feTurbulence` al 4,5%, filigrana vettoriale per tema
  (Fiamma / foglia / costellazioni / griglia tattica) e deriva in solo `transform`.
- **19.3–19.8 Superfici**: bordo 1px + hairline interna + raggio 14px per card e
  widget, 16px per hero e modali, 12px per gli input, 10px per chip e badge;
  vetro fumé con `backdrop-filter: blur(16px)`.
- **19.4 Pillola di navigazione**: barra trasparente (nessun riquadro bianco) e
  pillola `.bn-items` da 24px, `max-width:460px`, centrata; FAB 48×48 con raggio
  16px e gradiente d'accento.
- **19.6 Tesserino digitale**: tessera d'identificazione in vetro scuro satinato,
  effigie del grado da PNG locale, matricola in cifre monospazio, timbro del
  Comando in filigrana ruotata.
- **19.14–19.17**: correzione di specificità per nav/FAB (`style.css` usa
  `!important` con selettori rinforzati), vetro sui widget, effigie dei gradi,
  contrasto delle varianti giorno.

### 3.2 Registro della replica DOM (nessuna omissione)

- **Pagine (9 blocchi `.pag`)**: `#pag-dash`, `#pag-cal`, `#pag-ag`, `#pag-rep`,
  `#pag-imp`, `#pag-turni`, `#pag-pers`, `#pag-membri`, `#pag-comando`.
- **Modali (30)**: `m-turno`, `m-mod-turno`, `m-straord`, `m-chiusura-straord`,
  `m-time-picker`, `m-datepicker`, `m-pers-picker`, `m-grado-picker`, `m-bacheca`,
  `m-cambio-turno`, `m-todo`, `m-agenda`, `m-scadenza`, `m-alert`, `m-persona`,
  `m-profilo`, `m-tema`, `m-avatar-editor`, `m-anno-lic`, `m-turni-custom`,
  `m-privacy`, `m-termini`, `m-guida`, `m-novita`, `m-giorno`, `m-confirm`,
  `m-rapido`, `m-fogli`, `m-egg`, `m-pwa-install`.
- **Pulsantiera sigle** (`#m-turno`): `M P N R ML PL RR 2 L 104 937 OBBM OBBP
  LICSTU PSTUDIO ESAME LS FEST C PER REC` (21 sigle dal markup reale) più
  periodo Dal/Al con frequenza, anteprima multi-turno e selezione giorni.
- **Straordinari**: stepper ore, pillole minuti `00/15/30/45`, 4 categorie,
  chiusura mese ("tutto a pagamento / tutto a recupero"), salvadanaio ore.
- **Minigioco**: `#widget-dino-dash` monta realmente `Game/carabiniere-runner.js`
  tramite `window.initDinoGame()` con sprite e fondali locali → funziona offline.
- **Drawer notifiche** (`#notif-drawer`) con 5 tab e stato letto/non letto;
  **FAB sheet** (`#sheet-fab`) con le 5 azioni reali e drag-to-dismiss.

### 3.3 Cablatura offline (zero errori, zero rete)

- **Login dimostrativo**: 5 profili con effigie reale (password `demo`), sessione
  simulata in `localStorage`, pulsanti biometrici simulati.
- **Stub di sicurezza**: al boot vengono censiti gli handler del markup; quelli
  non implementati diventano no-op loggate → **nessun ReferenceError** sui 410
  attributi `on*` del DOM di produzione.
- **Auto-diagnostica**: dock `#nf-qa-dock` con parametri URL `?qa`, `?deep`,
  `?login=<profilo>` e self-test che verifica struttura, navigazione, modali,
  calendario, sheet del giorno, condivisione WhatsApp, notifiche, widget,
  straordinari, tesserino, picker e integrità della sandbox.

### 3.4 Esito dei collaudi (Chrome headless, protocollo `file://`)

| Contesto | Self-test | Errori JS | Risorse esterne |
|---|---|---|---|
| Mobile 412×915 | **93 / 93** | 0 | 0 |
| Desktop 1280×860 | **93 / 93** | 0 | 0 |
| Reduce-motion | animazioni L0 disattivate | 0 | 0 |

Misure rilevate a runtime: pillola nav 24px / 460px / `blur(16px)` · FAB 48×48
raggio 16px · widget 14px + `rgba(13,18,25,.78)` + blur 16px · hero e modali
16px · input 12px · chip 10px · `#nf-bg` fisso con 4 mesh e filigrana per tema ·
tesserino con matricola `CC-102931` in monospazio · nessun overflow orizzontale
(`scrollWidth === innerWidth`).

### 3.5 Evidenze e punti aperti

- **Evidenze**: `test-shots/v3/` — `login`, `home`, `cal`, `sheet`, `notif`,
  `tess`, `light`, `rep`, `desktop`.
- **Punti aperti dichiarati**: la logica di business di `app.js` (15 575 righe,
  143 chiamate Firebase) non viene eseguita: la sandbox implementa i flussi a
  livello di interfaccia con dati dimostrativi, restando offline. L'integrazione
  in produzione di §19 resta **deferred** finché non viene approvata.

### 3.6 Rifinitura UI v3.1 — sfondi per tema, pop-up giorno, tesserino unificato

Nessuna modifica ai file di produzione (index.html / style.css / app.js
invariati: 205,1 / 231,1 / 748,4 KB).

**1 · Zero riferimenti geografici.** Rimosse tutte le occorrenze del toponimo di
reparto da `test-index.html`, `test-app.js`, `test-auth.js` (2 + 3 + 18) e gli ID
`STZ-VARAZZE-01` → `STZ-CC-01`. Diciture generiche: «Stazione CC Centro»,
«Comando Stazione», «Caserma Roma», timbro «COMANDO CARABINIERI · REPVBBLICA
ITALIANA». In registrazione l'ID reparto deriva dalla sede digitata (vuota →
`STZ-CC-01`). Un self-test verifica che il DOM non contenga il toponimo.

**2 · Sfondi SVG per tema** — 9 file in `assets/bg/` (1,4–1,5 KB ciascuno):
`viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice"`, artwork ad alta
risoluzione (1536 px) dentro `<image href=... width="100%" height="100%">`,
vignettatura radiale e layer noise `feTurbulence` + `mix-blend-mode:overlay`.

| `data-theme` | file SVG | artwork di riferimento |
|---|---|---|
| `carabinieri` / `carabinieri-dark` | `bg-carabinieri-dark.svg` | `bg-carabinieri-dark.png` |
| `carabinieri-light` | `bg-carabinieri-light.svg` | `bg-carabinieri-light.png` |
| `forestale` / `forestale-dark` | `bg-forestale-dark.svg` | `bg-forestale-dark.png` |
| `forestale-light` | `bg-forestale-light.svg` | `bg-forestale-light.png` |
| `arma` / `arma-dark` | `bg-arma-dark.svg` | *alias* di `bg-carabinieri-dark.png` |
| `rosa` / `rosa-dark` | `bg-rosa-dark.svg` | `bg-rosa-dark.png` |
| `rosa-light` | `bg-rosa-light.svg` | `bg-rosa-light.png` |
| `light` / `chiaro` | `bg-light.svg` | `bg-chiaro-light.png` |
| *(default)* / `notte` | `bg-notte-dark.svg` | `bg-notte-dark.png` |

> **Nota sugli asset.** Gli artwork forniti sono JPEG con estensione `.png`; il
> render dedicato del tema `arma` non era presente, quindi `bg-arma-dark.svg`
> punta all'artwork Carabinieri (sostituibile lasciando il file nello stesso
> percorso). Il layer è completato da `.nf-bg-scrim`, un velo che garantisce il
> contrasto del testo (versione chiara sui temi giorno).

Aggancio ai temi: `#nf-bg` monta il file con `<object id="nf-bg-art">` e il
modulo `NF.bg` (test-app.js) ne riallinea `data` dentro `nfApplyTheme`, quindi
ogni cambio tema (card, `?deep`, `prefers-color-scheme`) aggiorna lo sfondo.

> **Vincolo tecnico verificato strumentalmente.** Un SVG caricato come *immagine*
> (`background-image` o `<img>`) **non risolve risorse esterne**: la prova ha
> restituito il pixel del rect di fallback `#ff00ff` → `[255,0,255]`. In contesto
> *documento* (`<object>` / `<iframe>` / inline) lo stesso `<image href>` si
> carica e restituisce i colori reali (`rgb(14,31,66)`). Per questo il montaggio
> usa `<object>`: i file `.svg` restano la sorgente unica e leggera. Controllo di
> rendering su griglia 3×3 dei 9 file: escursione di luminanza 104–225 su tutte
> le celle (nessun fallback piatto o magenta); A/B sul layer in pagina: spread 86
> con artwork vs 24 con artwork disattivato.

**3 · Pop-up del giorno (`#sheet-giorno`).**
- `#sheet-giorno > div` ha ora `padding-bottom: calc(115px + env(safe-area-inset-bottom, 0px))`
  e `max-height: calc(100vh - 56px)`: il pulsante «Condividi su WhatsApp» non
  finisce più sotto la bottom bar (misurato: `waBottom 800 ≤ navTop 833`).
- «Colleghi in servizio» torna suddiviso per fascia oraria —
  🌅 Mattina (06–14) · ☀️ Pomeriggio (14–22) · 🌙 Notte (22–06) · 🛋️ Riposo —
  con contatore e orario per gruppo (`nfFasciaTurno()` + `nfColleghiHtml()`).

**4 · Selettore colleghi sopra il form turno (fix z-index).** Causa individuata a
runtime: `openM()` scrive lo z-index come dichiarazione *inline non-important*
(≥ 99700) mentre la regola di produzione `#m-pers-picker{z-index:20010!important}`
vinceva, mettendo il selettore **dietro** il form. Rimedio doppio: §19.22 con
`#m-pers-picker{z-index:100060!important}` e l'elenco `NF_Z_FISSO` in `openM()`.
Verificato: picker 100060 > turno 99710 e `elementFromPoint` cade dentro il
selettore (quindi è davvero cliccabile).

**5 · Respiro in Agenda.** Righe di Appuntamenti e Compiti con
`padding:14px 16px`, `margin-bottom:8px`, `border-radius:14px`, `gap:12px`;
orario in cifre monospazio tabulari (`font-variant-numeric:tabular-nums`,
`min-width:48px`) e nota informativa staccata dal titolo.

**6 · Tesserino unificato in Impostazioni.** Il blocco isolato «Tesserino ATE»
in fondo alla pagina è stato eliminato: la card **Profilo Utente** è ora essa
stessa il tesserino digitale Bento Glass (stemma della Repubblica, avatar o
effigie del grado in PNG da `grades/`, nome e cognome, grado, reparto,
matricola monospazio, **timbro tondo** di comando in filigrana semitrasparente)
con il pulsante **Modifica Profilo**. In modifica la card mostra i campi
editabili — Nome, Cognome, Grado (picker con 18 effigi) e la **griglia avatar
completa** — con **Salva** e **Annulla**; i nodi legacy `#imp-nome`/`#imp-sub`
restano nel DOM (nascosti) per non rompere `applyIdentita()`.
La griglia avatar è stata implementata ex novo nella sandbox: 38 PNG locali in
3 categorie — truppa 10, ufficiali 10, forestali 18 — × genere, con le classi
`.avm3-*` di produzione (`renderAvatarPickerNew`, `switchAvaTab`,
`switchAvaGenere`, `selezionaAvatarNew`).

### 3.7 Collaudi aggiornati (dopo la rifinitura v3.1)

| Contesto | Self-test | Errori JS | Risorse esterne |
|---|---|---|---|
| Mobile 412×915 | **108 / 108** | 0 | 0 |
| Desktop 1280×860 | **108 / 108** | 0 | 0 |
| Reduce-motion | **109 / 109** (animazioni L0 disattivate) | 0 | 0 |

`npm test` (smoke + import Excel) verde. Nuovi self-test: zero toponimi nel DOM,
timbro del Comando, reparto `STZ-CC-01`, tesserino unico dentro la card Profilo,
pulsanti Salva/Annulla, 3 categorie avatar + selezione con anteprima, sfondo SVG
agganciato e 1:1 con `data-theme` (light / forestale / rosa-light), gerarchia del
selettore colleghi sopra il form turno, gruppi per fascia nello sheet del giorno,
padding di sicurezza e WhatsApp sopra la bottom bar, respiro delle righe in Agenda.

Evidenze: `test-shots/v3-task/` — `01-mobile`, `02-desktop`, `03-reduce`,
`04-gallery` (griglia dei 9 sfondi), `05-light-art` / `06-light-noart` (A/B
sull'artwork).

Strumenti di lavoro (in `%TEMP%`, non nel repo): `nf-cdp.js` (harness CDP),
`nf-bg-svg.js` (generatore dei file SVG), `nf-verify.js` / `nf-recap-q.js`
(sonde di misura), `nf-png-region.js` (analisi pixel degli screenshot),
`nf-regen-css.js` (`test-style.css` = `style.css` + §19), patch puntuali
`nf-patch-*.js`. Rigenerazione: modifica `%TEMP%\nf-bento.css` → `node
%TEMP%\nf-regen-css.js`; rifai gli SVG con `node %TEMP%\nf-bg-svg.js`.


## §21 · Gerarchia z-index dei modali e dei picker secondari (v5.0.2)

**Bug.** Durante l'inserimento/modifica di un turno, toccando il campo orario il
pannello `#m-time-picker` compariva **dietro** il form `#m-turno`.

**Causa (misurata, non dedotta).** Due difetti concorrenti:

1. `openM()` impila i modali con z-index *inline non-important* crescenti
   (`_zTop += 10` da 19000) mentre i picker erano ancorati da regole
   `!important` (20010…20040): superata quota ~20040 (≈105 aperture per
   sessione, perché **ogni** apertura di picker incrementava `_zTop`) il picker
   restava fermo e il modale lo scavalcava. Misura in Chrome headless:
   `#m-turno` 21260 vs `#m-time-picker` 20040, e `elementsFromPoint()` sul
   pulsante «Conferma» restituiva `#mt-ora-fi-btn` (un bottone del form).
2. `#m-time-picker` era l'unico modale ancora figlio di `#pg-app` invece che di
   `<body>` (mancava dall'elenco di re-parenting del `DOMContentLoaded`):
   fragile rispetto a qualunque `transform`/`contain` futuro sul contenitore,
   che avrebbe intrappolato il suo stacking context e spostato il containing
   block del bottom-sheet (`.mbox` ha `position:fixed` inline).

**Rimedio.** Sezione §21 in `style.css` + tre modifiche in `app.js`:

- fascia rigida: `#m-time-picker`, `#m-datepicker`, `#m-pers-picker`,
  `#m-grado-picker` → `z-index:100080!important`; contenitore interno
  (`> div`, cioè `.mbox`) → `position:relative; z-index:100081!important`.
  Il `position:relative` non è `!important` di proposito: sul time picker
  l'inline `fixed` del bottom-sheet deve continuare a vincere;
- `openM()`: i picker escono dall'ascensore (`NF_PICKER_Z`) e i modali hanno un
  soffitto (`NF_Z_CEIL = 100070`) che non può mai entrare nella fascia picker;
  `#m-confirm` 100090 (deve stare sopra un picker aperto), `#ct-spinner` 100099;
- `apriTimePicker()`: riporta il pannello su `<body>` con `_nfPinPicker()`
  (z-index + `pointer-events:auto`) prima di `openM()`;
- elenco di re-parenting del boot esteso ai modali rimasti in `#pg-app`:
  `m-mod-turno`, `m-scadenza`, `m-alert`, `m-bacheca`, `m-cambio-turno`,
  `m-persona`, `m-guida`, `m-time-picker`;
- `#m-turno`/`#m-mod-turno` a `z-index:10000` **senza** `!important`: è il
  livello base standard richiesto, ma l'ascensore deve poterli alzare quando
  vengono aperti sopra un altro modale (es. guida → «Nuovo turno»);
- rimossi gli z-index inline delle card picker (`99990`, `100000!important`,
  `100001!important`): un `!important` inline batte qualunque CSS `!important`
  e avrebbe reso §21 non pilotabile.

**Verifica.** Prima → dopo, stessa build, Chrome headless 430×932:
`stackConf` (punto del bottone Conferma) da `button#mt-ora-fi-btn…` a
`button.btn` del picker; `parent` da `div#pg-app` a `body`; prova di stress
(110 aperture): picker 20040 dietro → 100080 davanti. Con soffitto forzato
(`_zTop=100060`) `#m-turno` si ferma a 100070 < picker 100080. Datepicker e
selettore personale riaperti dal form restano cliccabili (`hitGiorno` cade su
una cella di `#dp-grid`). Zero errori JS, `npm test` verde, graffe CSS
bilanciate 1701/1701, cache-bust e service worker a `5.0.2`.




## §22 · Identità utente, contatore licenze, mesi precedenti e mesi chiusi (v5.0.3)

Cinque segnalazioni dal campo, tutte riprodotte in Chrome headless con dati
seminati prima di essere corrette (harness `%TEMP%\nf5\nftest.*`).

**1 · Turni e notifiche di un altro collega (omonimo di nome).**
Dashboard e push mostravano i turni di un collega con lo **stesso nome e cognome
diverso**, mentre il calendario era corretto. Causa: nell'import Excel la
decisione "questa riga sono io" accettava anche le varianti col **solo nome** e
il match parziale (`indexOf`): `"mario bianchi".indexOf("mario") !== -1` →
`ct_my_pid` e `linkPersonaToUser()` venivano assegnati **al collega**. Da quel
momento ogni filtro "è mio?" (dashboard, pre-turno, notifica mattutina)
rispondeva sì sui suoi turni; il calendario confronta `t.pid` e quindi restava
giusto. Rimedi:
- l'aggancio "sono io" ora richiede **nome e cognome completi e uguaglianza
  esatta** (nei due ordini), rifiuta le persone già collegate a un altro `uid`;
- `_nfPidValido()` / `_nfMioPid()`: il pid salvato viene validato contro `uid`
  e nome completo e **scartato** se appartiene a un altro utente (memoizzato,
  perché `_isMyTurno` gira su ogni turno a ogni render);
- `_nfSanificaIdentita()` ripara gli impianti già contaminati a ogni boot e dopo
  login/sync (`aggUI`), ricavando il pid **solo** dall'`uid`;
- `_nomeAmbigui()` blocca il matching per nome quando esiste un omonimo **anche
  di solo nome**, non solo di nome completo (`_nomeOmonimi` copriva solo il caso
  identico);
- `_isMyTurno()` non scrive più `ct_my_pid` da un match per nome (era la fonte
  dell'identità "ereditata") e non applica il fallback sul nome ai turni che
  dichiarano già pid/uid.
Misura prima → dopo: con `ct_my_pid` del collega, `_isMioTurnoStrict(suoTurno)`
`true` → **`false`**; widget `Mario Rossi/mattina` in entrambi i casi; push
schedulati solo sui propri turni (`n=2`, tutti `Mario Rossi`).

**2 · Contatore licenze che non calcola le immissioni.**
`saveFeriePool()` aggiornava i due badge (totale/saldo) ma **non** la lista per
anno: dopo aver immesso o consumato un giorno la lista restava al valore
precedente (misura: totale reale 34, lista ancora 30). Ora ridisegna anche
`renderFeriePool()`/`caricaPoolLicenzeMe()`. In più: `getLicenzePool`,
`aggiungiRimanenzaAnnoUtente`, `rimuoviRimanenzaAnno` e `saveFerie` confrontavano
`id` con `===` (falliva con id numerico vs stringa, in silenzio) o addirittura
per **nome** (scriveva il saldo sul collega omonimo): ora sempre per `id`/`uid`.

**3 · Mesi precedenti che non si aprono.**
Un turno importato **senza `tipo`** faceva crashare `renderCal`
(`mioTurno.tipo.slice` su `undefined`): l'eccezione interrompeva il render e la
griglia restava sul mese precedente, dando l'impressione che la navigazione
"non aprisse" i mesi con turni. Ora il badge usa `_tipoEffettivoTurno()` +
sigla di fallback, e `renderCal` è avvolta in una rete di sicurezza
(`try/catch` + log) perché un singolo record malformato non possa più bloccare
la navigazione.

**4 · Ore aggiunte a un mese chiuso impossibili da smistare.**
`salvadanaioChiudi()` confrontava i **totali** digitati col **residuo**
(`minDaDestinare`): su un mese chiuso con 4h già allocate e 2h aggiunte dopo,
"6h a pagamento" veniva rifiutato con «ne restano 1h da destinare», lasciando il
mese con ore da destinare impossibili da assegnare. Inoltre `apriChiusuraMese()`
ripartiva sempre da `0`, quindi salvare "il resto" **cancellava** le ore già
destinate. Rimedi: tetto = `minLavorate` quando il mese è già chiuso; campi
prefillati con i totali esistenti; «Tutto a pagamento/recupero» scrive il totale
del mese; la chiusura memorizza `minLavorate` per distinguere le ore aggiunte
dopo (`nuoveOreDopoChiusura` → il mese torna "da chiudere").

**5 · Riapertura di un mese chiuso che falliva sempre.**
`salvadanaioRiapriMese()` bloccava la riapertura se esistevano **consumi di
qualunque mese** (`s.minConsumati > 0`): bastava un giorno "Recupero ore" di un
altro periodo per rendere immodificabili le ore. Ora il controllo considera solo
i consumi **di quel mese**.

Verifica: 22 asserzioni runtime tutte verdi (prima: 7 rosse), `npm test` verde,
`node --check app.js` OK. Cache-bust `app.js?v=5.0.3`, service worker
`c-turni-v5.0.3`.

## §23 · Trasparenza dello sfondo regolabile (v5.0.4)

**Richiesta.** Poter aumentare o diminuire la trasparenza dello sfondo da
**Impostazioni ▸ Aspetto**.

**Interfaccia.** Nuovo cursore «Trasparenza sfondo» dentro
`Aspetto ▸ Tema interfaccia`, subito sotto «Dimensione interfaccia» (stesso
linguaggio visivo: cursore `accent-color: var(--blue)`, etichette agli estremi
*Solido* / *Vetro*, scala *Opaco · Bassa · Media · Alta · Massima* ed etichetta
live a destra). `oninput` = anteprima immediata, `onchange` = salvataggio.

**Come funziona.** Il cursore (0–100, default **50**) non tocca la trama
dell'artwork del tema, ma regola due variabili CSS su `<html>`:

| valore | `--nf-bg-solid-k` (velo pieno) | `--nf-bg-scrim-k` (velo contrasto) |
|---|---|---|
| 0 (Opaco) | `.55` | `1` |
| **50 (Media)** | `0` | `1` |
| 100 (Massima) | `0` | `.55` |

- lato «opaco»: `#nf-bg::after` sovrappone il colore di base del tema
  (`--nf-bg-solid`: `#070a0e` notte, `#e9eff7` temi chiari / `auto` in sistema
  chiaro) fino al 55% → il fondo diventa più pieno;
- lato «vetro»: si alleggerisce il velo di contrasto `.nf-bg-scrim` fino a .55
  → l'artwork emerge di più.

A **50** i due valori coincidono con l'aspetto precedente (`solid 0`, `scrim 1`):
nessun cambio visivo per chi non tocca il cursore. Si modula solo `opacity`
(su `#nf-bg`, layer già promosso in §20) con transizione di 180 ms, disattivata
da `html[data-motion="off"]`.

Persistenza: `ct_bg_tr` in localStorage. Un bootstrap in testa ad `app.js`
applica le variabili **prima del primo paint** (nessun flash), poi
`caricaTraspSfondo()` (chiamata accanto a `caricaTema()`) riallinea cursore ed
etichetta.

**Verifica.** 10 asserzioni runtime in Chrome headless: default = aspetto
storico (`scrim 1`, `::after 0`), 100 → `scrim .55`, 0 → velo `.55` +
`::after .55`, salvataggio/ripristino (`ct_bg_tr = 15` → `.39`), colore del
velo per tema chiaro/scuro, clamp fuori range (−40 → `.55`, 400 → `.55`).
Screenshot comparativi a 0/50/100 (`%TEMP%\nf5\shot-bgtr-*.png`) e controllo UI
(`shot-bg-slider-ui2.png`). `npm test` verde, `node --check app.js` OK, graffe
CSS 1708/1708. Cache-bust `5.0.4`, service worker `c-turni-v5.0.4`.


## §24 · Skin "Apple Liquid Glass" su tutti gli 8 temi (v5.0.5)

**Richiesta.** Trasformare l'intera UI in stile Apple Liquid Glass, adattivo a
tutti i temi, senza regressioni funzionali.

**Confini rispettati (zero regressioni).** Nessun `id` rinominato, nessuna
modifica a `app.js`, alla sezione *Profilo* (`#imp-profilo-card`/`#imp-profilo-body`),
ai picker, al minigioco, alle sigle turno né ai calcoli ferie/straordinari.
Restano intatti i fix precedenti, verificati a runtime:
- `#nf-bg` → `position:fixed`, `z-index:-1`, `pointer-events:none`,
  `transform:translateZ(0)` (matrice `matrix(1,0,0,1,…)`);
- picker secondari a `z-index:100080` e ancora sopra il form (hit-test sul
  pulsante «Conferma» del time picker: `button.btn` del picker in cima).

**Token (§24.1–24.3 in `style.css`).** In `:root` i valori richiesti
(`--glass-bg` 56%, `--glass-bg-elevated` 72%, `--glass-bg-subtle`,
`--glass-blur: blur(22px) saturate(180%)`, bordi, riflesso speculare
`--glass-highlight`, ombre, raggi 20/14/pill), sovrascritti dai quattro temi
chiari (vetro bianco latte 62/82%, ombre morbide) e da `auto` in modalità
chiara. Tinte ambientali per *Carabinieri* (oro/rosso), *Forestale* (verde),
*Rosa* (rosa) e riflessi tinti sulle rispettive varianti chiare.

**Applicazione (§24.4–24.6).**
- superfici statiche/elevate con blur **22px**: `.hdr`, pillola `#bottom-nav
  .bn-items`, `.modal .mbox`, `#auth-card`, `.noti`, `#notif-drawer`,
  `#sheet-giorno > div`, `.m3-list-group`, `.sett-card`, `.card`, `.pcard`;
- widget e card ripetute con blur **14px** (`--glass-blur-soft`): `.m3-card`,
  `.bento-card`; `.wdg-wrap` trasparente con raggio vetro;
- dettagli: campi `.fc` (token dedicato `--glass-field`: 6% bianco su scuro,
  72% bianco su chiaro, per restare leggibili e superare la regola legacy dei
  temi chiari), bottoni (`--glass-highlight` + ombra, colore semantico
  preservato), `.bico`, `.mcl`, chip/preset, righe `.m3-row` con hairline,
  card interne (`.ag-item`, `.todo-item`, `.twrap`, `.sc`, `.salv-card`,
  `.straord-row`, `.rep-count-card`), celle calendario, header/footer modali;
- `.modal` diventa un velo sfumato (`rgba(6,10,16,.45)` + blur 10px; versione
  chiara per i temi giorno) così l'artwork resta percepibile dietro i pannelli;
- `.hero-card` conserva il gradiente per tipo-turno impostato da `app.js`
  (inline) e riceve solo cornice, riflesso e ombra.

**Perf e stabilità (deliberato).** Il budget di §20.1 nasce dal flickering
misurato con 22 superfici a 16–24px: per questo il blur "pieno" resta solo su
superfici statiche, i widget usano 14px e durante il drag il blur viene spento
(`.wdg-wrap.dragging .m3-card{backdrop-filter:none}`). Inoltre
`@media (prefers-reduced-transparency: reduce)` rende le superfici quasi opache
(comportamento Apple) e `@media print` azzera blur e ombre.

**Verifica.** Matrice automatica su 8 temi (Chrome headless): per ognuno
`T_<tema>` = vetro con alpha < 1 su card/isole/header/nav + blur attivo su
group/header/pill + bordo token + raggio 20 + campo in vetro; `C_<tema>` =
contrasto testo/superficie sempre ≥ 4.5 (misurati 16.6 → 19.7 sugli scuri,
6.3 → 6.9 sui chiari); `W_<tema>` = widget a 14px; `G_nfbg` e `G_pickerZ`
invariati; `G_hitNav` = la pillola resta cliccabile. Sonda picker: 5/5 PASS.
Regressione §22 (22 asserzioni) e §23 (10 asserzioni) ancora verdi, `npm test`
verde, graffe CSS 1753/1753. Screenshot: dashboard nei 6 temi principali e
modale turno in notte/chiaro/carabinieri (`%TEMP%\nf5\shot-glass-*.png`).

## §25 · Glass uniforme su tutti i componenti + identità turni rigorosa (v5.0.6)

**A · Applicazione uniforme dei token `--glass-*` (§24.8–24.9 in `style.css`)**
- `.hdr`: `--glass-bg` + `--glass-blur` + hairline inferiore.
- Card/widget/gruppi (`.m3-card`, `.m3-list-group`, `.wdg-wrap`, `.bento-card`,
  `.pcard`, `#widget-oggi`, `.hero-card`): `--glass-bg`, `--glass-blur`, bordo,
  `--glass-shadow` + `--glass-highlight`, raggio 20. **Nessun blur annidato**:
  `.wdg-wrap` e `.bento-card > div` restano senza filtro (il vetro è sulla
  superficie interna) e durante il drag il blur della card si spegne.
- Interni/righe (`.ag-item`, `.ag-todo-card`, `.todo-item`, `.m3-row`,
  `.cal-cell`): `--glass-bg-subtle` + bordo sottile + raggio 14, **senza
  backdrop-filter** (30+ elementi in scroll). Hover/tap solo `transform` e
  `background-color`. Le righe dentro `.m3-list-group` prendono hairline singola
  e angoli arrotondati solo su prima/ultima (evita doppie cornici).
- Input e pulsanti secondari (`.fc`, `.btn-g`, `.tipo-rep-btn`, `.btn-turno-r`):
  vetro inciso (inset shadow), bordo `--glass-border`, raggio 12.
- Stati attivi (`.btn-p`, `.sel`, `.rep-tab.active`, switch): gradiente lucido,
  bordo luminoso e bagliore d'accento; dove `color-mix` è disponibile il
  bagliore deriva da `--accent` del tema.
- `#bottom-nav`: capsula `--glass-bg-elevated` con `blur(26px) saturate(200%)`,
  bordo, ombra, raggio pill; tab attivo = pillola interna in vetro + alone
  d'accento. FAB (`#fab-main`, `.nav-fab`, `#btn-nav-add`) con gradiente,
  bordo vetro e ombre combinate.
- Modali/sheet/picker/drawer (`.modal .mbox`, `#sheet-giorno > div`,
  `#notif-drawer`, più `.modal-dialog`/`.m-content` per compatibilità):
  `--glass-bg-elevated`, `blur(28px) saturate(190%)`, bordo superiore e ombra
  `0 -10px 40px`.

**B · Anti-burnt FPS (misurato)**
La sonda conta le superfici con `backdrop-filter` **effettivamente renderizzate**
e rileva i blur in catena: risultato **12 superfici, 0 annidati**. Per arrivarci
sono stati rimossi i due casi critici: `backdrop-filter` sull'overlay `.modal`
(era in catena con ogni `.mbox`: 30+ blur annidati finché un modale restava
aperto) e su `#auth-card` (stava sopra un overlay già sfocato). La capsula nav
usa selettori di specificità ≥ `nav#bottom-nav.bottom-bar .bn-items` per
superare la firma §20.1 (che fissava 14px/150%).

**C · Identità turni: una sola regola (bug omonimia)**
`_isMyTurno(t, me)` non contiene più alcun fallback sul nome né scritture di
identità: **delega a `_isMioTurnoStrict`**, quindi Dashboard, widget,
notifiche, condivisione e Report usano la stessa identità del Calendario
(`uid`/`pid`/`ownerUid` + risoluzione della persona da `ct_p` per uid/id).
Allineati esplicitamente anche: `_turniMieiUnici`, `controllaNotifiche` e
`schedulaPreTurniFirebase` (via `_turniMieiUnici`), `scheduleNotifMattutina`,
l'elenco "Colleghi in servizio oggi" in `aggiornaWidget` e il match del Report.
`_nfSanificaIdentita()` ora **forza** `ct_my_pid`/`me.myPid` sul `p.id` della
persona con `p.uid === me.uid` (con tie-break sul nome se più record
rivendicano lo stesso uid), invalidando la cache del pid: gli impianti già
contaminati si riparano al primo avvio/login.

**D · Nome completo nella hero card**
`aggiornaHeroCard()` compone `nomeCompleto = nickname || ("nome cognome").trim()`
e lo scrive in `#hero-greeting-name` (e nell'iniziale dell'avatar). `#w-nome-utente`
in `aggiornaWidget` usava già la stessa composizione.

**Verifica.** Matrice temi estesa: 8 temi × (vetro/bordi/raggio/campo, contrasto
`--txt` ≥ 4.5, contrasto `--txt2` ≥ 3, widget a 14px) = 32 PASS; guardrail
`#nf-bg`, z-index picker 100080, blur annidati 0, righe senza blur, capsula nav
26px/pill, campi raggio 12, gradiente stati attivi, hit-test nav = 7 PASS.
Sonde JS: hero `#hero-greeting-name` = "Mario Rossi"; `_isMyTurno` → turno del
collega `false`, proprio `true`, turno legacy senza identità `false`.
`npm test` verde, `node --check app.js` OK, graffe CSS 1786/1786.
Cache-bust `5.0.6`, service worker `c-turni-v5.0.6`.


## §26 · iOS 27 Liquid Glass, pagine iOS opache e identità rigorosa (v5.0.7)

**PARTE 1 — Identità utente (bug omonimia)**
- **Vietati i match per nome parziale.** In `firebase-manager.js` `syncUsers()`
  usava `uNome.indexOf(pn)`/`pn.indexOf(uNome)`: agganciava `ct_p` alla persona
  sbagliata quando il nome coincide e il cognome no, e da lì tutti i suoi turni
  diventavano "miei" (match per `uid`). Ora il legame avviene **solo** con
  nome+cognome completi ed esatti, **un solo candidato**, niente `indexOf`.
- `_collegaPlaceholder()` (app.js): rimossi i match per solo nome/cognome e i
  confronti parziali; aggancia solo per uid esatto o nome+cognome completi.
- **`window._sanitizeMyPid(me)`**: fonte di verità dell'identità. Allinea
  sempre `ct_my_pid`/`me.myPid` alla persona con lo stesso `uid` (o all'unica
  con nome+cognome completi), **cancella** un pid che appartenga a un omonimo
  con cognome diverso e invalida la cache. Chiamata in `aggiornaWidget()`,
  `aggiornaHeroCard()`, `controllaNotifiche()`, `schedulaPreTurniFirebase()` e
  dopo ogni sync profilo (`_setMeSanitized()` in firebase-manager, usata in
  login, restore sessione e snapshot `utenti/{uid}`).
- **Guardia anti-omonimo nei turni** (`_nfTurnoDiAltroNome`): se un turno
  dichiara un nome completo diverso dal mio, `_isMyTurno`/`_isMioTurnoStrict`
  rispondono **false** anche se il `pid` coincide (difesa sui dati incoerenti).
- **`window._getNomeCognomeUtente(me)`**: Nome+Cognome sempre completi, con
  recupero del cognome da `ct_users` e poi da `ct_p` se `me.cognome` è vuoto;
  usata in `#hero-greeting-name`, `#w-nome-utente` e nel benvenuto del login.

**PARTE 2 — Design iOS 27**
- **Token `--ios-*` per gli 8 temi**: `--ios-grouped-bg`, `--ios-card-bg`,
  `--ios-card-elevated`, `--ios-sep`, `--lg-pill-bg` (Notte `#000/#1C1C1E/#2C2C2E`,
  Carabinieri `#07090E/#121621/#1C2233`, Forestale `#060D08/#101E14/#192D1F`,
  Rosa `#0F050A/#1F0D16/#2E1522`; chiari `#F2F2F7/#FFF/#FFF`, con avorio
  `#F5F3EE` (Carabinieri) e salvia `#EFF5F0` (Forestale)).
- **Pagine opache**: Impostazioni, Agenda, Calendario, Report, Comando,
  Personale, Membri e Turni hanno sfondo solido (`!important`, per superare la
  shell storica `background:transparent!important`) con copertura completa via
  `.cont:has(> .pag.on:not(#pag-dash))` e `#pg-app:has(#pag-*.on)`. La
  **Dashboard** resta trasparente e conserva il vetro (§24).
- **Inset Grouped List iOS**: gruppi `--ios-card-bg`, 18px, hairline 0.5px,
  separatori rientrati a 56px con `::after` (niente doppie cornici), righe
  min 52px / padding 11-16, titoli 12px/600 uppercase, icone app 32×32 raggio 8
  con micro-riflesso, sottosezioni `--ios-card-elevated`.
- **Account card**: avatar 60×60 con anello, nome 19px/700 (-0.4px), sottotitolo
  13px `--ios-label2`, chevron; corpo espandibile in stile iOS.
- **Selettore temi**: swatch a pillola con anello speculare e checkmark
  circolare blu iOS `#007AFF` sulla card attiva.
- **Liquid Glass iOS 27**: tab bar `--lg-pill-bg` + `blur(28px) saturate(200%)`
  con doppio inset (edge ring + top highlight) e capsula attiva; `.btn-p` blu
  iOS a 14px con riflesso e `scale(.97)`; chip in vetro satinato (segmented);
  modali/sheet con 32px in alto, `blur(32px) saturate(190%)` e grabber 36×5.
  Nei temi chiari la Dashboard mantiene il vetro (`.m3-card` a
  `--glass-blur-soft`) nonostante la regola legacy delle superfici solide.

**Pulizia CSS**: rimossi i selettori morti `.modal-dialog`/`.m-content` (non
esistono nel DOM) e consolidati in §26 i layer vetro duplicati di §24 per nav,
modali, liste e righe (una sola dichiarazione efficace per componente). Le
sezioni storiche di tema e di performance (§19/§20) restano: non sono duplicati
grafici ma vincoli GPU/z-index ancora attivi (blur annidati = 0 misurato).

**Verifica.** `iosprobe`: 8 temi × (pagina+shell+card opache, lista 18px/riga
52/icona 32/raggio 8/titolo 12, nome 19px/700, Dashboard trasparente) = 32 PASS
+ nav 28px/pill/inset + swatch check + modale 32px/grabber + **blur 14 superfici,
0 annidati**. `glassprobe` (32 PASS) aggiornato alla nuova architettura;
`nftest` (28 asserzioni) verde, incluse `_sanitizeMyPid` (pid sporco 2 → 1),
`_getNomeCognomeUtente` e guardia anti-omonimo; `npm test` verde,
`node --check` su app.js e firebase-manager.js OK, graffe CSS 1841/1841.
Evidenze: `shot-ios-imp-notte.png`, `shot-ios-imp-light.png`.


## §27 · iOS 27 nativo: calendario, top bar, tab bar, agenda, notifiche (v5.0.8)

**Architettura** — "Liquid Glass sulla navigazione, solido sui contenuti":
`.hdr` 56px (`--lg-bar-bg`, `blur(24px) saturate(190%)`, hairline 0.5px),
tab bar flottante 62px (`blur(28px) saturate(200%)`, doppia luce speculare,
lente attiva), FAB, notifiche, sheet e segmented in vetro; calendario, agenda,
impostazioni, report e comando su sfondo **solido iOS** (§26, `:has()`).

**Top bar** — logo C-TURNI 19px/800 `-0.5px` (SF Pro/Apple system stack); a
destra una **Control Pill** unica (capsula vetro con `#btn-th`/`#btn-notif` a
34×34 e avatar 30px); badge notifiche `#FF3B30`.

**Tab bar** — capsula staccata (`bottom: 12px + safe-area`), altezza 62,
`border-radius: 9999px`, lente attiva `rgba(255,255,255,.14)` (scuro) /
`rgba(0,122,255,.12)` (chiaro) con accento `--ios-accent` per tema
(Carabinieri oro, Forestale verde, Rosa rosa).

**Calendario iOS 27** (riscritto in `app.js`, dati/logica invariati):
- header: mese 26px/800 `-0.6px`, anno in `--ios-red`, frecce circolari 32px,
  pulsante **Oggi** (`calOggi()`) che riporta mese+giorno correnti;
- **segmented** Mese / Settimana / Elenco (`_calSetView`): Mese = griglia iOS +
  pannello giorno; Settimana = striscia 7 giorni + elenco con turno; Elenco =
  lista cronologica del mese (miei turni "Tu" + colleghi);
- griglia: separatori 0.5px, **oggi in cerchio rosso `#FF3B30` 28px**, giorno
  selezionato in cerchio bianco (dark) / `--ios-accent` (light), badge turno a
  pillola e micro-pallini;
- **pannello dettaglio giorno** sotto la griglia (`_calIOSDetail`): data estesa
  + festività, `+ Turno` e `Condividi`, card "Il tuo turno" con barra colorata,
  orario tabulare e Modifica/Elimina, appuntamenti del giorno, **colleghi
  raggruppati per fascia** (🌅 ☀️ 🌙 🛋️) con avatar, grado e orario.
  Il dettaglio usa `_isMioTurnoStrict` (fix anti-omonimia preservato).

**Agenda (Reminders)** — 4 **bento tile** 2×2 (`#ag-ios-tiles`) con icona tonda
colorata e contatore 24px (Appuntamenti/Compiti/Alta priorità/Avvisi); i vecchi
contatori duplicati sono nascosti (resta la card "Prossimo evento"); righe
evento in `Inset Grouped` con checkbox circolare 22px e separatori iOS.

**Centro notifiche** — drawer `blur(32px) saturate(190%)`, platter `.noti` a
22px con `inset 0 1px 0 rgba(255,255,255,.22)` + ombra, micro-icona 20px r5,
categoria maiuscola, timestamp tabulare.

**Impostazioni** — icone app 30×30 r7, `UISwitch` 51×31 con traccia verde
`#34C759` e pomello bianco 27px, separatori già indentati a 56px (§26).

**Verifica.** `ios27probe` 11/11: header 26px/800, oggi `rgb(255,59,48)`,
selezionato a cerchio, data estesa "Mercoledì 18 Novembre 2026", viste
Settimana (7 giorni) ed Elenco, `calOggi()` riallinea mese, 4 tile Agenda,
top bar 56px + pill + bico 34px, tab bar 62px/blur 28, drawer blur 32,
**3 superfici sfocate visibili, 0 annidate**. Regressione: `nftest` (28
asserzioni identità/omonimia) verde, `iosprobe` §26 aggiornato (icone 30/7) verde,
`npm test` verde, `node --check app.js` OK, graffe CSS 1939/1939, UTF-8 pulito.
Evidenze: `shot-i27-cal-notte.png`, `shot-i27-cal-light.png`,
`shot-i27-ag-notte.png`.


## §28 · iOS 27: sheet giorno, modali, profilo/avatar, temi, ferie, comando (v5.0.9)

**Sheet giorno (`#sheet-giorno`)** — pannello 32px in alto con grabber 38×5,
sfondo solido `--ios-grouped-bg`, `padding-bottom: calc(115px + safe-area)` e
header sticky in Liquid Glass con **giorno in maiuscoletto accento rosso**,
data 22px `-0.5px`, pillola festività e **Action Pill** di 4 pulsanti circolari
36px (+ Turno, + Impegno, WhatsApp con SVG, ✕). Inserito da `_iosSheetHeader(ds)`
chiamata in `mostraGiorno()`; la vecchia data duplicata (`#mg-tit`, ancora
aggiornata da app.js) è nascosta via CSS. Blocco "Il tuo turno" come platter
18px con barra verticale 4px; righe colleghi min 50px con avatar 34px.

**Modali (`#m-turno`, `#m-todo`, `#m-agenda`) — iOS sheet** — `.mhd` come
navigation bar sticky (blur 24/190, titolo 17px centrato, ✕ circolare 32px
`rgba(120,120,128,.20)`), `.btn-turno-r` come **tile** 14px (`.sel` → bordo 2px
accento + `scale(1.02)`), raggruppamenti `.fg` in card 16px, selettori
data/ora come **Compact Pill** `rgba(120,120,128,.16)` r9, segmented iOS per
priorità/preavviso/tipo straordinario e CTA in fondo a pillola piena.

**Profilo + Apple Avatar Studio** — avatar card 64px, nome 20px; nel corpo
**medaglione 88px**, categorie come segmented, sub-switch Uomini/Donne a
pillola, griglia `.avm3-grid` di **medaglioni circolari** con sfondo radiale
per categoria e, sul selezionato, anello `2.5px` accento + badge circolare ✓;
campi anagrafica in righe iOS (label 110px / valore a destra).

**Selettore temi** — `.tema-card-big` diventano **mini-device preview**
(18px, 96px, mini-card vetrata via `::before`), bordo 2px accento + checkmark
sul tema attivo; comportamento tema (`#tema-comp-btns`) come segmented iOS.

**Ferie / Recuperi / Studio / Salvadanaio** — contatore `#ferie-totale` 34px
tabular, celle anno iOS con barra 6px, cestino rosso `rgba(255,59,48,.12)`,
CTA pill accento; `#studio-card`/`.salv-card` in stile widget Salute con
`#studio-rimanenti` 28px; badge salvadanaio verde/ambra iOS.

**Comando** — gruppi e righe su `--ios-card-bg`, CTA accento/rosso iOS.

**Revisione emoticon (Parte 7)** — set unificato in `_tipoIco`,
`_TIPO_ICO_EXT` e `_TURNO_ICO_HERO`: 🌅 🌄 ☀️ 🌤️ 🌆 🌙 🛋️ ♻️ ⏱️ 🏖️ 🗓️ 🎓 📚 📝
🏛️ 🎉 🛡️ ⚕️; corretto il fallback errato `🗑️` → `🛋️` in `aggiornaHeroCard`.
Entità HTML: restano solo le 8 `&#39;` **necessarie** negli `onclick` generati
da JS (equivalenti a `'`, non visibili): nessun'altra entità nel DOM.

**Verifica.** `ios28probe` **10/10 PASS**: set icone ufficiale, header sheet
(data 22px, 4 pulsanti 36px), 32px/115px, platter 18px, nav modale blur+17px,
tile 14px, form 16px, avatar 88px + nome 20px, temi 18px/96px, contatore
ferie 34px. Regressione: `nftest` (identità/omonimia) e `ios27probe` (§27
calendario/nav) verdi; `npm test` verde; `node --check app.js` OK; graffe CSS
**2014/2014**; UTF-8 pulito. Evidenze: `shot-i28-sheet-notte.png`,
`shot-i28-sheet-light.png`.


## §29 · Fix chirurgici iOS 27: vista giorno, modal sheet, avatar, FAB (v5.1.0)

**1 · Vista giorno INTEGRATA (niente popup flottante).** Le celle del mese,
della striscia settimanale e dell'elenco chiamano `calSelGiorno(ds)`: imposta
`_calSel`/mese, ridisegna la griglia (giorno **illuminato** con l'anello) e
aggiorna il **pannello dettaglio sotto la griglia** (`#cal-wrap`), con scroll
morbido; **non** apre più `#sheet-giorno`. La sheet resta raggiungibile dal
pulsante **Dettaglio** del pannello (e dal `+` per il nuovo turno), come
nell'app Calendario di iOS.

**2 · Modal Sheet nativi.** `#m-turno`, `#m-mod-turno`, `#m-todo`, `#m-agenda`,
`#m-straord`: **86vh**, angoli **36px**, `.mbox` in flex column con `.mbod`
scrollabile; **navigation bar interna** con `Annulla` (accento) a sinistra,
titolo 17px centrato e **pillola `Salva`/`Aggiungi`** a destra. I pulsanti sono
iniettati una sola volta da `_nfSheetNav()` dentro `openM()` e **richiamano le
funzioni di salvataggio esistenti** (`salvaTurno`, `salvaModTurno`, `salvaTodo`,
`salvaAgenda`, `salvaStraord`): nessuna logica duplicata. La ✕ ridondante è
nascosta solo in questi 5 fogli.

**3 · Avatar picker (Apple Memoji).** Reset di `float` su picker e figli,
griglia **4 × 64px** centrata, medaglioni `border-radius: 50%` (l'anello è un
`box-shadow`, così non altera il layout), selezionato con **anello blu iOS
2.5px + stacco 2px** e spunta ✓ in basso a destra; categorie come
`UISegmentedControl` pulito. **Bug corretto:** il picker della pagina
Impostazioni (`#ava-picker-m3-pf`) non veniva inizializzato — ora
`renderAvatarPickerNew('pf','pf-ava-prev','pf-ava')` è chiamata al
`DOMContentLoaded` (la griglia era vuota).

**4 · Bottom nav + FAB.** Il FAB è **dentro la capsula** (slot senza
`margin-top:-30px`, altezza 100%), 46px, `border-radius: 9999px`, senza bordo,
gradiente accento e doppia luce speculare. Le regole legacy più forti
(`#bottom-nav.bottom-bar .nav-fab{width:48px!important;border-radius:16px!important}`,
`.nav-fab-slot{margin-top:-30px!important}`) sono superate con selettori a
specificità maggiore.

**Verifica.** `ios29probe` **4/4 PASS**: click cella → `calSelGiorno` con
`#sheet-giorno` chiusa e pannello aggiornato; modale 86%/36px con Annulla+Salva
e ✕ nascosta; avatar 64px/50%/4 colonne; FAB 46px/pill/`border:0` **dentro** il
rettangolo della capsula. Regressione: `nftest` (identità/omonimia) e
`ios27probe` (§27 calendario/nav) verdi; `npm test` verde; `node --check app.js`
OK; graffe CSS **2039/2039**; UTF-8 pulito. Evidenze: `shot-i29-calday.png`,
`shot-i29-sheet.png`, `shot-i29-avatar.png`.

**Nota.** La "scala di profondità" della pagina sotto il modale non è applicata:
un `transform` su `#pg-app` creerebbe un containing block per gli elementi
`position:fixed` e romperebbe i fix §19/§20 (bottom bar e picker). Il resto del
foglio è conforme.


## §30 · Fix UI finali: avatar grid, tesserino ATE, widget iOS, top bar (v5.1.1)

**1 · Griglia avatar (Apple Memoji Studio).** `.avm3-grid` → `repeat(4, 1fr)`,
gap/padding 12, `justify-items:center`; `.avm3-item` → **64×64**, `border-radius:
50%`, `overflow:hidden`, `margin:0 auto`, `background: var(--ios-card-elevated)`,
`border: 1.5px solid var(--ios-sep)`, flex centrato, `transition: all .2s`;
immagine `100% / object-fit: cover`; selezionato con
`box-shadow: 0 0 0 2px var(--ios-card-bg), 0 0 0 4.5px #007AFF`.

**Causa reale del "selettore spezzato e verticale"** (misurata, non dedotta): la
form del profilo usa da §28.3 una griglia `110px 1fr` per label/valore; con 4
figli nel `.fg` il **picker finiva nella colonna da 110px**, quindi i medaglioni
da 64px traboccavano e andavano a capo. Rimedio: `.fg:has(.avm3-picker)` torna
`display:block` e `.avm3-picker` occupa `grid-column: 1/-1` con
`width:100%`. Screenshot: `shot-i30-avatar.png` (4 medaglioni per riga).

**2 · Tesserino ATE rimosso.** Eliminati da `index.html` il blocco
`<!-- TESSERINO ATE -->` con `#tess-sticky-imp` e il contenitore nascosto
`#tess-sticky` (111+5 righe). Le guardie già presenti in `app.js`
(`if(tessSt)`, `if(tessImp && tessOrig)`) rendono il codice un no-op: **nessuna
modifica JS necessaria**. Verificato sul DOM reale: `#pg-app` figlio di `body`,
`#pag-dash` dentro `#pg-app`, `#pf-nome` dentro `#imp-profilo-body`, navbar
presente → struttura integra.

**3 · Widget Dashboard (Apple Widgets).** `[data-wid]` (e `.wdg-wrap`/
`.m3-card`) → `border-radius: 22px`, `background: var(--glass-bg)`,
`backdrop-filter: blur(24px) saturate(190%)`, bordo `--glass-border`, riflesso
`inset 0 1px 0 rgba(255,255,255,.2)`; etichette `.wdg-lbl` 13px/600 uppercase
`letter-spacing .5px` in `--txt2`; dati `font-variant-numeric: tabular-nums`;
blur spento durante il drag.

**4 · Top bar C-TURNI.** Altezza **56px** (con min/max allineati per vincere la
regola §19), `background: var(--glass-bg-elevated)`,
`backdrop-filter: blur(26px) saturate(190%)`, hairline `0.5px`; logo 19px/800
`-0.5px` in stack SF Pro; gruppo destro (`Tema`, `Notifiche`, avatar) in **unica
Control Pill** `border-radius:999px` con `--glass-bg-subtle` e bottoni circolari.

**Verifica.** `ios30probe` **5/5 PASS**: struttura DOM integra, tesserino
assente, widget 22px/blur 24/etichetta 13px uppercase, top bar 56px/blur 26/
pill 999px, avatar 64px/4 colonne/anello `#007AFF`. `npm test` verde,
`node --check app.js` OK, graffe CSS **2067/2067**, UTF-8 pulito su style.css,
index.html e app.js.


## §31 · iOS 27: Dashboard, Contatti, Report, Comando (v5.2.0)

Restyling **visivo** sui componenti esistenti (§31 in `style.css`): nessun `id`,
listener, calcolo o markup stravolto; le §5–6 (avatar grid, tesserino ATE, top
bar, navbar) restano quelle di §29–§30, riverificate.

**Dashboard** — header identità Apple: saluto 13px `--txt2`, **Nome e Cognome
24px/800 `-0.6px`**, avatar **46×46** con anello `1.5px rgba(255,255,255,.28)`,
badge grado a micro-capsula. **Hero card** 26px con `blur(26px) saturate(190%)`,
riflesso `inset 0 1px 0 rgba(255,255,255,.32)`, sigla **34px/900 tabular**,
orario tabulare, ring tonale con drop-shadow. Widget affiancati/squadra a
**24px** con medaglioni circolari e barre 8px. Banner bacheca in Dashboard come
*Live Activity* ambra/rossa con riflesso.

**Contatti** — la rubrica (`#pag-pers`, `#pag-membri`) diventa **Inset Grouped**
anche se è una `<table>`: `border-collapse: separate`, card `--ios-card-bg`
18px, header 11px uppercase, separatori `0.5px`, avatar 40px circolari, azioni a
pillola (`--glass-bg-subtle`, testo accento).

**Report** — tab come **UISegmentedControl** (`#rep-tabs .rep-tab` 999px, attivo
bianco/card con ombra), `.rep-count-card` 18px con numeri **26px/800 tabular**,
CTA a pillola.

**Comando** — `#pg-comando-wrap > div` (i banner sono generati con style inline)
→ **22px**, bordo `--ios-sep`, riflesso interno, padding 14/16; pulsanti a
pillola con `scale(.96)` al tap; Approva verde `#34C759`, Rifiuta rosso tonale
`rgba(255,59,48,.14)`, tag `URGENTE` rosso.

**Verifica.** `ios31probe` **7/7 PASS**: header dash (24px/46px), hero
(26px/34px/blur 26), widget 24px, rubrica 18px su card iOS, tab report 999px,
banner comando 22px, e **regressione §30** (top bar 56px/blur 26, navbar 62px,
tesserino assente). `npm test` verde, `node --check app.js` OK, graffe CSS
**2111/2111**, UTF-8 pulito.

**Nota di trasparenza.** Le parti che richiedevano *nuovo markup* (anelli SVG
concentrici nel Report, nuova griglia 2×2 con widget aggiuntivi, badge "In
servizio · mancano 2h 15m", raggruppamento per lettera della rubrica) sono state
mappate sui componenti già presenti (hero card + widget esistenti, `.rep-*`,
righe tabella): il restyling è completo sul piano visivo, mentre la
riorganizzazione strutturale del DOM resta un passo separato per non toccare
`renderDash`/`renderRep`/`renderComando` in questa tornata.


## §32 · Calendario senza "+", sezione Aspetto iOS 27 (v5.2.1)

**1 · Rimosso il "+" sul giorno.** In `_renderCalInterno` non viene più generato
il `<button class="cal-add">` dentro la cella: la griglia resta pulita come
nell'app Calendario iOS. L'aggiunta passa **solo** dal pannello dettaglio
(`+ Turno`, `Dettaglio`, `Condividi`) e dai pulsanti globali. Le regole CSS
`.cal-add` restano innocue (nessun elemento da stilizzare).
Verificato: `#cal-wrap .cal-add` = **0**, pannello con `+ Turno` presente.

**2 · Sezione Aspetto con navigation bar.** Nuovo header `.ios-sec-head` sticky
all'inizio di `#sec-temi` (margini negativi per annullare il padding di
`.imp-sub`): **Annulla** a sinistra (`caricaTema()` + chiusura sezione, scarta
la preview), titolo **"Aspetto"** 17px/700 centrato, **Salva** a destra in
grassetto `var(--ios-accent)` (`salvaTemaInline()`). Rimosso il vecchio bottone
`#btn-salva-tema-inline` («✓ Applica tema»). Card tema a **20px**, padding 14,
altezza 112, anteprima verticale vetrata (`::before` 54px), anello
`2px var(--ios-accent)` + check sul tema attivo. Blocco comportamento
(`#tema-comp-btns`) come segmented pulito senza box grigio squadrato.
Verificato: header presente, `#btn-salva-tema-inline` **assente**, Salva
`700`/`rgb(0,122,255)`, card `20px/112px`, segmented `999px`.

**3 · Dashboard/Colleghi/Report/Comando** — restano quelli di §31 (header
identità 24px, hero 26px con ring, widget 24px, rubrica Inset Grouped, tab
report segmented, banner comando 22px con Approva/Rifiuta): la verifica §32 li
ricontrolla in regressione.

**4 · Servizio** — griglia avatar 64px/4 colonne con anello `#007AFF`, tesserino
ATE assente, top bar 56px/blur 26 con Control Pill, navbar 62px a capsula:
tutti riverificati.

**Verifica.** `ios32probe` **5/5 PASS**: nessun `.cal-add` e dettaglio con
`+ Turno`; header Aspetto (Salva 700 accento, vecchio bottone assente); card
tema 20px/112px; segmented 999px; regressione (banner comando 22px, top bar
56px/blur 26, navbar 62px, tesserino assente, avatar 64px). `npm test` verde,
`node --check app.js` OK, graffe CSS **2124/2124**, UTF-8 pulito.
Evidenze: `shot-i32-cal.png`, `shot-i32-temi.png`.


## §33 · Galaxy Fold / schermo esteso, pulizia e rifinitura finale (v5.3.0)

**1 · Motore Fold (`app.js`) + controllo in Impostazioni.**
`ct_fold_mode` con tre valori: `auto` (default), `expanded`, `compact`.
`_aggiornaFoldMode()` calcola `data-fold` su `<html>` e si aggancia a
`resize`, `orientationchange`, `window.visualViewport` e
`navigator.devicePosture` (se disponibili); larghezza ≥ 680 px = `expanded`.
`setFoldMode(m)` persiste la scelta, riapplica il layout, vibra e mostra un
toast. Chiamata al `DOMContentLoaded`. In **Aspetto** (sotto *Comportamento
tema*) nuovo segmented `#fold-mode-btns`: **Auto · Fold aperto · Compatto**.

**2 · Layout iPadOS (`html[data-fold="expanded"]`, §33 in `style.css`).**
- **Dashboard**: griglia `1.15fr / 1fr`; hero card sticky a sinistra,
  `#wdg-container` sticky a destra.
- **Calendario**: vero **split-view** `1.1fr / 0.9fr` — griglia a sinistra,
  **pannello giorno sticky a destra** (`#cal-wrap{display:contents}` +
  `.cal-detail{grid-column:2; grid-row:1/span 30; position:sticky}`), senza
  alcun popup.
- **Rubrica** (`#pag-pers`, `#pag-membri`): `max-width: 960px` centrata.
- **Impostazioni / Report**: `max-width: 820px`; temi su **4 colonne**
  (verificato: `182px ×4` a 900 px di viewport).
- **Modali**: iPadOS form sheet **centrato** (28px, `max-width:540px`, 84vh)
  per `#m-turno`, `#m-mod-turno`, `#m-todo`, `#m-agenda`, `#m-straord`,
  `#m-profilo` (picker esclusi).
- **Avatar studio**: **6 colonne** su Fold aperto.
- `compact`: dashboard e calendario tornano a colonna singola (invariato).

**3 · Rifinitura (già consolidata, riverificata).** Vista giorno integrata anche
su smartphone (`calSelGiorno`, nessun popup), nav bar Apple nei modali
(Annulla/titolo/Salva `#007AFF`), griglia avatar 4 colonne con anello
`#007AFF` + ✓.

**Pulizia.** `aggiornaFocus()` è **rimasto come stub** (`// Focus Mode rimossa`)
perché le due chiamate residue (righe ~4333 e ~11697) servono ad aggiornare la
hero card: rimuoverlo sarebbe una regressione funzionale → documentato invece
che eliminato. Le chiavi legacy (`ct_focus_mode`) vengono **rimosse all'avvio**
senza errori. Il tesserino ATE è assente dal DOM (§30) e `cal-add` non è più
generato (§32).

**Verifica.** `ios33probe` **5/7** con due misure non conclusive per artefatti
headless (sezione temi chiusa → `display:none`; timer concorrenti sulla lettura
di `data-fold`), poi **rientrate**: sonda dedicata con `ct_fold_mode='expanded'`
e viewport 900 px → `data-fold=expanded` e temi `182px ×4`. Restano verdi:
`F_auto` (auto→compact a 430 px), `F_dash` (grid 2 colonne), `F_cal` (grid +
`.cal-detail` in colonna 2 sticky), `F_sheet` (form sheet centrato, 28px,
`max-width:540px`) e `Z_regressione` (top bar 56 px, navbar 62 px, tesserino
assente, segmented presente). `npm test` verde, `node --check app.js` OK,
graffe CSS **2142/2142**, UTF-8 pulito.


## §34 · App Shell nativo, rimozione Fold JS, hardening sicurezza (v5.3.1)

**1 · App Shell (blocco viewport, fondo di `style.css`).** `html, body` →
`position:fixed; inset:0; overflow:hidden/clip; overscroll-behavior:none`;
`#pg-app` flex column a `height:100%`; `.hdr` `flex:0 0 auto` 56px;
`.body` `flex:1; min-height:0; overflow:hidden`; **unico scroll in
`.cont`** (`overflow-y:auto`, `-webkit-overflow-scrolling:touch`,
`overscroll-behavior-y:contain`, padding-bottom 104px + safe-area).
Verificato in Chrome: `html=fixed`, `hdr=56px`, `cont=auto` — l'app non scorre
più come una pagina web.

**2 · Fold JS rimosso.** Eliminati da `app.js` `_foldPref`, `_foldWide`,
`_aggiornaFoldMode`, `setFoldMode` e i listener `resize`/`orientationchange`/
`visualViewport`/`devicePosture`; rimosso il segmented `#fold-mode-btns` da
Impostazioni; rimosse da `style.css` tutte le regole `html[data-fold="…"]`
(§33) che alteravano l'altezza delle pagine. Residui: **0** (`data-fold`,
`setFoldMode`, `fold-mode`), attributo `data-fold=null`. Resta la sola pulizia
della chiave legacy `ct_focus_mode` all'avvio.

**3 · Responsive nativo (solo CSS).** `@media (min-width: 680px)`: figli delle
pagine con `max-width:760px` centrati **dentro** lo scroller, `.tema-grid-2` a
4 colonne, `.avm3-grid` a **6 colonne**. Nessun JS, nessuna alterazione del
contenitore di scroll.

**4 · Hardening sicurezza (lato codice).**
- **`firestore.rules`**: già RBAC rigoroso (`signedIn()`, `isApproved(reparto)`,
  `isCommand(reparto)`, `isSuperAdmin()`, `ownsTurn()`, campi protetti in
  `update`) su `/utenti/{uid}` (collezione reale del progetto, non `/users`).
  Aggiunto **default-deny** `match /{document=**} { allow read, write: if false; }`.
- **Sessione**: `setPersistence(auth, browserLocalPersistence)` esplicito in
  `firebase-manager.js`, con `catch` non bloccante.
- **Logout radicale**: `_nfPurgeLocalData()` chiamata da `AuthModule.logout()`:
  `localStorage.clear()` con allowlist di sole preferenze estetiche
  (`ct_tema`, `ct_font`, `ct_lang`, `ct_trasp`, `ct_bg_tr`),
  `sessionStorage.clear()`, cancellazione di **tutte le Cache API** e delete di
  **tutti gli IndexedDB**. Esposta anche come `AuthModule._purgeLocalData()`.
- **App Check / restrizioni API key**: impostazioni di console, non di codice
  (vedi nota finale).

**Verifica.** Sonde runtime: `S_shell`, `S_cont`, `S_nofold`, `S_mq` → **4/4
PASS**. Statico: graffe CSS **2133/2133**, UTF-8 valido su `style.css`,
`index.html`, `app.js`, `firebase-manager.js`, `firestore.rules`;
`node --check` OK; `npm test` verde. Non verificati in headless (harness inline
non concluso per escaping): media query a ≥680 px e purge a runtime → da
validare su dispositivo/DevTools.




## §35 · Verifica conteggio ore: straordinari, salvadanaio, studio (audit)

Richiesta: ripristinare eventuali ore rotte da pulizie/restyling. **Esito: nessun
bug trovato — il codice non è stato modificato** (quindi nessun bump di versione:
resta v5.3.1). Ecco cosa è stato misurato, per tracciabilità.

**Funzioni (15/15 presenti, `app.js`)** — `salvadanaioOre` (9614), `_minLabel`
(9541), `_salvConsumoAdd` (9619), `_salvConsumoRemove` (9630), `salvaStraord`
(10241), `salvaChiusuraMese` (10119), `getPermessoStudioSummary` (206),
`renderPermessiStudio` (233), `attivaPermessiStudio` (243), `_studioIsMyPid`
(152), `_STUDIO_ORE_TURNO` (142), `_consumaRecuperoOreTurno` (283),
`_restituisciRecuperoOreTurno` (295), `renderWidgetProssimo` (12756),
`renderStraord` (9747). Nessun riferimento orfano.

**Calcoli (sonda runtime con seed: 1h 30m + 0h 45m oggi)**:
- `_minLabel(90)` = `1h 30m`, `_minLabel(0)` = `0h 00m`, `_minLabel(135)` =
  `2h 15m` → formattazione uniforme, aritmetica in **minuti interi**;
- `salvadanaioOre().corrente.minLavorate` = **135** (nessun errore di virgola
  mobile);
- Report: `#straord-totale-hdr` = **2h 15m**, `#salv-hd-tot` = "disponibili
  0h 00m" (coerente: nel seed non ci sono chiusure a recupero);
- Dashboard: `#wstr-ore-oggi` = **2h 15m**, `#wstr-bar-lbl` = "2h / 20h
  mensili", `#wstr-salv-val` = "0h 00m";
- Permessi studio: `#studio-rimanenti` = "0 h" (monte vuoto nel seed) senza
  errori; il conteggio usa `_STUDIO_ORE_TURNO` (6h) e `_studioIsMyPid`.

**Filtro utente**: `_isMioTurnoStrict` e `_studioIsMyPid` presenti e usati nei
conteggi personali (nessuna ore di omonimi).

**DOM/CSS (11/11 visibili)**: `#wstr-ore-oggi`, `#wstr-mese-val`,
`#wstr-bar-fill`, `#wstr-bar-lbl`, `#wstr-salv-val`, `#straord-totale-hdr`,
`#straord-netto-hdr`, `#salv-hd-tot`, `#studio-rimanenti`, `#studio-dettaglio`,
`#studio-progress` → tutti con `display ≠ none`, `visibility ≠ hidden` e
`font-size ≥ 9px`. Solo `#studio-rimanenti` (28px) e `#studio-progress` hanno
regole dedicate (§31) e non nascondono nulla.

**Aggiornamento in tempo reale (già cablato)**: `renderStraord()` termina con
`renderWidgetProssimo(me)` + `renderSalvadanaio()` (9836/9838), quindi
`salvaStraord`/eliminazione/chiusura mese aggiornano subito widget e tab.
`AppState.on` è registrato per `change:ct_t`, `change:ct_p`, `change:ct_me`,
`change:ct_ag`, `sync:complete` (2468-2495). `saveFeriePool()` ridisegna anche
la lista ferie (§22). Errori JS durante le prove: **nessuno**.

## §36 · Fix reale del conteggio ore (v5.3.2)

Le funzioni esistevano ma **nell'uso reale le ore restavano a zero**. Ispezione
end-to-end (`localStorage` → `_straordLoadFirebase` → render) e tre cause
effettive, tutte corrette:

**1 · Cache in memoria che bloccava il ripristino (causa principale).**
`_straordLoadFirebase(prof)` usciva subito se `window._straordFbKey` coincideva
con la chiave del cloud. Dopo un **logout** (§34 fa `localStorage.clear()`) o su
un nuovo dispositivo, il locale è vuoto ma la chiave in memoria resta valorizzata
→ al login successivo (stessa SPA, senza refresh) **nessun dato veniva
ripristinato**: tutte le ore a zero, per sempre.
Rimedio: se `lsG('ct_straord')` è vuoto la cache viene invalidata, il cloud
ripopola lo storage e si ricalcola la chiave. Inoltre `_nfPurgeLocalData()`
azzera `_straordFbKey`/`_straordPushKey` al logout.

**2 · Date in formato non ISO → voci scartate dai filtri mese.**
`renderStraord`, `renderWidgetProssimo`, `_salvCalcola` e `condividiStraordWA`
confrontano `String(v.data).slice(0,7)` / `startsWith('YYYY-MM')`. Una voce con
`DD/MM/YYYY` (import/legacy) finiva in un bucket inesistente → ore invisibili.
Rimedio: `_nfNormDataISO()` + normalizzazione **in sola lettura** dentro
`_salvVociLavoro` (copia della voce, storage intatto).

**3 · Widget Dashboard non rinfrescato.**
`renderWidgetProssimo()` (che scrive `#wstr-ore-oggi`, `#wstr-mese-val`,
`#wstr-bar-*`, `#wstr-salv-val`) non era invocata all'apertura della Dashboard né
dopo il load dal cloud: i valori restavano quelli del primo paint.
Rimedio: helper `_nfRenderOreUI()` (renderStraord + renderSalvadanaio +
renderWidgetProssimo, robusto anche senza `ct_me`) chiamato da
`_straordLoadFirebase`, da `vaiBN('dash')`, dal listener `change:ct_t` e da
`sync:complete` (prima degli altri render).

**Verifica (`ore36probe`, 5/5 PASS)**, simulando il caso reale:
- storage **vuoto** + `_straordFbKey` sporca + profilo cloud con 1h30 →
  `R_restore` PASS (locali=1, 90 min) e `R_widget` PASS (`#wstr-ore-oggi` =
  **1h 30m**);
- voce con data `DD/MM/YYYY` → `R_date` PASS (normalizzata a `2026-11-19`,
  45 min contati);
- `_nfRenderOreUI()` dopo la sostituzione dei dati → `R_dash` PASS (`0h 45m`);
- `R_err` PASS: nessun errore JS.
`node --check app.js` OK, `npm test` verde, graffe CSS invariate.
Cache-bust `app.js?v=5.3.2`, SW `c-turni-v5.3.2`.


**Nota sul falso negativo**: il test automatico `O_widget` segnala FAIL pur

## §37 · Fix conteggio Permessi Studio (v5.3.3)

`#studio-rimanenti` restava a **150 h** anche usando ore: il filtro contava i
turni solo con `t.tipo === 'studio'` **e** solo via `t.pid`.

**Correzioni in `app.js`**
- `_isTurnoStudio(t)`: turno studio se `tipo === 'studio'` **oppure**
  `codice === 'PSTUDIO'` (import e turni rapidi usano entrambe le forme).
- `_studioTurnoMio(t, me)`: confronto su **tutti** gli identificativi validi —
  `t.pid`, `t.uid`, `t.ownerUid`, `t.userId` contro `me.id`, `me.uid`,
  `me.myPid`, `ct_my_pid` — con risoluzione della persona in `ct_p` per uid/id e
  **guardia anti-omonimo** `_nfTurnoDiAltroNome()`.
- Anno estratto con `_nfNormDataISO()` (supporta `YYYY-MM-DD` e `DD/MM/YYYY`):
  `parseInt(dataIso.slice(0,4),10) === anno`.
- `usati = turniStudioUtente.length * (Number(window._STUDIO_ORE_TURNO) || 6)`,
  `rimanenti = max(0, monte - usati)`, più `eccedenza`, `turni`, `oreTurno`.
- `renderPermessiStudio()` aggiorna `#studio-rimanenti` (`138 h`),
  `#studio-dettaglio` (`12 h utilizzate su 150 h`, con eventuale eccedenza) e
  `#studio-progress` (`min(100, usati/monte*100)%`), leggendo sempre `ct_t`
  freschi.
- Refresh garantito: `renderPermessiStudio()` chiamato in **`salvaTurno`,
  `salvaModTurno`, `eliminaTurnoMod`, `delTurno`** (4 punti), nel listener
  `change:ct_t`, in `sync:complete` e dentro `_nfRenderOreUI()`; l'apertura
  della sezione *Ferie & Licenze* lo invoca già dal markup.

**Verifica (`studio37probe`, 5/5 PASS)** con seed realistico (monte 150,
2 turni miei — uno `tipo:'studio'`, uno `codice:'PSTUDIO'` con data
`DD/MM/YYYY` e solo `uid` — 1 turno del collega, 1 dell'anno scorso):
- `S_calc`: monte **150**, usati **12**, rimanenti **138**, turni **2**
  (collega e anno precedente esclusi);
- `S_ui`: `#studio-rimanenti` = **138 h**, `#studio-dettaglio` =
  **12 h utilizzate su 150 h**;
- `S_prog`: barra all'**8%**;
- `S_live`: aggiungendo un turno studio → **132 h** subito;
- `S_antiomonimo`: aggiungendo un turno studio del **collega** → resta **132 h**.

## §38 · Dashboard iOS 27 ricostruita da zero (v5.4.0)

`#pag-dash` riscritta in 6 blocchi (Today View + Apple Widgets in Liquid Glass),
mantenendo **tutti gli id** usati da Firebase/calcoli/anti-omonimia (61 → 58:
rimossi solo quelli richiesti) e l'App Shell bloccata.

**Struttura**
1. **Header identità** (`#dash-hero-head`): avatar 46px, saluto 13px, Nome e
   Cognome 24px/800 `-0.6px`, capsula grado + nuovo `#hero-reparto-badge`.
2. **Live Activity** `#bacheca-dash` (già condizionale, `display:none` senza
   avvisi) + `#widget-alert`.
3. **Hero 4x2** `#hero-card`: mini-pillola meteo in alto a destra
   (`.hero-meteo-pill` con `#hero-meteo-ico/temp/citta`; i dettagli
   `desc/umi/vento` restano nel DOM per il JS ma nascosti), ring SVG
   `#hero-ring-fill`, `#hero-sigla`, `#hero-orario` tabulare e **nuova pillola
   di stato live** `#hero-live-pill` («In servizio · mancano Xh Ym» / «Inizia
   alle …» / «Turno concluso» / «Giornata libera»), calcolata in
   `aggiornaHeroCard()`.
4. **Griglia 2×2** (`#wdg-container` → `display:grid` 1fr/1fr): sinistra
   `#widget-prossimo` (straordinari + `+` circolare + barra + salvadanaio),
   destra **nuovo `#widget-saldi`** (`#wsaldi-ferie`, `#wsaldi-studio`,
   `#wsaldi-studio-bar`) alimentato da `renderWidgetSaldi()` con
   `getFeriePool` + `getPermessoStudioSummary`; tap → Ferie & Licenze.
   Settimana, squadra, agenda+promemoria, alert, scadenze e dino a tutta
   larghezza (`grid-column: 1/-1`).
5. **Orizzontali**: `#widget-settimana` (7 colonne fluide) e
   `#widget-squadra-turni` **senza più la tabella** `#tb-oggi`: solo
   `#w-squadra-list` a scorrimento con medaglioni circolari.
6. **`#dash-ag-td`**: agenda (`#wag-list`) + promemoria (`#wtd-list`) in
   un'unica card Liquid Glass 24px; in fondo il pulsante
   `#btn-dash-edit` che apre il foglio `#dash-organizza-panel` («Modifica
   Dashboard», riuso di `#dop-list`).

**Rimossi dalla Dashboard**: titolo `Dashboard / Panoramica generale`, barra
`#btn-dash-lock` («🔒 Layout bloccato»), maniglie `.wdg-drag-handle`,
`#wdg-resize-tooltip` e la tabella `#tb-oggi`.
**Guardie aggiunte** (nessun `null` reference): `renderOggi()` esce se manca
`#tb-oggi`; `initWidgetResize()` esce se manca `#wdg-resize-tooltip` (quindi non
inietta più handle).

**Verifica (`dash38probe`, 9/9 PASS)** con dati reali seminati (profilo, pool
ferie 30 gg, monte studio 150h, 1 turno studio):
- `D_blocchi` – tutti i 9 nodi chiave presenti; `D_grid` – grid a 2 colonne;
- `D_legacy` – `#tb-oggi`, `#btn-dash-lock`, tooltip, drag-handle e `<h1>`
  assenti; `D_legacy_safe` – `renderOggi()`/`initWidgetResize()` non lanciano e
  nessun handle viene iniettato;
- `D_hero_live` – pillola di stato valorizzata («Turno concluso» con turno
  06:00-12:00);
- `D_saldi` – **30 gg** ferie e **144 h** studio (150 − 6) nel widget Saldi;
- `D_edit` – foglio Modifica Dashboard apre (`block`) e chiude (`none`);
- `D_blur` – **9 superfici** in vetro, **0 `backdrop-filter` annidati**;
- `D_err` – nessun errore JS.
`node --check app.js` OK, `npm test` verde, graffe CSS **2164/2164**, UTF-8
valido. Evidenza: `shot-dash-ios27.png`.


`node --check app.js` OK · `npm test` verde · UTF-8 valido · 4 chiamate di
refresh inserite. Cache-bust `app.js?v=5.3.3`, SW `c-turni-v5.3.3`.

mostrando i tre valori corretti; il confronto era su stringa esatta
(`'2h 15m'`) e il markup contiene una spaziatura non-breaking. Non è un bug
applicativo.

## §39 — Hero card (meteo/sigla), dettaglio giorno iOS 27, Agenda rifatta (v5.4.1)

**1 · Hero card — fine della sovrapposizione meteo ↔ sigla.**
La pillola meteo era `position:absolute` in alto a destra e si sovrapponeva alla sigla (e troncava la città). Ora c'è una **riga dedicata** `.hero-top-row` (flex, `space-between`, gap 8, `margin-bottom:10px`) con l'etichetta `IL TUO TURNO OGGI` (11px/800 uppercase) a sinistra e la pillola meteo a destra con `position: static !important` (mai assoluta) e città `nowrap + ellipsis + max-width:140px`.
La sigla è adattiva: `#hero-sigla{font-size:clamp(20px,6vw,32px)!important;line-height:1.1;word-break:break-word;overflow-wrap:anywhere}` → `PSTUDIO`/`LICSTU` restano dentro la colonna dell'Active Ring (misurato: 30px a 430px di viewport, `word-break: break-word` attivo, **0 overlap** con la pillola).

**2 · Dettaglio giorno — "Il tuo turno" in evidenza + fasce per codice.**
La card del turno dell'utente (`_isMioTurnoStrict`) ha ora `.cal-my-shift` (`--ios-card-bg`, raggio 16, bordo 0.5px `--ios-sep`), badge **`TU`** blu iOS (`#007AFF`), sigla grande `.cal-my-sigla` (22px/900, tabular, nel colore del turno) e orario tabulare; gli altri turni del giorno sono raggruppati in 4 fasce con **conteggio** a destra (`.cal-grp-cnt`). La classificazione ora è per **codice** (`_calFascia`): `M/ML/OBBM` → Mattina, `P/PL/OBBP` → Pomeriggio, `N/S` → Notte & Sera, **tutto il resto** (`R/RR/L/PSTUDIO/LICSTU/937/104/LS/FEST/PERM`) → Riposi & Assenze — prima si deduceva dall'orario, quindi un `PSTUDIO` senza orario finiva in "Mattina".

**3 · Agenda riscritta (Apple Reminders + Calendar List).**
Markup `#pag-ag` ricostruito: header 28px/800, **4 Smart List cliccabili** (`Oggi`, `Programmati`, `Compiti`, `Comando`) che sono **filtri** (`_agSetFiltro`): tap → anello `2px` accento + sezione evidenziata, secondo tap → torna a *Tutti*; `_agApplicaFiltro` mostra/nasconde `#ag-section-{avvisi,agenda,compiti}`; la tile *Comando* ha il **puntino rosso** quando ci sono avvisi. Sezioni con header `APPUNTAMENTI`/`COMPITI` + pillola `+ Nuovo`, e **completati collassati** in fondo (`Completati (N) ›` → `_agToggleCompletati`). Rimossi `#ag-bento` (duplicato) e i doppi chip `#chip-ag-*` / `#tf-*-ag`.

**4 · Bug strutturale dell'app shell (trovato durante la verifica).**
Il DOM conteneva **due `</div>` di troppo** tra `#pag-ag` e `#pag-rep`: chiudevano `.cont` e `.body` a metà file, così **Report, Membri, Comando e Impostazioni** finivano figli diretti di `<body>` — fuori dall'app shell. Con `body{position:fixed;overflow:hidden}` (§34) quelle quattro pagine erano **non scrollabili** (`contScroll=false`, `impOverflow=0`). Rimossi i due tag: tutte le 9 `.pag` sono ora figlie di `.cont` e lo scroll funziona (`contScroll=true`).

**Verifiche** — `fix39probe` **12/12 PASS**: `H_row`, `H_meteo` (pos static, overlap false), `H_sigla`, `C_tu` (TU + PSTUDIO), `C_fasce` (Mattina 1 / Notte-Sera 1 / Riposi 1), `A_tiles` (4, oggi 2, programmati 2), `A_filtro`, `A_toggle`, `A_completati`, `A_legacy`, `A_struct`, `A_err`. `npm test` verde · `node --check app.js` OK · graffe CSS 2189/2189.
Cache: `style.css?v=5.4.1`, `app.js?v=5.4.1`, SW `c-turni-v5.4.1`.

## §40 — Riapertura libera dei mesi passati + saldo globale del salvadanaio (v5.4.2)

**Problema.** `salvadanaioRiapriMese()` rifiutava la riapertura se nel mese esistevano consumi (`kind:'consumo'`, giorni "Recupero ore") già generati con quelle ore: *«Ci sono giorni "Recupero ore" già generati con le ore di questo mese: elimina prima quei giorni dal calendario.»* L'utente era costretto a cancellare giorni dal calendario per correggere le ore di un mese passato, e le ore restavano "da destinare" senza poter essere smistate.

**1 · Riapertura sempre permessa.** Rimosso il blocco: si elimina il record `kind:'chiusura'` del mese e le ore tornano "da destinare". I consumi **non** vengono toccati (i giorni restano a calendario). `salvadanaioRiapriMese()` ora restituisce `{ ok, mese, minRipristinate, minSaldoNetto, minDeficit }` e rifiuta solo un mese che non risulta chiuso (messaggio, nessun crash).

**2 · Saldo globale in `_salvCalcola()`.** `minRecuperoTot` = somma di `minRecupero` di **tutti** i mesi chiusi; `minConsumatiTot` = somma di **tutti** i consumi; `minSaldoNetto = minRecuperoTot − minConsumatiTot` (può essere negativo); `minDisponibili = max(0, minSaldoNetto)`; `minDeficit = |minSaldoNetto|` se negativo; `giorniDisponibili = floor(minDisponibili / (oreG × 60))`. Esposti anche `minConsumatiTot` e `minSaldoNetto` in `salvadanaioOre()`.

**3 · UI (`renderSalvadanaio`).** Con `minDeficit > 0`: avviso discreto non bloccante `.salv-deficit` (⚠️ *«Saldo in scoperto di 6h 00m (riaperti/modificati mesi con ore già spese in giorni Recupero ore): richiudi il mese o accumula nuove ore per compensare.»*), `#salv-hd-tot` = «scoperto 6h 00m» in rosso, `#wstr-salv-val` = `-6h 00m` in rosso, valore grande in rosso. Il tasto «Crea giorno "Recupero ore"» resta **disabilitato** quando `minDisponibili < oreGiorno × 60` (con la nota «Servono 6h per un nuovo giorno»). Il blocco alla creazione era già in `apriCreaGiornoRecupero()`/`_consumaRecuperoOreTurno()`: ora è coerente con l'avviso.

**4 · Refresh unico.** Nuova `_salvDopoModifica()` = `_straordSyncFirebase()` + `_nfRenderOreUI()` (salvadanaio, straordinari, permessi studio, widget Saldi, widget prossimo turno). Chiamata da `riapriMeseSalvadanaio()`, `salvaChiusuraMese()`, `salvaStraord()` ed `eliminaStraord()`.

**Verifica (`fix40probe`, 11/11 PASS)** — flusso completo su un mese passato (10h):
`F1_chiusura` (600 min a recupero) → `F2_consumo` (giorno 6h: consumati 360, disponibili 240, 0 giorni) → `F3_riapri` (**ok=true**, netto **−360**, deficit **360**, disponibili 0) → `F3_intatto` (consumo conservato, mese non più chiuso, 600 da destinare) → `F4_aggiunta` (voce +30m: lavorate 630) → `F5_ui_deficit` (avviso, `-6h 00m`, `#salv-hd-tot`=«scoperto 6h 00m», tasto disabilitato) → `F6_richiusura` (630 a recupero → netto 270, deficit 0) → `F6_ui_ok` (`4h 30m`, nessun avviso, tasto disabilitato perché < 6h) → `F7_consumo_intatto` → `F8_nonchiuso` (errore pulito) → `F9_err` (0 errori JS).
Regressioni: `fix39probe` 12/12, `nftest` (identità/licenze/mesi) tutta verde. `npm test` verde · `node --check app.js` OK · graffe CSS 2192/2192.
Cache: `style.css?v=5.4.2`, `app.js?v=5.4.2`, SW `c-turni-v5.4.2`.

## §41 — Auto-aggiornamento silenzioso + foglio "Novità & Fix" (v5.5.0)

**Problema.** La PWA restava su versioni vecchie: l'`install` non chiamava subito `skipWaiting()`, la `fetch` era cache-first anche su `app.js`/`style.css` e nessun `reg.update()` veniva invocato dopo l'avvio. La versione visibile (`v5.0 beta`) non era più allineata al codice.

**1 · Service Worker anti-stale (`firebase-messaging-sw.js`, riscritto — 131 righe).**
- `CACHE_NAME = 'c-turni-v5.5.0'`; **`self.skipWaiting()` in `install`** e, in `activate`, **cancellazione di tutte le cache ≠ CACHE_NAME** + `clients.claim()`.
- Strategia: **network-first** (`fetch(req, {cache:'no-cache'})`) per navigazione/HTML, `.js`, `.css`, `.json`/manifest — con fallback alla cache solo offline; **cache-first + revalidate** per immagini/font; 503 di cortesia se offline senza copia.
- Mai toccati Firestore/Auth/API esterne: si esce subito se `url.origin !== self.location.origin` o se l'URL contiene `firestore|identitytoolkit|googleapis|securetoken`.
- `message {type:'SKIP_WAITING'}` come ulteriore via di attivazione. FCM/`notificationclick` invariati.

**2 · Motore auto-update (`app.js`, in testa).**
- `register(..., { scope: _swBase.pathname, updateViaCache: 'none' })`.
- `reg.update()` all'avvio, su `visibilitychange → visible` e **ogni 20 minuti** (`_nfSWTimer`).
- `reg.waiting` → `postMessage({type:'SKIP_WAITING'})` (anche su `updatefound` → `state === 'installed'`).
- `controllerchange` → `_nfForzaReload()`: **guardia anti-loop** `_nfSwGuardOk()` (timestamp `ct_sw_reloaded_at`, min 10 s tra due reload) + flag locale `_nfReloading`; toast «Aggiornamento completato…» e `location.reload()`.
- **Protezione dati:** se `_nfModaleAperto()` (`m-turno`, `m-mod-turno`, `m-agenda`, `m-todo`, `m-straord`, `m-chiusura-straord`, `m-profilo`, `m-import`, `m-bacheca` con `.on`), il reload è rimandato e compare il banner `.nf-upd-banner` («Nuova versione pronta · Aggiorna ora»); un listener di click + `visibilitychange` riprende il reload appena i modali sono chiusi. Nessuna cancellazione di `localStorage`/dati utente.

**3 · Foglio "Novità & Fix" (`#m-whats-new`).**
- Sorgente unico: `CT_APP_VERSION = '5.5.0'` + `CT_CHANGELOG` (5 voci con icona/badge/titolo/descrizione) in testa ad `app.js`.
- `_nfWhatsNewMaybe()` è agganciato a `_hideOverlay()` (cioè **solo ad app visibile**, mai sopra il login), ignora se `localStorage.ct_seen_version === CT_APP_VERSION`, e aspetta se un modale è aperto. `chiudiWhatsNew()` scrive `ct_seen_version` → **una sola volta per versione**.
- Design iOS 27: `.wn-box` 26px su `--ios-card-bg` con bordo `--ios-sep`, pillola versione, titolo 22px/800, data, elenco con icone circolari e badge (`Fix` in ambra), CTA piena `--ios-accent` 48px/14px. Coerente con gli 8 temi.
- **Accesso manuale:** la riga *Versione* in `#pag-imp` è tap → `apriWhatsNew()`; nuova riga *Controlla aggiornamenti* → `_nfControllaAggiornamenti()` (feedback con `toast` e sottotitolo «Controllo in corso…»). Sostituisce il vecchio `#m-novita` (mantenuto l'alias `chiudiNovita()`).

**4 · Allineamento versione:** `CT_APP_VERSION` = `5.5.0`, `style.css?v=5.5.0`, `app.js?v=5.5.0`, `firebase-manager.js?v=5.5.0`, `CACHE_NAME='c-turni-v5.5.0'`, `<title>` e riga Versione aggiornati.

**Verifica** — `fix41probe` **9/9 PASS**: `V_align` (app 5.5.0 = query `?v=5.5.0`, 5 voci), `V_loop` (1° reload permesso, 2° entro 10 s negato), `V_modal` (rileva `#m-turno.on`), `V_banner` (un solo banner con «Aggiorna ora»), `V_wn_render` (5 item + 5 badge + `v5.5.0`), `V_one_shot` (con versione già vista **non** si apre, con versione nuova **sì**), `V_seen_saved` (`ct_seen_version=5.5.0` e foglio chiuso), `V_api`, `V_err` (0 errori JS). Regressioni `fix39probe` 12/12 e `fix40probe` 11/11 verdi. `node --check` OK su **entrambi** i file JS; `npm test` verde; graffe CSS 2213/2213.

## §42 — Turni personalizzati, turni consorziati CM/CML/CP/CPL, menu "Nuovo Turno" e multi-giorno (v5.6.0)

**1 · Turni personalizzati — causa del prefisso `custom_`.**
Il pulsante di un turno personale chiamava `setTurnoRapido('custom', 'custom_'+codice)`: la sigla sporca finiva in `#mt-turno-codice` e `salvaTurno` la ricavava da `tp` (che valeva `'custom'`, quindi **non** conteneva il prefisso) → il turno veniva **salvato** con `codice: 'custom_XXX'` e mostrato così in calendario, hero card, badge e dettaglio. Lo stesso in `#m-mod-turno` (`setModTurnoTipo('custom_'+codice, …)` scriveva `tipo: 'custom_XXX'`).
Rimedi:
- nuovo `_nfCodPulito(cod)` = `String(cod).replace(/^custom[_\s-]+/i,'').trim()` — unico punto di normalizzazione, usato da `_tipoEffettivoTurno`, `_tcFindByCodice`, `tbdg`, `_calFascia`, hero card, `setTurnoRapido`, `salvaTurno`, `aggOraNativaDaTipo` e import Excel;
- `setTurnoRapido('custom', <sigla pulita>)`, `setModTurnoTipo('custom', <sigla pulita>)`;
- `salvaTurno` ricava `tipo='custom'` **dalla definizione** in `ct_turni_custom` (non dal prefisso);
- `_nfMigraCodiciCustom()` al `DOMContentLoaded`: riscrive **solo** il prefisso dei turni già salvati (nessun turno perso) e sincronizza.

**2 · Lavorativo vs assenza.** Nuovo `_turnoLavorativo(t)` (rispetta `t.lavorativo`, poi tipo/codice) usato da: hero card (`In servizio` solo per turni lavorativi; per un'assenza la pillola mostra il nome dell'assenza), `_calFascia` (un non-lavorativo va sempre in *Riposi & Assenze*), maturazione recuperi festivi (`checkFestivoTurno`). I personalizzati salvano `lavorativo: true` (o `false` se la definizione ha `lavorativo:false`).

**3 · Consorziati CM/CML/CP/CPL.** Aggiunti a `_CODICE_TO_TIPO`, `_codiceToTipo`, `_TIPO_LABEL/_COLOR/_ICO_EXT`, `_TURNO_ICO_HERO`, `_TURNO_SIGLA`, `_TURNO_ATMOSFERA`, `_PRESET_ORA` (CM 07–13, CML 08–14, CP 13–19, CPL 14–20) e alla mappa **interna** di `parseSheet` (`cM2`/`oM`/`_orario`): senza quest'ultima l'import Excel li scartava.
Nuova sezione facoltativa `#mt-consorziata-box` (visibile solo con CM/CML/CP/CPL) con `#mt-cons-caserma` e `#mt-cons-collega`; i valori finiscono in `t.consorziataCaserma` / `t.consorziataCollega` e sono mostrati dal badge `#hero-cons-badge` in Dashboard (e nel dettaglio giorno via `_calTipoInfo`).

**4 · Menu "Nuovo Turno".** Sostituite le 3 righe irregolari (6/6/6 con OBBM/OBBP sparsi) con **4 categorie** `.mt-cat` + micro-intestazione e griglie `.mt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}`: *Turni di Servizio* (M ML P PL N S), *Turni Consorziati* (CM CML CP CPL), *Riposi, Licenze & Permessi* (R RR L LICSTU PSTUDIO 937 104 LS FEST CORSO ESAME RECUPERO ORE), *I Miei Turni Personalizzati*.
La quarta è renderizzata **a ogni apertura** da `_renderTurniCustomGrid()` (nome pulito, emoji e colore dell'utente, `+ Crea` quando vuota e sempre in coda per aggiungerne): il `<div id="mt-custom-grid">` è nell'HTML, quindi zero manipolazioni fragili del DOM.

**5 · Multi-giorno.** `_turniMultiPreview()` riscritta: mostra *«Verranno inseriti N turni (M colleghi × G giorni)»* con l'intervallo `gg/mm/aaaa → gg/mm/aaaa`, e funziona anche in modalità giorno singolo. `salvaTurno` propaga su **ogni** giorno `codice` pulito, `lavorativo`, `consorziataCaserma/Collega` e note, per qualunque tipo (custom e consorziati inclusi). **Anti-duplicati**: se uno dei giorni ha già un turno per quel collega compare una conferma (`ctConfirm`, «Sostituisci») e, se accettata, il turno precedente viene rimosso restituendo i movimenti (ferie/937/recupero) prima di crearne uno nuovo — niente ore "appese".

**Verifica** — `fix42probe` **11/11 PASS**: `C_pulito` (`custom_MIO`→`MIO`), `C_migra` (2 normalizzazioni, `codice=SNSPEC`, `tipo=custom`), `C_lavorativo` (custom true / assenza false / CM true / R false), `C_fasce` (CM→matt, CP→pome, personalizzato 21:00→notte, assenza→rip), `C_menu` (4 categorie, 4 colonne, 2 personalizzati + `+`), `C_cons_ui` (box visibile solo per CM con orario 07:00-13:00), `C_multi_prev` («Verranno inseriti 4 turni» + range), `C_save_cons` (4 turni CM con caserma e collega), `C_save_custom` (2 giorni, sigla pulita, `lavorativo:true`, orario dalla definizione), `C_hero` (badge «Stazione CC Cogoleto · Maresciallo Bianchi», sigla CM), `C_err` (0 errori).
Regressioni: `fix39probe` 12/12, `fix40probe` 11/11, `fix41probe` 9/9. `npm test` verde (inclusa la nuova asserzione «consorziata riconosciuta da Excel»). `node --check app.js` e `node --check firebase-messaging-sw.js` OK · graffe CSS 2227/2227.
Cache: `style.css?v=5.6.0`, `app.js?v=5.6.0`, `firebase-manager.js?v=5.6.0`, `CACHE_NAME='c-turni-v5.6.0'`.

## §43 — Menu turni unificato in modifica + fix definitivo flicker/sparizioni (v5.7.0)

**1 · Un'unica griglia per `#m-turno` e `#m-mod-turno`.**
Estratta la definizione `_GRIGLIA_TIPI` (4 categorie: *Turni di Servizio*, *Turni Consorziati*, *Riposi/Licenze/Permessi*, *I Miei Turni Personalizzati*) e il renderer `_grigliaTipiHTML(mode)` + `_renderGrigliaTipi(boxId, mode)`; `mode='nuovo'` chiama `setTurnoRapido`, `mode='mod'` chiama `setModTurnoTipo`. I due modali ora rendono lo **stesso** markup: nel modale di modifica le 3 vecchie griglie irregolari (6/6/6 con OBBM/OBBP) sono state sostituite da `<div id="mmt-griglia-tipi">`, e `openM('m-mod-turno')` non inietta più righe a mano (era il punto in cui i due menu divergevano).
La sezione personalizzati è condivisa (`_renderTurniCustomGridFor(mode)` → `mt-custom-grid` / `mmt-custom-grid`) con sigla pulita, emoji e colore dell'utente; `_aggiungiOpzioniCustomAlSelect()` resta come alias che ridisegna **entrambe** le griglie.

**2 · Preselezione, consorziati e salvataggio in modifica.**
`apriModTurno()` rende la griglia, preseleziona il turno corrente (`_nfSelTipoBottone` cerca per `data-cod`, quindi funziona anche per `CM/CML/CP/CPL` e per i personalizzati) e popola `#mmt-cons-caserma`/`#mmt-cons-collega` mostrando il box solo se il turno è consorziato.
`setModTurnoTipo()` normalizza la sigla (`_nfCodPulito`), mostra/nasconde il box (`_nfMostraConsorziataFor('mmt', …)`) e applica l'orario giusto: preset configurati → orari ufficiali consorziati (`CM 07–13`, `CML 08–14`, `CP 13–19`, `CPL 14–20`) → definizione `ct_turni_custom`.
`salvaModTurno()` scrive `codice` **pulito**, `lavorativo` (dalla definizione o dal tipo), `consorziataCaserma`/`consorziataCollega` (rimossi se il tipo non è consorziato), sincronizza su Firestore e rinfresca subito Dashboard (`aggiornaHeroCard`), Calendario, dettaglio giorno e sheet.
⚠️ Bug CSS trovato in verifica: le regole `.mt-grid` erano scritte solo su `#m-turno`, quindi in modifica i bottoni si **impilavano** in una colonna. Aggiunte le regole `:is(#m-turno, #m-mod-turno) …` (griglia 4 colonne, tile 44px, consorziati tinti, box caserma/collega).

**3 · Anti-flicker / anti-sparizione.**
- **Debounce dei re-render**: `_nfBatchRender(key, fn, 90–120ms)` davanti a tutti i listener `AppState.on('change:ct_t' | 'change:ct_p' | 'change:ct_me' | 'change:ct_ag' | 'sync:complete')` — più eventi ravvicinati (login + sync + tab) producono **un solo** giro di render invece di ripetuti `innerHTML` nello stesso frame. Aggiunti anche `renderCal()` e `aggiornaHeroCard()` nei gruppi, dove mancavano.
- **`_nfSetHTML(el, html)`**: scrive solo se l'HTML è diverso (`data-nfh`) → zero lampeggio "vuoto" nei re-render identici; usata da `_renderGrigliaTipi`.
- **CSS**: nessun `backdrop-filter` annidato (rimosso da `.mhd`/`.mfoo` dei modali, platter dentro `#notif-drawer`, item della bottom bar, badge dentro la hero card, righe dentro le liste vetrate — il blur resta su Top Bar, capsula nav, hero card, modali, drawer); `.pag`/`.pag.on` **senza** animazione `pgIn` (era `opacity:0 → 1`, causa del flash al cambio tab) e `opacity:1 !important`; `backface-visibility:hidden` sulle superfici fixed/glass; `contain:none` e `will-change:auto` forzati su `.cont`, `.body`, `#pg-app` e `.pag` per non perdere i layer.

**Verifica** — `fix43probe` **12/12 PASS**: `M_griglia` (4 categorie, 4 colonne, CM e SNSPEC presenti in modifica), `M_presel_cons` (CM selezionato + caserma/collega/orario 07:00-13:00), `M_presel_custom` (SNSPEC selezionato, box consorziata nascosto), `M_cambio` (CP → box visibile e ore 13:00-19:00; R → nascosto), `M_save_cons` (codice CM, `lavorativo:true`, caserma/collega aggiornati), `M_hero` (badge Dashboard aggiornato), `M_trasforma` (M → CML con ore 08:00-14:00), `M_pulisci_cons` (tornando a M i dati consorziati spariscono), `F_noanim` (`animation:none`, `opacity:1`), `F_cont` (`will-change:auto`, `contain:none`), `F_blur` (nessun blur nel `.mhd` del modale, capsula nav ancora blur 28px), `F_sethtml` (secondo write identico saltato).
Regressioni: `fix42` 11/11 · `fix39` 12/12 · `fix40` 11/11 · `fix41` 9/9 · `npm test` verde · `node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2245/2245**.
Cache: `style.css?v=5.7.0`, `app.js?v=5.7.0`, `firebase-manager.js?v=5.7.0`, `CACHE_NAME='c-turni-v5.7.0'`.

## §44 — Dettaglio Giorno: una sola data + Caserma/Collega dei consorziati (v5.8.0)

**1 · Doppia data eliminata.**
La sheet giorno aveva **due intestazioni**: quella statica in `index.html` (`#sg-tit` con «📅 Giorno …», `+ Turno`, `✕`) e quella iniettata da `_iosSheetHeader()` (§28). Rimosso il blocco statico dal markup (8 righe, mantenuto `#sg-data`) e semplificato `_iosSheetHeader()` in **un solo header**: a sinistra la data formattata una volta (`Giovedì 26 Novembre`, **17px/700**), a destra la **pillola `+ Turno`** blu iOS (`.ios-sheet-pill`) e il tasto `✕`. Rimossa anche la scrittura `sgTit.innerHTML='📅 '+tit` in `mostraGiorno()`.
Nel **pannello integrato** (`.cal-detail`) resta un solo header: data 17px/700 (senza anno duplicato) + `+ Turno` in evidenza (`.cal-pill-primary`) e `Dettaglio`; tolto il bottone `Condividi` (superfluo, disponibile altrove). Verificato: `#sg-tit` non esiste più, `.ios-sheet-head` = 1, `.ios-sheet-date` = 1, occorrenze della data nel testo della sheet = **1**.

**2 · Caserma e Collega dei turni consorziati.**
Nuovo helper `_calConsLinee(t, compact)` (tutto `ctEsc`): nel **Dettaglio Giorno** la card "Il tuo turno" mostra `🏛️ <caserma>` e `👮 Con: <collega>` sotto l'orario, e ogni riga di collega consorziato ha la micro-riga `Consorziata · 🏛️ … · 👮 Con: …`. La card del giorno nella **sheet** (`#mg-turno`, raggruppata per tipo) mostra la stessa riga sotto l'intestazione del gruppo. La **Hero Card** usava già `#hero-cons-badge` (§42): riconfermato con dati reali.
Sanitizzazione verificata: una caserma contenente `<b>Cogoleto</b>` viene mostrata **come testo** (`&lt;b&gt;`), nessun nodo `<b>` creato.

**Verifica** — `fix44probe` **9/9 PASS**: `D_single` (1 sola data, `17px/700`, testo «Giovedì 26 Novembre»), `D_actions` (+ Turno primario, 2 pillole, nessun «Condividi»), `D_cons_mio` (Arenzano + «Con: Mar. Rossi»), `D_cons_colleghi` (micro-riga «Consorziata · … Cogoleto …», HTML escapato), `S_single` (header=1, date=1, 17px/700), `S_actions` (pillola + Turno, `#sg-tit` assente), `S_nodup` (data **1** volta nella sheet), `S_cons` (card sheet con caserma/collega), `H_cons` (badge Dashboard), `E_err` (0 errori JS).
Regressioni: `fix43` 12/12 · `fix42` 11/11 · `fix39` 12/12 · `fix40` 11/11 · `fix41` 9/9 · `npm test` verde · `node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2258/2258**.
Cache: `style.css?v=5.8.0`, `app.js?v=5.8.0`, `firebase-manager.js?v=5.8.0`, `CACHE_NAME='c-turni-v5.8.0'`.

## §45 — Filtro Calendario, straordinari a calendario, OBBM/OBBP, biometrico rimosso (v5.9.0)

**1 · Barra filtro nel Calendario.** In `_calIOSHeader()` (sotto i segmented Mese/Settimana/Elenco) c'è ora `_calFilterBar()`: pillole **Tutti · Solo i miei · ⚡**, più un `<select id="cal-fsel">` con i colleghi del reparto. Stato in `_calFiltro = { mode: 'tutti'|'miei'|'collega'|'straord', pid }`; `_calTurniGiorno(T, me, ds)` centralizza il filtro (`_isMioTurnoStrict` per "miei", `pid/uid` per collega, "giorni con straordinario" per ⚡) ed è usato da **griglia mensile**, **vista Settimana**, **vista Elenco** e **pannello Dettaglio** (`_calIOSDetail` usa `_tgDia` sia per "Il tuo turno" sia per l'elenco colleghi). Ogni cambio richiama subito `renderCal()`: nessun reload.

**2 · Straordinari nel calendario.** `_calStraordGiorno(ds)` somma solo le voci **normali** di `ct_straord` (`!kind`, data normalizzata con `_nfNormDataISO`), escludendo `chiusura`/`consumo`.
- **Cella**: badge discreto `.cal-straord` (`⚡ 1h 30m`, ambra, sotto i badge turno) — nascosto quando il filtro è "collega".
- **Dettaglio Giorno**: card `⚡ Straordinario registrato` con ore (`_minLabel`), nota `ctEsc` e pulsante ✎ → `modificaStraord(id)`.
- **Sheet giorno**: lo stesso blocco è accodato alla card `#mg-turno` via `_straordSheetHTML(ds)` (chiude la sheet e apre la modifica).

**3 · OBBM/OBBP ripristinati.** Aggiunti alla categoria *Turni di Servizio* di `_GRIGLIA_TIPI` (quindi **in entrambi** i modali, nuovo e modifica), a `_CODICE_TO_TIPO`/`_codiceToTipo`, `_TIPO_LABEL`/`_TIPO_COLOR` e alla mappa di `_nfSelTipoBottone`. Orari: `OBBM 07:00–13:00`, `OBBP 13:00–19:00`; `_turnoLavorativo` → true, `_calFascia` → **matt** / **pome** (verificato).

**4 · Accesso biometrico rimosso.** Eliminati da `index.html` il pulsante di login biometrico + link "Rimuovi accesso" (14 righe), il banner di enrollment (21 righe), la riga/sezione `row-biometric`/`sec-biometric` in Impostazioni (24 righe) e lo `<script src="biometric.js">`; **cancellato `biometric.js`** e rimossa la voce dall'`APP_SHELL` del SW. In `app.js` rimossi `BiometricModule.init()`, `_updateBioSettingsUI()` (36 righe), `BiometricModule.offerEnrollment()`, `AuthModule.loginWithBiometric()` (54 righe) e la chiamata in `aggUI()`. Aggiunta una **pulizia sicura** al boot: rimozione delle sole chiavi `localStorage` che iniziano con `ct_bio` (nessun dato di sessione/turni/straordinari toccata). `scripts/smoke.mjs` aggiornato (non elenca più `biometric.js`).
⚠️ *Incidente durante il lavoro*: rimuovendo i blocchi da `index.html` ho usato indici calcolati prima di alcune cancellazioni e ho eliminato 25 righe della sezione **Aspetto**. Rilevato subito, ho ripristinato la porzione dalla versione **5.8.0 pubblicata** e verificato che il file sia ora **identico riga per riga** alla 5.8.0 meno le sole 60 righe biometriche (0 differenze residue).

**5 · Popup Novità = solo l'ultima release.** `CT_CHANGELOG.items` è stato **sostituito** (non accodato) con le 4 voci di questa release; il renderer mostra solo `CT_CHANGELOG.items` (max 5). `CT_APP_VERSION = '5.9.0'` allineato a `?v=5.9.0` (css/app/firebase-manager), `<title>`, riga Versione e `CACHE_NAME='c-turni-v5.9.0'`.

**Verifica** — `fix45probe` **10/10 PASS**: `F_bar` (3 pillole + select), `F_modes` (tutti 2 / miei 1 / collega 1 / straord 2), `S_calc` (1 voce, 90 min: chiusura e consumo esclusi), `S_cell` (`⚡ 1h 30m` nella cella), `S_detail` (card con ore, nota, ✎), `S_sheet` (blocco nella sheet), `O_menu` (OBBM/OBBP presenti in **entrambi** i modali, orari 07–13 e 13–19, fasce matt/pome, lavorativo), `B_removed` (`BiometricModule` assente, nessun id biometrico, nessuna chiave `ct_bio`, `aggUI()` senza errori), `W_last` (4 voci, nessun titolo delle release precedenti), `E_err` (0 errori).
Regressioni: `fix44` 10/10 · `fix43` 13/13 · `fix42` 11/11 · `fix41` 9/9 · `fix40` 11/11 · `fix39` 12/12 · **`npm test` verde** · `node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2267/2267**.

## §46 — Notifiche ibride, deduplica e apertura app al click (v5.10.0)

**1 · Tag deterministici + registro invii.**
`_nfTagTurno(t)` → `'ct-turno-' + YYYY-MM-DD + '-' + SIGLA`, `_nfTagAgenda(id)` → `'ct-ag-' + id`, `_nfTagBacheca(id)` → `'ct-bacheca-' + id` (più `_nfTagTodo`/`ct-rem-…` per promemoria). Il registro `ct_notif_sent` è ora una **mappa `{tag: ts}`** (migrata automaticamente dal vecchio array), **replicata in IndexedDB** (`ct-notif-db` › `sent`) così il Service Worker la vede: `_nfNotifSeen(tag)` blocca i doppioni entro **12 ore**, `_nfNotifMark()` scrive e **potà le voci > 7 giorni**, `_nfNotifSyncFromIdb()` importa i tag marcati dal SW.
`_nfShow(title, {tag, body, url})` è l'unico punto di invio lato pagina: registra il tag, passa `tag` + **`renotify:false`** e `data.url`, e usa `registration.showNotification` (fallback `new Notification`). Riscritti su `_nfShow`: `controllaNotifiche`, notifica mattutina, todo, agenda, promemoria. `schedulePush()` di `firebase-manager.js` accetta un 5° parametro `tag` (salvato nel documento), e `scripts/sendPush.js` lo usa come `tag` di `webpush.notification`/`android.notification` + `data: {url, tag}` (prima era il fisso `c-turni-alert`).

**2 · Coda locale + verifica Firebase.**
`_nfNotifQueueRebuild()` calcola i prossimi **7 giorni** (turni miei con orario valido: `inizio − preMin`; agenda: `− 30 min`, 08:00 se senza ora) e li salva in IDB (`ct-notif-db` › `queue`). `_nfNotifQueueRun()` prende i job scaduti (finestra 6 h), salta i già visti, esegue `_nfNotifVerify(job)` e poi `_nfShow`. La verifica usa il nuovo **`FirebaseModule.fetchTurniOnce()`** con **timeout 2.5 s**: se offline/Firebase non pronto → dati locali; se il turno non esiste più → annulla; se è cambiato → testo aggiornato con orario reale.
Avvio: `_nfNotifQueueStart()` al `DOMContentLoaded` (dopo 4 s), su `visibilitychange`, ogni 5 min, con **`Periodic Background Sync`** registrato in `try/catch` e messaggio `RUN_QUEUE` al SW. La coda si ricostruisce sui listener `change:ct_t` e `change:ct_ag`.

**3 · Click che apre l'app.**
Nel SW: `notificationclick` legge `data.url` (default `./index.html`), ricava la tab, e con `clients.matchAll({type:'window', includeUncontrolled:true})` **porta in primo piano la scheda esistente** inviando `postMessage({type:'OPEN_TAB', tab})`, oppure `clients.openWindow(targetUrl)` se l'app è chiusa. Lato pagina: listener `navigator.serviceWorker.addEventListener('message')` → `vaiBN(tab)`, più **routing da hash** (`#cal`, `#ag`, `#dash`, `#imp`…) all'avvio e su `hashchange`. Il SW registra anche il `tag` delle **push in arrivo** (`push` handler che non mostra nulla, solo `_swNotifMark`) per evitare che la notifica locale duplichi quella FCM.

**Verifica** — `fix46probe` **9/9 PASS** su **HTTP locale** (IndexedDB non disponibile su `file://`): `N_tags` (formato esatto dei 3 tag), `N_registry` (12 h, prune 7 giorni, dopo mark = seen), `N_migra` (array → mappa), `N_show` (secondo invio con stesso tag **bloccato**), `N_queue` (**3 job reali in IDB** con i tag attesi e `fireAt` futuro), `N_verify` (senza Firebase → dati locali in 0 ms), `N_hash` (`#ag` → `#pag-ag.on`), `N_changelog` (3 voci, versione allineata), `E_err` (0 errori JS). Regressioni: `fix45` 10/10 · `fix44` 10/10 · `fix43` 13/13 · `fix42` 11/11 · `fix41` 9/9 · `fix40` 11/11 · `fix39` 12/12 · `npm test` verde · `node --check` OK su `app.js`, `firebase-messaging-sw.js` e `scripts/sendPush.js` · graffe CSS 2267/2267.
Cache: `style.css?v=5.10.0`, `app.js?v=5.10.0`, `firebase-manager.js?v=5.10.0`, `CACHE_NAME='c-turni-v5.10.0'`.

## §47 — Permessi orari, fix anticipo notifiche, menu Ore/Ferie in Impostazioni (v5.11.0)

**1 · Permessi orari (scala ore/minuti dal salvadanaio).**
Nuovo modale `#m-permesso-orario` (iOS 27): data precompilata (`apriDatePicker`), **Ore 0–8** + **Minuti 0/15/30/45**, note facoltative e **anteprima live del saldo** (`#po-preview`: `2h 00m → 0h 30m (-1h 30m)`, rossa se insufficiente).
Si apre da due punti: pulsante **«⏱️ Usa permesso orario»** nel cruscotto del Salvadanaio (sotto «Crea giorno Recupero ore») e pillola **«⏱️ Permesso»** nell'header del Dettaglio Giorno, mostrata solo se quel giorno l'utente ha un turno **lavorativo** (`_turnoLavorativo(mio)`).
`salvaPermessoOrario()` verifica `salvadanaioOre().minDisponibili >= minuti`, poi scrive in `ct_straord` un record `{kind:'consumo', permessoOrario:true, min, data, mese, note}` con `_salvSalva()` (⇒ sync Firestore) e `_salvDopoModifica()`. Poiché `_salvCalcola()` somma **tutti** i `kind:'consumo'`, la detrazione è automatica e **reversibile**: `eliminaPermessoOrario(id)` → `_salvConsumoRemove()` → ore subito di nuovo disponibili.
Visualizzazione: card **«⏱️ Permesso orario»** nel Dettaglio Giorno con pillola `-1h 30m`, nota `ctEsc` e 🗑; micro-badge `⏱️ 1h 30m` nella cella del calendario.

**2 · Fix anticipo notifiche (2h invece delle 6h impostate).**
Causa reale: `firebase-manager.js` all'idratazione del profilo faceva `lsS('ct_notif_pre', prof.notif_pre)`, **sovrascrivendo** la scelta locale con un valore vecchio presente in Firestore. Ora il cloud viene applicato **solo se il dispositivo non ha un valore valido** (local-first). Introdotta `_nfAnticipoMin()` (unico lettore: `ct_notif_pre` → `me.notif_pre` → default 60, tetto 48h, **nessun 120 hardcoded**) usata da `_nfNotifQueueRebuild`, `controllaNotifiche`, `schedulaPreTurniFirebase` e `aggNotifStatus`. `setNotifPre()` ora **azzera il dedupe dei turni futuri** (`_nfNotifPurgeTurniFuturi`), rigenera subito la coda in IndexedDB con i nuovi `fireAt` e conferma con toast («Notifica turno impostata a 6 ore prima»).

**3 · Menu «Ore, Ferie & Licenze» in Impostazioni.**
Nuova isola in cima a Impostazioni (subito dopo il profilo) con due voci separate: **Straordinari & Salvadanaio** (`apriStraordinariCompleto()` → Report ▸ tab Straordinari con scroll al salvadanaio) e **Ferie, Licenze & Permessi Studio (150h)** (`apriFerieLicenze()` → apre `#sec-ferie` + `renderPermessiStudio()`). I collegamenti rapidi dalla Dashboard (widget Straordinari, `#wstr-salv-val`, widget Saldi) restano invariati.

**4 · Changelog solo ultima release.**
Rimosso dal DOM l'elenco storico in Impostazioni (63 righe: v5.0 → v3.5): `#sec-changelog` ora contiene solo `#changelog-imp-list`, riempito da `renderChangelogImp()` **esclusivamente** con `CT_CHANGELOG` (versione corrente). Il popup `#m-whats-new` usa già la stessa sorgente.

**Verifica** — `fix47probe` su HTTP locale: **10/10 PASS** (`P_saldo` 120 min, `P_crea` 90 min → saldo 30 con anteprima `2h 00m → 0h 30m`, `P_insuff` bloccato senza nuovo record, `P_dettaglio` pillola+cella+pillola header, `P_esc` nota sanificata, `P_rev` ritorno a 120 min, `A_queue` diff = **360 min esatti** con `ct_notif_pre=360`, `A_fallback` 720 dal profilo, `S_menu` entrambe le voci navigano, `C_changelog` solo v5.11.0, `E_err` 0 errori).
Nuovo test **`scripts/test-notif-anticipo.mjs`** (aggiunto a `npm test`): 360→360, profilo→720, assente→60, corrotto/negativo→60, clamp 2880, 0 rispettato, **nessun 120 hardcoded**.
`npm test` verde (smoke + Excel + anticipo) · `node --check` OK su `app.js`, `firebase-messaging-sw.js`, `firebase-manager.js` · graffe CSS **2274/2274**.
⚠️ *Nota di ambiente*: a fine sessione il Chrome headless ha smesso di produrre dump DOM (fallisce anche su `about:blank`), quindi le regressioni `fix39`–`fix46` non hanno potuto essere rieseguite dopo l'ultima modifica; erano tutte verdi nella tornata precedente e le uniche differenze introdotte riguardano elementi nuovi (pillola Permesso, isola Impostazioni) con `fix44` aggiornato di conseguenza.

## §48 — Ferie/Licenze automatiche (F/L) e promemoria giorni programmati (v5.12.0)

**1 · Riconoscimento canonico.** Nuovo `_isFerieLicenzaTurno(t)`: `true` se `tipo === 'ferie'` **oppure** sigla `F`/`L` (case-insensitive, trim), **mai** per i giorni `RECUPERO ORE` (che consumano il salvadanaio). Prima si guardava **solo** `t.tipo`, quindi un turno inserito con sigla `F` (manuale/Excel) non veniva contato.

**2 · Calcolo dinamico (nessuno scalo distruttivo).** Il pool (`getFeriePool`) torna a rappresentare il **monte base**: i giorni si ricavano sempre dai turni, rispetto a `_oggi()`:
- `godute` = turni F/L con `dataISO <= oggi`, `programmate` = con `dataISO > oggi`;
- `residueAttuali = max(0, monte − godute)` → **cala da solo** al passare dei giorni;
- `libereReali = max(0, residueAttuali − programmate)` → giorni non ancora impegnati.
Esposti da **`getFerieSummary(pid)`** (`monteTotale, godute, programmate, residueAttuali, libereReali, prossimaProgrammata`), usato da widget Saldi, Impostazioni e validazioni.
`_consumaLicenzaTurno()` ora **verifica soltanto** la disponibilità (futuro → `libereReali`, passato → `residueAttuali`) senza scrivere nel pool né annotare `licenzaAnnoConsumata`; `_restituisciLicenzaTurno()` è un no-op. Risultato: eliminare o spostare un turno F/L **riallinea subito** i numeri, senza doppi scali.
**Compatibilità dati**: la migrazione una-tantum `_ferieRebaseV1()` (flag `ct_ferie_rebase_v1`) ri-aggiunge al pool i giorni che il vecchio modello aveva già sottratto (contati da `licenzaAnnoConsumata` per anno/pid), riportandolo al monte base; è idempotente e non tocca i turni.

**3 · Visualizzazione.** Dashboard ▸ widget **Saldi**: numero grande = `residueAttuali` e, se ci sono giorni futuri, la micro-riga **`📅 4 gg programmati (18 liberi)`** (`#wsaldi-ferie-sub`). Impostazioni ▸ *Ferie & Licenze*: nuovo riepilogo **`#ferie-summary`** con *Residui ad oggi*, *Già programmati in calendario* (+ prossima data e badge), *Ancora liberi da programmare*, più nota «Monte totale N gg · godute N gg»; la vecchia etichetta «Totale disponibile» diventa «🎯 Monte ferie totale» per non confondere monte e residuo.
**Aggiornamento**: `renderFeriePool()` + `renderWidgetSaldi()` sono richiamati al boot (con `_ferieRebaseV1`), su `change:ct_t`, su `sync:complete` e dopo ogni salvataggio del pool.

**Verifica** — nuovo test **`scripts/test-ferie-dinamiche.mjs`** (in `npm test`), esegue le funzioni reali in `vm` con stub di storage/data: 7 casi di riconoscimento (F/L/ferie sì; recupero-ore, M, null no), riepilogo 30 gg con 2 godute + 1 programmata (28 residue / 27 libere / prossima 05-12), **avanzamento del tempo** (giorno programmato → goduto: residue 27, libere 27), eliminazione del futuro (libere di nuovo 28), **pool non decrementato** all'inserimento, blocco quando `libereReali = 0`, ri-base 28→30 con 1 goduta + 1 programmata (29/28) e idempotenza.
`npm test` verde (smoke + Excel + anticipo + ferie) · `node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2282/2282**.
Cache: `style.css?v=5.12.0`, `app.js?v=5.12.0`, `firebase-manager.js?v=5.12.0`, `CACHE_NAME='c-turni-v5.12.0'`.
⚠️ *Ambiente*: il Chrome headless di questa sessione non produce più dump DOM (fallisce anche su `data:` URI), quindi la verifica è affidata ai test Node + controlli statici; le sonde `fix39`–`fix47` erano verdi alla tornata precedente e le modifiche §48 non toccano calendario/modali/notifiche.

## §49 — Fix ferie (doppio scalo), straordinari ripristinati, schermate dedicate (v5.13.0)

**1 · Ferie/Licenze: fine del doppio scalo, con `refDate`.**
Il pool (`getFeriePool`) è ora **il monte base di riferimento**, e ogni voce porta la sua **`refDate`** (data in cui l'utente ha impostato quel saldo). `saveFeriePool(pid, pool, touchRef)`:
- con `touchRef` (salvataggio/modifica/eliminazione anno, scala manuale) → `refDate = _oggi()`: il numero digitato diventa la base *da oggi*;
- senza (es. migrazione) → conserva la `refDate` esistente e la completa con `_oggi()` se manca.
`getFerieSummary(pid)` calcola:
`goduteDopoRef` = F/L con `refDate < dataISO ≤ oggi` · `programmate` = F/L con `dataISO > oggi` · `residueAttuali = max(0, monteBase − goduteDopoRef)` · `libereReali = max(0, residueAttuali − programmate)`.
Quindi lo **storico precedente al salvataggio non azzera più** il saldo (era il bug «ferie a 0»), e i giorni futuri scalano da soli man mano che passano. Verificato con l'esempio della specifica: base **22** + **9** giorni futuri → **22 residui / 9 programmati / 13 liberi**; dopo un giorno → **21 / 8 / 13**.
`_consumaLicenzaTurno()` resta **non distruttiva** (solo verifica), `_restituisciLicenzaTurno()` è un no-op e `_ferieRebaseV1()` (una-tantum) riporta il pool al monte base **aggiungendo anche `refDate`**.

**2 · Straordinari: conteggio ripristinato.**
Audit di `ct_straord` → `_salvCalcola` → widget: gli ID (`#wstr-ore-oggi`, `#wstr-mese-val`, `#wstr-bar-fill`, `#wstr-bar-lbl`, `#wstr-salv-val`, `#salv-*`) esistono tutti; i due punti fragili erano (a) `renderWidgetProssimo()` che **usciva subito** se il wrapper `#widget-prossimo` non c'era, e (b) il confronto date con `startsWith('YYYY-MM')`/uguaglianza secca, che **scartava le voci legacy `DD/MM/YYYY`**. Ora: nessun early-return (aggiorna gli elementi presenti), date **sempre normalizzate** con `_nfNormDataISO` e filtrate come ISO. Test dedicato: 1h30 + 0h45 + 0h30 (legacy) = **2h 45m**, salvadanaio **120 − 60 = 60 min**, permessi orari esclusi dalle ore lavorate.

**3 · Schermate dedicate in Impostazioni.**
Due sotto-pagine iOS 27 dentro `#pag-imp`: **`#subpag-straord`** e **`#subpag-ferie`**, ognuna con barra sticky e tasto **`‹ Impostazioni`** (`chiudiSubpag`). All'apertura il contenuto **reale** viene spostato nel corpo della sotto-pagina (`#rep-tab-straord` → cruscotto mese, + aggiungi, salvadanaio, giorni Recupero, permessi orari, mesi passati/chiusure; `#sec-ferie` → riepilogo ferie + pool + 150h studio): **stessi ID**, quindi tutti i render continuano a funzionare senza duplicazioni né rischio dati. `#pag-imp.sub-open` nasconde il resto delle Impostazioni; cambiando pagina (`vaiBN` ≠ imp) la sotto-pagina si chiude e il pannello straordinari **torna al suo posto nel Report**, dove compare il collegamento `#rep-straord-moved` («Apri Straordinari & Salvadanaio»). Aggiornati i collegamenti rapidi: voci in *Ore, Ferie & Licenze*, widget **Saldi**, riga **Salvadanaio** della Dashboard e tab Straordinari del Report.

**Verifiche** — `npm test` **verde** con 5 suite: smoke · Excel · anticipo notifiche · **ferie (§48/§49, 7 gruppi: riconoscimento, 22/9/13 → 21/8/13, storico ignorato, refDate default, nessuno scalo distruttivo, blocco a 0, ri-base idempotente con refDate)** · **straordinari (§49: 165 min mese, 2h 45m, saldo 60, legacy normalizzata, permesso orario escluso)**.
`node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2290/2290** · UTF-8 pulito · 0 file temporanei.
Cache: `style.css?v=5.13.0`, `app.js?v=5.13.0`, `firebase-manager.js?v=5.13.0`, `CACHE_NAME='c-turni-v5.13.0'`.
⚠️ *Ambiente*: il Chrome headless della sessione non produce dump DOM, quindi la verifica di sotto-pagine e widget è **statica** (presenza di ID/handler) + test Node sulle funzioni pure; le suite browser `fix39`–`fix47` erano verdi nella tornata precedente.

## §50 — Fix pagina bianca delle schermate dedicate + rimozione vecchio menu (v5.13.1)

**Causa della pagina bianca.** Le due schermate erano state create **dentro `#pag-imp`** come `.imp-subpage` (classe con `display:none`) e il codice mostrava la sotto-pagina con `style.display = ''`: rimuovendo lo stile inline riaffiorava la regola `display:none` della classe → **schermo vuoto**. Inoltre il contenuto reale veniva spostato a runtime e i suoi contenitori erano nascosti (`#rep-tab-straord` con `display:none`, `#sec-ferie` senza `.open`), quindi anche in caso di visibilità della pagina non si sarebbe visto nulla.

**Struttura corretta (statica).**
- `#subpag-straord` e `#subpag-ferie` sono ora **`.pag` figlie dirette di `.cont`** (prima di `</main>`, allo stesso livello di `#pag-dash`, `#pag-imp`, …), con sfondo `var(--ios-grouped-bg)`, `min-height:100%` e barra sticky con **`‹ Impostazioni`** (`chiudiSubpagImp()`).
- Il **contenuto reale è stato spostato** (non duplicato) dentro di loro: `#rep-tab-straord` (selettore mese, + Aggiungi, voci, salvadanaio, giorni *Recupero ore*, *Permessi orari*, chiusure/riaperture mesi) e `#sec-ferie` (riepilogo ferie, pool per anno, 150h studio).
- Resi **visibili**: `#rep-tab-straord` con `display:block`, `#sec-ferie` con la classe `open`.
- **ZERO ID duplicati**: verificato che `#salv-disponibili`, `#salv-hd-tot`, `#salv-mese-corrente`, `#salv-mesi-passati`, `#salv-pagati`, `#straord-detail`, `#ferie-pool-list`, `#ferie-summary`, `#studio-rimanenti/dettaglio/progress`, `#rep-tab-straord`, `#sec-ferie`, `#subpag-*` esistano **una sola volta** (test automatico).

**Vecchio menu rimosso.** Eliminati da Impostazioni la riga *Ferie & Licenze* con la sua sezione espandibile (nessun `toggleImpSec('sec-ferie')` residuo, `#arr-ferie` assente). In `#pag-rep` il vecchio pannello non esiste più: al suo posto il collegamento `#rep-straord-moved` («⏱️ Apri Straordinari & Salvadanaio»). In Impostazioni resta solo **ORE, FERIE & LICENZE** con le due voci pulite.

**Navigazione e render.** Nuove funzioni `apriSubpagStraord()` / `apriSubpagFerie()` / `chiudiSubpagImp()`: tolgono `.on` a tutte le `.pag`, mostrano solo la schermata richiesta, **mantengono illuminata la tab Impostazioni** (`#bn-imp.on`), azzerano `.cont.scrollTop`, e richiamano subito i render dentro `try/catch` (`renderStraord` + `renderSalvadanaio` + `_nfRenderOreUI` per gli straordinari; `renderFeriePool` + `renderPermessiStudio` per le ferie). `apriSubpag('straord'|'ferie')` resta come alias per tutti i punti esistenti; `vaiBN()` toglie `.on` a ogni `.pag`, quindi le due schermate non restano mai sovrapposte. `switchRepTab` non tocca più il `display` del pannello spostato.

**Verifica** — nuovo test **`scripts/test-subpag-dom.mjs`** (in `npm test`, parsing statico di `index.html`): ID univoci (15 controlli), `#subpag-*` con classe `pag` e **fuori** dal blocco `#pag-imp` (calcolo dell'indice di chiusura), pannello straordinari `display:block`, `#sec-ferie.open`, contenuti dentro i rispettivi `body`, assenza del vecchio toggle/riga, presenza del tasto `‹ Impostazioni`.
`npm test` **verde (6 suite)** · `node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2293/2293** · UTF-8 pulito.
Cache: `style.css?v=5.13.1`, `app.js?v=5.13.1`, `firebase-manager.js?v=5.13.1`, `CACHE_NAME='c-turni-v5.13.1'`.

⚠️ *Incidente durante il lavoro (riparato)*: lo spostamento statico dei blocchi è stato fatto con uno script PowerShell che ha fallito a metà (indice di inserimento errato) **dopo** aver rimosso i blocchi; il file era stato scritto senza i contenuti di Straordinari e Ferie. Rilevato subito, ho ripristinato entrambi i blocchi dalla **versione 5.13.0 pubblicata** (47 + 59 righe) e li ho reinseriti nelle nuove schermate, con **validazione preventiva** che ogni ID fosse presente esattamente una volta prima di scrivere. Verificato inoltre che i caratteri accentati/emoji introdotti dallo script siano corretti (0 `U+FFFD`, 0 sequenze mojibake).

## §51 — Diagnosi e fix definitivo pagina bianca delle schermate dedicate (v5.13.2)

**Diagnosi (misurata, prima di scrivere codice).**
1. **CSS** — la regola `.pag:not(#pag-turni){display:none!important}` è **dentro `@media print`** (innocua). Conteggio reale: `.pag{display:none}` + `.pag.on{display:block}`; `vaiBN` usa la classe **`.on`**.
2. **DOM** — con un parser a stack la catena degli antenati diceva: `pag-dash/pag-cal/pag-imp → body > #pg-app > .body > main.cont` ma **`#subpag-straord/#subpag-ferie → body`** (fuori da `#pg-app`). Il bilancio dei `<div>` da `#pag-imp` mostrava profondità **0 alla riga 1433**, quindi le due `</div>` successive chiudevano **`.body` e `#pg-app`** e tutto il resto (modali compresi) finiva nel `<body>`: da qui la pagina bianca (l'app è in `body{position:fixed;overflow:hidden}` e i subpag restavano fuori dallo shell).
3. **Handler** — gli `onclick` puntavano correttamente a `apriStraordinariCompleto()` / `apriFerieLicenze()`, ma le funzioni non erano esposte esplicitamente su `window`.
4. **Render** — nessun `null.innerHTML` bloccante individuato (tutti gli accessi hanno guardie `if(el)`), ma senza shell visibile non si vedeva nulla.

**Fix.**
- **Struttura ricomposta**: `</div>` di chiusura di `#pag-imp`, poi **overlay + modali**, poi **`#subpag-straord` e `#subpag-ferie`**, infine `</main>` + `</div>` (`.body`) + `</div>` (`#pg-app`) e il resto (notify-drawer, sheet, spinner, script). Verificato col parser: tutte e quattro le pagine (e i subpag) hanno catena `body > #pg-app.pg > .body > main.cont`; stack finale **0**.
- **CSS ad alta specificità** (§51): `#pg-app .cont > #subpag-straord.on, #pg-app .cont > #subpag-ferie.on { display:block!important; visibility:visible!important; opacity:1!important; height:auto!important }` → nessuna regola legacy può nasconderle; aggiunto anche lo stile `.subpag-empty`.
- **Router** (`_subpagMostra`): rimuove `.on` a tutte le `.pag`, aggiunge **la stessa `.on` di `vaiBN()`**, **cancella eventuali `display:none` inline**, tiene illuminata la tab Impostazioni, azzera `.cont.scrollTop`. `apriSubpagStraord()` / `apriSubpagFerie()` / `chiudiSubpagImp()` sono **esposte su `window`**; i render sono in `try/catch` con `console.error` dedicato (`renderStraord`, `renderSalvadanaio`, `_nfRenderOreUI`, `renderFeriePool`, `renderPermessiStudio`).
- **Mai schermo vuoto**: `_subpagFallback()` verifica che il corpo della schermata abbia almeno un figlio visibile e, altrimenti, mostra un messaggio («Nessuno straordinario registrato…» / «Nessun saldo ferie configurato…»).

**Verifiche** — test `scripts/test-subpag-dom.mjs` esteso (§50/§51) e verde: ID univoci (15), catene `main.cont` per `#pag-dash`, `#pag-imp`, `#subpag-straord`, `#subpag-ferie`, `.pag` + posizione prima di `</main>`, pannello `display:block`, `#sec-ferie.open`, contenuti dentro i rispettivi body, assenza del vecchio menu, **regola CSS di visibilità forzata**, **export su `window`**, presenza di `_subpagFallback`, uso della classe `.on`.
`npm test` **verde (6 suite)** · `node --check` OK su `app.js`, `firebase-messaging-sw.js`, `firebase-manager.js` · graffe CSS **2295/2295** · UTF-8 pulito · 0 file temporanei.
Cache: `style.css?v=5.13.2`, `app.js?v=5.13.2`, `firebase-manager.js?v=5.13.2`, `CACHE_NAME='c-turni-v5.13.2'`.

## §52 — Pulizia Report & Statistiche: rimosso il tab "Straordinari" (v5.13.3)

Ora che Straordinari ha la schermata dedicata (`#subpag-straord`), in **Report & Statistiche** restava un residuo: il tab **⏱️ Straordinari** (con contenitore vuoto e un placeholder che rimandava alla sotto-pagina).

**Modifiche.**
- `index.html`: rimossi il pulsante `⏱️ Straordinari` dalla tab bar del Report, il contenitore/placeholder `#rep-straord-moved` e il commento residuo; la tab bar ora ha il solo `📊 Turni` (già `active`). Sottotitolo aggiornato a «Statistiche dei turni».
- `app.js` · `switchRepTab()`: eliminati i rami che gestivano il vecchio tab e il placeholder; **se qualcuno chiama ancora `switchRepTab('straord')` viene reindirizzato a `apriSubpagStraord()`** (con fallback a `'turni'` se la funzione non è disponibile). Il resto della funzione mostra sempre `#rep-tab-turni` e richiama `renderRep()`.
- Link esterno nella **Guida** (voce *Saldi e Salvadanaio*): l'azione non punta più a `vaiBN('rep',99);switchRepTab('straord')` ma a **`apriSubpagStraord()`**, e il primo passo della guida spiega il percorso in Impostazioni.
- Nessuna modifica dentro `#subpag-straord` / `#subpag-ferie` (verificato: catene `body > #pg-app.pg > .body > main.cont` intatte, ID invariati).

**Verifiche** — test `scripts/test-subpag-dom.mjs` esteso con il blocco §52: nessun `.rep-tab` con etichetta *Straordinari*, `#rep-straord-moved` assente dal DOM, la tab bar del Report non cita "straord", `switchRepTab` reindirizza a `apriSubpagStraord`, `app.js` non cita più il placeholder.
`npm test` **verde (6 suite)** · `node --check` OK su `app.js` e `firebase-messaging-sw.js` · graffe CSS **2295/2295** · UTF-8 pulito · struttura DOM riverificata (nessuna regressione su `#pag-imp`/subpag).
**Patch release:** `CT_APP_VERSION` 5.13.2 → **5.13.3** = `?v=5.13.3` (css/app/firebase-manager) = `CACHE_NAME='c-turni-v5.13.3'`.

## §53 — Primo utente di reparto (auto-comando) + grado grande accanto all'avatar (v5.13.4)

**1 · Bug: il primo iscritto di un reparto restava in "In attesa di autorizzazione".**
Causa multipla, verificata sui file:
- `app.js · AuthModule.register` forzava **sempre** `ruolo='addetto'` e `stato='pending'` per i reparti (nessun ramo "pioniere");
- `firestore.rules` **bloccava** la creazione del profilo con `ruolo=='comandante'` (`allow create` su `/utenti/{uid}` richiedeva `ruolo == 'addetto'`), la creazione del membro con `stato=='approved'` e la creazione del documento `/reparti/{id}` (solo superadmin).

**Rimedio lato regole (`firestore.rules`)**
- Nuove funzioni: `repartoEsiste(rep)`, `repartoNuovoPer(rep)`, `repartoSenzaComando(rep)`.
- `/utenti/{uid}` · create: `ruolo=='addetto'` **oppure** `ruolo=='comandante' && stato=='approved' && !esiste(/reparti/{reparto})`.
- `/reparti/{reparto}`: `read` per qualunque utente autenticato (serve al check di esistenza in registrazione); `create` **solo** per il primo comandante (`createdBy == uid`, reparto inesistente, profilo globale comandante/approved con `reparto` combaciante); `update/delete` restano superadmin.
- `/reparti/{rep}/utenti/{uid}` · create: ramo addetti invariato **+** ramo primo comandante (`approved`, reparto esistente e `createdBy == uid`).
- **Anti-escalation intatta**: gli `update` continuano a vietare i cambi di `ruolo`/`stato`; l'unica deroga è il **self-heal** per chi è rimasto `pending` in un reparto **senza comando** (`repartoSenzaComando`), quindi nessuno può promuoversi in un reparto già avviato.

**Rimedio lato client**
- `firebase-manager.js`: nuovi `repartoExists()`, `provisionFirstCommander()` (3 passi nell'ordine imposto dalle regole: profilo globale → documento reparto con `createdBy` → iscrizione membro), `ensureRepartoDoc()` (backfill del documento per reparti storici, così i nuovi iscritti restano addetti/pending).
- `app.js · register`: normalizza l'id reparto (`minuscolo_con_underscore`, sia nel path sia nel campo `reparto`), verifica `repartoExists()` e, se il reparto è nuovo, assegna **`comandante`/`approved`** ed esegue `provisionFirstCommander()`; in caso di errore **fallback sicuro** ad addetto/pending (mai blocco totale). Chi arriva dopo trova il documento e segue il flusso addetto.
- `_nfSelfHealPrimoComando()` (chiamata 2,2 s dopo il login/ripristino sessione): se il reparto **non ha documento**, l'utente pending viene promosso comandante e i dati locali (`ct_me`/`ct_session`) aggiornati; se invece il reparto esiste ma manca il documento, viene creato il backfill. **Nessuna modifica distruttiva** per utenti già approvati.

**2 · Dashboard: grado più grande e vicino alla foto.**
- `index.html`: il grado (`#hero-grade-badge` → `#hero-grade-img`) è stato **spostato dentro un nuovo `.hero-ava-wrap`** insieme a `#hero-user-ava`; la pillola del reparto è ora un elemento separato (`#hero-reparto-pill` → `#hero-reparto-badge`) sotto il nome, **senza** più l'icona del grado.
- `style.css` §53: `.hero-ava-wrap` in colonna (avatar + grado sotto, `gap:6px`), badge grado con vetro leggero e **immagine 30px** (`min 26` / `max 32`, `object-fit: contain`, nessun ritaglio) con specificità `#dash-hero-head` che vince sulle regole storiche §19.16 (26px) e §31 (18px); pillola reparto 10.5px leggibile; regola dedicata `[style*="display: none"]` per nascondere il badge quando non c'è grado.
- `app.js`: `_syncGradoHome()` continua a impostare `#hero-grade-img.src` (login e cambio grado nel profilo) e `aggiornaHeroCard()` ora mostra/nasconde la pillola reparto in base al testo.

**Verifiche** — nuovo test `scripts/test-primo-comando.mjs` (in `npm test`): presenza e correttezza dei rami regole (pioniere + anti-escalation + self-heal), helper `firebase-manager` con **ordine dei 3 passi verificato per indice**, client (rilevamento, normalizzazione, provision, self-heal agganciato al login), DOM/CSS (grado dentro `.hero-ava-wrap`, **non** nella pillola reparto, `height:30px!important`, `_getGradeImgSrc` usato).
`npm test` **verde (7 suite)** · `node --check` OK su `app.js`, `firebase-manager.js`, `firebase-messaging-sw.js` · graffe CSS **2303/2303** · UTF-8 pulito.
Cache: `style.css?v=5.13.4`, `app.js?v=5.13.4`, `firebase-manager.js?v=5.13.4`, `CACHE_NAME='c-turni-v5.13.4'`.
⚠️ Le regole vanno **pubblicate** (`firebase deploy --only firestore:rules`): finché il progetto resta sulle regole vecchie, il flusso pioniere ripiega su addetto/pending (fallback previsto) e il self-heal non può promuovere.
