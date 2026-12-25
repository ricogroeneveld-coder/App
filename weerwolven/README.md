# Weerwolven

Weerwolven voor in de huiskamer. De **tv** is het dorp en de verteller, en
iedereen speelt mee op de eigen **telefoon**. Niemand hoeft spelleider te zijn:
de verteller zegt wie wakker wordt, wie er dood is en wanneer er gestemd wordt.

- 5 tot 20 spelers, geen app en geen account: QR-code scannen en je naam invullen.
- Rollen: weerwolf, burger, ziener, heks, jager, Cupido, beschermer, meisje,
  dorpsoudste, dorpsgek, en een gekozen burgemeester.
- Het spel kiest zelf passende rollen. De spelleider (de eerste telefoon) kan
  rollen, tijden en regels aanpassen, pauzeren en iets overslaan.
- De verteller legt het spel één keer per avond uit. Overslaan of uitzetten kan.
- Overdag wijs je op je telefoon een verdachte aan. De stemmen worden daarna op de
  tv één voor één omgedraaid, en aan het eind zijn er eretitels en een tussenstand.
- Alleen testen? Voeg op je telefoon oefenspelers toe.

Dit spel staat los van "What's my Pick" in de map hierboven.

## Spelen op je eigen wifi

Nodig: een computer met [Node.js](https://nodejs.org) 20 of nieuwer, op
dezelfde wifi als de tv en de telefoons.

```bash
cd weerwolven
npm install
npm run feest
```

Open het adres dat verschijnt in de browser van de tv, of sluit de computer met
HDMI aan en open het daar. Werkt het adres niet, dan houdt de firewall van de
computer het meestal tegen. Een ander adres op de QR-code: `ADRES=http://... npm run local`.

## Online zetten (aangeraden)

Dan is er geen computer meer nodig: je opent gewoon een link op de tv.

1. Maak bij Vercel een nieuw project van deze repository, met **Root Directory**
   `weerwolven`.
2. Zet bij **Environment Variables** `VITE_SUPABASE_URL` en
   `VITE_SUPABASE_ANON_KEY`. Dezelfde waarden als van What's my Pick mogen.
3. Deploy, en open het adres op de tv.

Er komen geen tabellen of migraties bij: het spel gebruikt alleen Supabase
Realtime Broadcast. Daarvoor moet in Supabase bij **Realtime > Settings**
"Allow public access" aan staan (dat is de standaard).

## Op de tv

Elke tv met een browser werkt in principe: Samsung en LG vanaf ongeveer 2020,
een Android- of Google-tv met een browser-app, of een computer via HDMI. Zet het
geluid aan. Wordt de tv herladen, kies dan **Verder met ...** en het spel gaat
verder waar het was.

## Hoe het werkt

| Waar | Wat |
| --- | --- |
| `src/game/engine.js` | Alle spelregels. Draait alleen op de tv. `viewFor()` bepaalt wat een telefoon mag weten. |
| `src/tv/` | Dorp, verteller (`session.js`) en geluid (`sound.js`). |
| `src/phone/` | De schermen op de telefoon. |
| `src/net/` | Verbinding. Alles tussen telefoon en tv is versleuteld, want iedereen in de kamer deelt één kanaal. |
| `src/shared/lines.js` | Alle zinnen van de verteller. |
| `public/stem/` | De opnames daarvan, plus ruim 500 voornamen. |
| `server/local.mjs` | Het servertje voor eigen wifi. |

### Zinnen of namen veranderen

Pas `lines.js` of `names.js` aan en maak de opnames opnieuw:

```bash
pip install sherpa-onnx numpy     # en ffmpeg
python scripts/stem.py pad/naar/sherpa-onnx-supertonic-3-tts-int8-2026-05-11
```

De stem komt uit Supertonic 3 (te vinden bij de `tts-models` van
`k2-fsa/sherpa-onnx` op GitHub). Welke stem, tempo en klank: bovenin `stem.py`.
Een naam zonder
opname wordt uitgesproken door de browser als die een Nederlandse stem heeft, en
staat altijd groot in beeld.

### Testen

```bash
npm test            # spelregels en verbinding
npm run build && npm run test:e2e   # een heel spel met tv en vijf telefoons
```

## De Pakjesroof (`/pakjes/`)

Kerstcadeau-dobbelspel voor 3 tot 10 spelers. De echte pakjes liggen op de grond;
de tv dobbelt, vertelt en houdt bij wie er hoeveel heeft. Telefoons zijn niet
nodig, maar mogen. Het spel wacht na elke stap op **Verder**. Regels:
`src/pakjes/engine.js`, zinnen: `src/pakjes/lines.js`, test: `npm run test:pakjes`.
Portretten en namen van de spelers staan in `src/pakjes/foto/` (zie `foto.js`).
