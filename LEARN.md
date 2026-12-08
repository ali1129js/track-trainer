# LEARN: Track Trainer preview

A small trainer is mostly a data problem. The screens are simple once the animals live in a checked JSON file rather than in the components.

## What this preview practises

- Zod at the boundary: `parseCatalogue` is the only way the JSON gets into the app. A bad lookalike id, a quiz with no right answer, or an inverted width range fails the load, not a later screen.
- Field clues as filters, not as flavour text. Toe count, claw marks, width bucket and gait are the same four questions in the quiz explanation, the lookup, and the animal card.
- Honest uncertainty. Official German guidance says a single wolf print cannot be told from a large dog. The quiz says that out loud instead of pretending the photo settles it.
- Licences travel with the file. Author, licence, Commons title, source URL and the change you made sit next to each image in the data, and again under the photo.

## Things to try on paper

- Add a fifth clue, for example "dewclaws visible: yes / no / not sure." Which animals would need a new field, and what would you do when the ground is hard and the clue is missing?
- Write a second quiz question for the fox that uses the trail photo (`fox-trail`) instead of the single print. The schema already allows `image: "trailPhoto"`.
- Compare `tokens.css` here with the portfolio or Council of Eight. If the colour block in `universal.css` matches line for line, the shared theme set is doing its job.

## Data-driven levels, and why migration is careful

The first version of this trainer started at Advanced, whether you were ready or not. Beginner and Advanced are now two records in `animals.json`, not two code paths. Each level names its animals, its quiz, whether a hint is required, how many answer choices are allowed, the intro steps, and the result copy. Adding a third level, or a fifth beginner animal, should be a JSON change that Zod checks at the door.

The chosen level is stored with theme, scheme and motion in one versioned `track-trainer.prefs` blob. Older single keys (`track-trainer.theme` and friends) are still read and copied into that blob, and they are never deleted. If the new key is broken, the raw value is copied to a timestamped backup first; valid fields are kept, missing ones fall back, and nothing already saved is wiped to make room.

The same idea is used for quiz scores, in a separate `track-trainer.progress` key. Theme prefs and scores must not share a blob, because a failed parse of one should not put the other at risk. An unversioned last-score record is copied to a backup key and then written as v1 with rounds and best score filled in from what was there. A first visit still writes nothing until a quiz is finished.

## Telling the visitor a new version is ready

`skipWaiting()` lets a new service worker replace the old cache as soon as it installs. That is good for hikers who should not be stuck on a stale animal file, but the page that is already open still has the old JavaScript in memory. The first time a worker takes control, the app only shows "Available offline". A later take-over, when a worker was already in charge, shows a small reload notice instead of refreshing the page for you. A forced reload in the middle of a quiz would be worse than reading yesterday's script for one more minute.

## Growing the catalogue without breaking it (TT-03)

Hare, red squirrel, otter and red deer were added, plus a "Birds (group)" card. The work was almost all data and sources; the only code was five new SVG diagrams and one word in the lookup.

- **The schema did the reviewing.** Every new entry had to pass `parseCatalogue`: the diagram id must match the animal id, lookalikes must exist, quiz choices must be in the level, and a quiz that asks for a trail photo fails if there is none. The hare, squirrel and bird photos are trail groups, so they sit in `trailPhoto` and their quiz items say `image: "trailPhoto"`.
- **A group card is honest when a species card would not be.** One bird print rarely tells you the species. A labelled group card with "three toes forward, one back" teaches the useful step and does not pretend to more.
- **Disagreement is data.** Swiss and Thuringian otter sources disagree on whether claw marks show. The card says so, and the width is a range from four sources (5–8 cm), not one number. Red deer figures are for average males, so the card says females and young can measure a little smaller.
- **Ranges and buckets are different questions.** `widthCm.min/max` is what sources measured; `buckets` is what a hiker with a rough guess might answer. A hind or young red deer can fall under 6 cm, so red deer is in both the "4 to 6" and "over 6" buckets.
- **Tests that pin old content still matter.** The original seven Advanced questions are checked to be unchanged and first; the new ones are appended. A saved score from yesterday's seven-question round stays valid, because progress stores each round's own total.
- **Licences per file.** CC BY-SA 2.5 and 4.0, CC BY 4.0 and CC0 all appear. Each photo keeps its author, licence link, source URL and the change made, both in `animals.json` and in `SOURCES.md`, and a test checks that each new photo's author appears in `SOURCES.md`.

