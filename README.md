# Track Trainer

A trainer for hikers who want to recognise animal footprints in German and Brandenburg woods, including dogs and house cats. Start on Beginner, then try Advanced. Built with Vite, React 19, strict TypeScript and Zod.

**Live:** https://ali1129js.github.io/track-trainer/

![Contact sheet of the quiz, lookup, animal card, Clay light and a 390 px layout](docs/shots/07-contact-sheet.png)

Field notes are for learning on a hike, not a guarantee. A single print, especially a large dog-like one, is not enough to name a wolf. How the clues work is in [LEARN.md](LEARN.md). Sources are in [SOURCES.md](SOURCES.md).

## What is in it

- Two levels, switched at the top: **Beginner** is the default (dog, cat, roe deer and wild boar; two or three names; a hint; a three-step intro). **Advanced** has all twelve cards with four names and the field reasons why.
- Quiz: a real track photo, then an explanation. Beginner uses one plain clue at a time. Advanced uses toe count, claw marks, width in centimetres, and gait.
- Lookup: answer clue questions and watch the list shrink.
- Animal cards: a licensed photo, an original SVG diagram, field notes and lookalikes.
- Twelve cards in Advanced: domestic dog, red fox, grey wolf, domestic cat, roe deer, wild boar, European badger, European hare, red squirrel, Eurasian otter, red deer, and one clearly labelled group card for birds.
- **Measure a print** (`#/measure`): put a coin or bank card next to a print, tap both ends of it and both edges of the print in your photo, and get a width range in centimetres. There is also a typed mode for a ruler held against the photo, and an on-screen ruler you calibrate with a bank card. Both photo and typed measurements can be carried into the animal lookup; if a range crosses a width boundary, the lookup asks which width to use. The photo stays on the device; no scale means no number.
- Trail-pattern diagrams (straight line, staggered pairs, groups of 4) on Advanced animal cards and in the lookup help. They are original teaching shapes, not to scale, drawn in the theme's text colour.
- Shared themes: Clay, Nordic, Gloss, and Neon labelled optional. Default is Gloss in dark. Motion is off unless you turn it on; `prefers-reduced-motion` forces static.
- Finished quiz scores are saved in the browser (last score, best score, and how many rounds), separately from theme prefs. An older record is migrated, not wiped.

Data lives in `public/animals.json` and is validated with Zod before use.

**Languages:** the app is German by default, with an EN/DE switch in the header. UI text is in `src/i18n/en.json` and `src/i18n/de.json`; translated content is in `public/animals.de.json`, laid over the English data. A missing German text falls back to English, and tests keep both files in step. The choice is saved under `track-trainer.lang`.

## Run it locally

```bash
npm install
npm test
npm run build
npm run preview
npm run e2e
```

`npm run preview` serves the production build. Opening `index.html` as a `file://` page will not load the animal JSON.

`npm run e2e` is the accessibility check (TT-07). It builds the app and drives the installed Google Chrome with `playwright-core` (set `CHROME` if Chrome is somewhere other than `/usr/bin/google-chrome`). It runs axe on the home, quiz (intro, question, hint, explanation, result), lookup, animal list, animal card and measure screens, in German and English, Gloss light and Gloss dark, at 1280, 390 and 360 px, and in Beginner and Advanced. It fails on any serious or critical axe violation or any horizontal overflow. It also tabs through each screen to check that every focus stop has a visible outline, operates the theme picker, scheme switch, motion toggle, quiz choices, lookup clues and card links from the keyboard, and checks that motion is static by default and forced off by `prefers-reduced-motion`. It runs in CI as the separate `e2e` job in `.github/workflows/ci.yml`, which uses the Google Chrome that GitHub's Ubuntu runners already have, so no browser download is needed.

## Offline use

Track Trainer is an installable PWA (free, no account, no API key). The first visit downloads the whole app: page, scripts, `animals.json`, icons and every local track photo (about 5 MB). After that the quiz, lookup and animal cards work without a signal for the animals in the set.

- `pwa-plugin.ts` writes `dist/sw.js` at build time from `pwa/sw.template.js`, listing every built file. The cache name carries a hash of the build, so a new deploy replaces the old cache.
- Pages load network first (so a new deploy shows up) and fall back to the cached copy when offline. Data, images and scripts are served from the cache.
- After the first visit the header shows "Available offline". When a new deploy takes over an already open page, a small "New version ready, reload" notice appears. Reload to get the new scripts. Finished quiz scores stay on the device; a quiz you are still in the middle of does not.
- Photographs hosted elsewhere are not cached; only the local copies are used, with credits.
- Tests (`src/test/pwa.test.ts`) run the real worker against a fake cache and a dead network.
- Check by hand: `npm run build && npm run preview`, open the page once, tick "Offline" in the browser DevTools Network tab, and reload. Use "Install app" in the browser menu to add it to a phone.

## Photograph credits and licences

Every track photograph is from Wikimedia Commons. The app shows the author, licence and source under each photo. The same facts, plus the change made for this project (crop and/or conversion to WebP and AVIF), are stored next to the image in `public/animals.json`. No credit was invented. Original SVG diagrams in the app are not tracings of the photographs and are not to scale.

CC BY and CC BY-SA files are used with a link to the licence and the author's name, as required. Adapted CC BY-SA photographs remain under CC BY-SA.

| File in this project | Commons file                                                                                                                                                                       | Author             | Licence                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------- |
| `dog-print`          | [Trittsiegel Hund 1.jpg](https://commons.wikimedia.org/wiki/File:Trittsiegel_Hund_1.jpg)                                                                                           | Sciencia58         | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)   |
| `fox-print`          | [Trittsiegel Fuchs 1.jpg](https://commons.wikimedia.org/wiki/File:Trittsiegel_Fuchs_1.jpg)                                                                                         | Sciencia58         | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)   |
| `fox-trail`          | [Fuchs Schnürfährte.png](https://commons.wikimedia.org/wiki/File:Fuchs_Schn%C3%BCrf%C3%A4hrte.png)                                                                                 | Sciencia58         | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)   |
| `wolf-print`         | [Fresh Wolf tracks, Białowieża Forest, Poland (4664117735).jpg](<https://commons.wikimedia.org/wiki/File:Fresh_Wolf_tracks,_Bia%C5%82owie%C5%BCa_Forest,_Poland_(4664117735).jpg>) | Frank Vassen       | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)       |
| `cat-print`          | [Katzenpfotenabdruck im Schnee 20230122 HOF07937.png](https://commons.wikimedia.org/wiki/File:Katzenpfotenabdruck_im_Schnee_20230122_HOF07937.png)                                 | PantheraLeo1359531 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)       |
| `roe-print`          | [Roe deer tracks on a muddy path in Tuntorp.jpg](https://commons.wikimedia.org/wiki/File:Roe_deer_tracks_on_a_muddy_path_in_Tuntorp.jpg)                                           | W.carter           | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `boar-print`         | [Wildschwein Trittsiegel.jpg](https://commons.wikimedia.org/wiki/File:Wildschwein_Trittsiegel.jpg)                                                                                 | Kiki63             | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `badger-print`       | [Carcassonne - Empreintes de blaireau.jpg](https://commons.wikimedia.org/wiki/File:Carcassonne_-_Empreintes_de_blaireau.jpg)                                                       | Tylwyth Eldar      | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

The wolf photograph is from Białowieża Forest in Poland, not Brandenburg. The species is the same European grey wolf (_Canis lupus_).

The app source is under the MIT License. Photographs keep their Commons licences. See [LICENSE](LICENSE) and [SOURCES.md](SOURCES.md).
