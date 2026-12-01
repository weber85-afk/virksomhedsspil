# 🏭 Fra værksted til imperium

Et 3D-spil i browseren, hvor man går rundt i sit eget værksted, laver ting og sælger dem i sin butik.

## Start spillet

Dobbeltklik på `index.html`. Der skal ikke installeres noget, og spillet virker også uden internet.

Spillet gemmer selv i browseren hvert 10. sekund.

## Gem og flyt spillet

- **👤 Skift spiller**: hver spiller (fx søskende eller en ven) har sit eget værksted.
- **📤 Gem spillet som fil**: gemmer spillet som en lille fil i Overførsler.
- **📥 Hent spil fra fil**: henter en gemt fil ind. Det erstatter spillet for den spiller, der spiller nu.

Spil, der er gemt i browseren, hører til den adresse, man spiller på. Skal spillet flyttes til en anden computer eller en hjemmeside, gemmer man det som fil og henter filen ind det nye sted.

## Sådan spiller man

| Tast | Hvad den gør |
|---|---|
| W A S D | Gå |
| Musen | Kig rundt |
| Shift | Løb |
| E | Tag, læg, brug |
| R | Køb mere / mere om maskinen |
| Esc | Pause |

**På iPad:** Sæt venstre tommelfinger på skærmen, og træk for at gå (trækker man helt ud, løber man). Træk med højre finger for at kigge rundt. ✋ er E, ➕ er R, og ⏸️ er pause.

1. Tag træ 🪵 på lageret, og læg det i snittebænken 🔪.
2. Bænken laver træsværd ⚔️. Tag dem ud, og stil dem på en hylde i butikken.
3. Kunderne kommer selv ind fra gaden og køber.
4. På computeren 💻 kan man købe råvarer, forske, ansætte hjælpere, låne penge og udvide.
5. Hjælpere bærer varer for én, så fabrikken til sidst kører af sig selv.
6. Kig altid på 🎯 målet øverst til venstre.

## Til de voksne

- Alle tal (priser, tider, løn, forskning) står i `js/config.js`.
- `python3 serve.py` starter en lille testserver på http://127.0.0.1:8130. Tilføj `?test` til adressen, hvis du vil tage skærmbilleder.
- I konsollen: `fastForward(sekunder)` spoler tiden frem, og `G.ui.playWithoutMouseLock()` spiller uden at låse musen.