Try on paper: the hare and squirrel both make groups of four. Which single clue in the lookup would you add to tell them apart quickly (hint: how the two front prints sit)?

## A measuring tool that admits what it does not know (TT-04)

`src/lib/measure.ts` holds the maths; `src/screens/Measure.tsx` only collects points and shows the answer. That split is what makes the helper testable without a browser.

- **Scale from a known object.** A 2 euro coin is 25.75 mm (ECB) and a bank card is 85.60 mm (ISO/IEC 7810 ID-1). If the coin is 206 px long in the photo and the print is 400 px wide, the print is 400 × 25.75 / 206 ≈ 50 mm. Pixels cancel out, so the same function works for screen millimetres in the typed mode.
- **Always a range.** Each tap can be off by a few pixels at both ends, so the low end uses the shortest print and longest reference that fit the taps, and the high end the opposite. A further ±10 % covers a camera that is not square to the ground or a coin lying higher than the print. The result reads "about 5 cm, likely 4.4–5.7 cm", and the lookup buckets it overlaps are both offered.
- **No scale, no number.** The return type is a discriminated union: `no-scale`, `too-small` or `estimate`. The UI cannot show centimetres unless the type says it has them. A reference shorter than 30 px is refused instead of producing a confident-looking number.
- **An on-screen ruler needs calibration.** CSS centimetres are not real centimetres on most screens. The visitor lays a bank card on the screen and moves a slider until the box matches. That calibration is saved only when they press Save, in its own versioned `track-trainer.ruler` key; an unreadable old value is copied to a backup key before it is replaced.
- **Privacy by design.** The photo is opened with `URL.createObjectURL`, drawn in an `<img>`, and released when a new photo is picked or the screen closes. Nothing is uploaded or stored.
- **A real-browser check found two layout bugs jsdom could not.** The ruler stretched the page column at 390 px (fixed with `min-width: 0` on stack children, so the ruler scrolls inside its panel), and the step text changed height between steps, shifting the photo under the visitor's finger (fixed with a reserved height). axe then asked for the scrollable ruler area to be focusable, so keyboard users can scroll it.

Also in this commit: `.prettierignore` now protects `src/theme/universal.css`. A broad `prettier --write src` in TT-03 had reformatted that shared copy; it is restored byte-for-byte to the showcase file, and the home text now lists all twelve cards.

Try on paper: a fox print photographed at a 30 degree tilt looks about 13 % narrower across the tilt direction (cos 30° ≈ 0.87). Does the ±10 % margin cover that? What would you tell the hiker?

## Trail patterns as data you can test (TT-05)

A single print photo is a poor way to learn gait. The three patterns the lookup asks about (straight line, staggered pairs, groups of 4) are now original SVG diagrams, on every Advanced animal card (next to the fox trail photo where there is one) and in a "What do the three patterns look like?" help panel under the gait question.

- **Geometry lives in a function.** `trailMarks(pattern)` in `src/lib/trail.ts` returns the mark positions; `TrailDiagram` only draws them. Tests check the shape itself: a straight line has one y value, pairs alternate left and right while moving forward, groups contain exactly four marks with a gap between groups longer than any group, and every mark stays inside the drawing so nothing is cropped at 390 px.
- **Teaching shapes, not tracings.** The marks are plain ovals, not species prints, and the caption says the direction of travel and that the drawing is not to scale.
- **Theme-proof by construction.** Every fill and stroke is `currentColor` at different opacities, on the `--surface-2` panel background. A test asserts that no other colour value appears, and a real-browser axe pass in Gloss and Neon, light and dark, at 1280 and 390 px found no serious issues and no overflow.
- **Beginner stays simple.** Beginner cards do not show the trail diagram; that level teaches print shape first.

Try on paper: draw a trotting fox that "schnürt" next to a trotting dog. What single measurement would show the difference in the diagram (hint: the sideways distance of each print from the dashed line)?

## Derived counts beat hard-coded ones

The Advanced animal list still said "Seven animals you may meet on a Brandenburg path" after TT-03 added five cards, and the Advanced tagline under it still said "All seven animals". Nothing broke, so no test failed. The number was typed into the text, not read from the data.

- **One source of truth.** The heading now spells out `animals.length` from the cards actually listed for the level (`countWord` in `src/lib/countWords.ts` turns 4 into "four" and 12 into "twelve", and falls back to digits above 20). The tagline in `animals.json` uses a `{animalCount}` placeholder that the screen fills with the same count.
- **Test the link, not the number alone.** `src/test/animal-count.test.tsx` renders the list for each level and checks that the heading matches the number of cards on the page. It also checks that no level tagline hard-codes a count of animals. Add a thirteenth card and the text follows; forget the placeholder and the test fails.

