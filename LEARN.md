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
