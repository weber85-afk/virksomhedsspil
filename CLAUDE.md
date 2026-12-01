# Fra værksted til imperium

Et 3D-erhvervsspil til et barn på ca. 10 år: man går rundt i førsteperson (som i Andejagt), bærer varer mellem lager, maskiner og butikshylder, og bygger langsomt en fabrik op.

## Regler

- Al tekst i spillet er på **dansk**: korte sætninger og emojis. Kommentarer i koden er også på dansk.
- Tal, man kan skrue på, skal stå i `js/config.js`.
- Almindelige `<script>`-tags (ingen moduler) og Three.js r149 i `vendor/`, så `index.html` virker ved dobbeltklik uden server. Topniveau-navne deles mellem filerne, så nye 3D-filer pakkes ind i `(function () { ... })()`.
- Grafikken er blokket: `V.box()`, `V.textSign()`, `V.label()` (skilt der vender mod kameraet) og `V.goodModel()` fra `js/3d/models.js`.
- Commit efter hver ændring, der virker.
- Personlige oplysninger og hvordan spillet lægges online, står i `CLAUDE.local.md`, som ikke kommer med online.

## Læg spillet online

Kør altid `python3 tools/version.py` før en commit, der skal online. Den giver hver fil et versionsnummer (`?v=...`) i `index.html`, så browseren henter den nye udgave.

## Opbygning

- Spillets logik bor i `G` (`js/state.js` m.fl.). Det gemmes i localStorage (`version: 2`).
  - Hver spiller har sit eget gem. Listen ligger i `virksomhedsspil-spillere`, den aktive i `virksomhedsspil-aktiv`. Den første spiller bruger den gamle nøgle `virksomhedsspil-gem`.
  - `G.saves` kan skifte spiller og gemme/hente som fil (`{ game: 'virksomhedsspil', version, name, data }`). Ændres formatet, skal `fromSave()` kunne læse det gamle.
  - `stock` er pallerne på lageret.
  - `shelves` er butikkens hylder.
  - `carry` er det, man bærer.
  - Hver maskine har `inBuf` og `outBuf`.
- Hver dag (40 sek.) kaldes `*NewDay` i market, economy, staff, customers og events. Tiden går kun, når `G.ui.paused` er falsk.
- 3D-delen bor i `V`:
  - `js/3d/world.js`: rummet, `V.layout` (alle positioner), kollision (`V.pushOut`) og gang-veje (`V.findPath`, A* på et gitter).
  - `js/3d/stations.js`: alt man kan bruge med E/R. Hver ting har `prompt()`, `use()` og `alt()`.
  - `js/3d/people.js`: kunder og hjælpere (`G.people`). Hjælpernes job står i `machineJob` og `shopJob`.
  - `js/3d/player.js`: styring og kamera. iPad-styringen kalder `setStick(x, y)`, `look(dx, dy)` og `press('KeyE')`.
- `js/touch.js`: styring på iPad. Et joystick i venstre side, træk i højre side for at kigge rundt, og knapperne ✋ (E), ➕ (R) og ⏸️. Det vises kun, når `<body>` har klassen `touch` (sættes ved tryk på skærmen, fjernes ved museklik) og `in-game`. Med `touch` låses musen ikke, og E/R skrives som ✋/➕ i målene.
- `js/ui.js`: det man ser oven på 3D-verdenen og menuerne (computer, opslagstavle, maskine, køb maskine).

## Test

- `python3 serve.py` åbner på port 8130. Brug `?test`, så skærmbilleder viser det nyeste billede.
- Musen kan ikke låses i browserpanelet: kald `G.ui.playWithoutMouseLock()`.
- iPad kan testes med Playwright (WebKit, `devices['iPad Pro 11 landscape']`) og `tap()` på knapperne.
- `frame(dt, n)` kører n billeder, `fastForward(sek)` spoler tiden frem, og `G.player.teleport(x, z, yaw, pitch)` flytter dig.
- Syntakstjek: `for f in js/*.js js/3d/*.js; do node --check "$f"; done`