Try on paper: which other texts in an app quietly repeat a fact stored elsewhere (a version number, a price, a date range)? Pick one and say where its single source should live.

## i18n: keep the words as data, and always have a fallback

Track Trainer now speaks German (the default) and English. The rule behind it: text is data, not code.

- **Strings live in one flat file per language.** `src/i18n/en.json` and `src/i18n/de.json` hold every UI sentence as `"dotted.key": "text with {placeholders}"`. A screen calls `t("quiz.next")`. To change a German word you edit one JSON line; no component changes. Sentences with a number use plural keys (`.one`, `.other`), so "1 Tier passt noch" and "5 Tiere passen noch" both come out right.
- **Content is an overlay.** `public/animals.json` stays the English source of truth (ids, numbers, photos, licences). `public/animals.de.json` only carries the translated text, keyed by animal id and quiz id, and is laid over the English data at run time. Both are validated with Zod. The overlay schema is strict, so a mistyped field name is an error instead of a silently ignored line.
- **Fallback, always.** A missing German string shows the English one, and a missing English key shows the key itself, so nothing ever renders blank. If `animals.de.json` cannot load, the page shows German UI with English content rather than failing.
- **Tests keep the fallback honest.** One test checks that both string files have exactly the same keys and no mistyped placeholders. Another lists every English content field that the German overlay does not translate yet, and expects an empty list. The fallback is for the user's safety, not an excuse to ship half a translation.
- **Grammar needs data too.** German names take an article and a case ("dem Reh", "den Vögeln"), so each animal in the overlay has `forms` (nominative, accusative, dative). Sentences are written with those forms instead of gluing a name onto a template. Number words need a locale as well: `countWord(12, "de")` is "zwölf", and "ein" before a noun but "eins" on its own.
- **Saved data is never wiped.** The language choice has its own key, `track-trainer.lang`, so the prefs, progress and ruler data are never rewritten. Reading the key writes nothing; an unreadable value is backed up before it is replaced.

Try on paper: pick one sentence in the app that joins a name to a template ("Open the fox card"). Write it in German with three different animals (der Fuchs, die Katze, das Reh). Which part of the sentence has to change with the animal, and where would that data live?

## Accessibility checks with axe, and what they cannot see (TT-07)

axe is a rule engine that reads the rendered page and reports problems it can prove from the code: a button whose accessible name leaves out its visible text, a missing `lang`, an image without alt text, text whose colour contrast is too low. Each finding has an impact (minor, moderate, serious, critical). `npm run e2e` runs axe in a real browser on every screen and state, in German and English, Gloss light and Gloss dark, at 1280 and 390 px.

What this pass found, and the fixes:

- **Label in name (serious).** The language buttons show "EN" and "DE", but their `aria-label` was "English" and "Deutsch". Axe splits text into words, so "EN" is not found inside "English". A voice-control user who says "EN" would not hit the button. The `aria-label` is now "EN English" and "DE Deutsch", so the visible text is part of the accessible name.
- **No `h1` (moderate).** The wordmark was a `<p>`. It is now the page's single `<h1>`.
- **Contrast axe could not judge.** The Gloss cards and buttons use gradients, so axe reports those text nodes as "incomplete" instead of pass or fail. The colour tokens were checked by hand against both ends of each gradient. One real problem turned up: the other-language name on a quiz choice (`.choice-de`) kept its muted colour after the choice turned green or red, which gave about 1.1:1 to 3.4:1. It now inherits the choice's own text colour, which is 5:1 or better.
- **Lost keyboard focus.** Answering a quiz question disables the choice buttons, and "Next print" replaces the question. In both cases focus fell back to `<body>`, so the next Tab started again at the skip link. Focus now moves to the explanation after an answer, to the new question heading after "Next print", and to the result heading at the end.

The limits: axe finds only part of the accessibility problems on a page. It cannot tell whether the Tab order makes sense, whether focus is visible, whether a screen reader announces a change such as the quiz explanation, or whether the text is understandable. So the e2e script also tabs through every screen and checks the focus outline, and the keyboard-only flow through the quiz is checked by hand. Passing axe is a floor, not a certificate.

Try on paper: take the language button `<button lang="en" aria-label="English">EN</button>`. Write down what a screen reader reads and what a voice-control user would say. Then change the `aria-label` so both work, and explain why removing the `aria-label` would also fix the axe rule but lose the full language name.
