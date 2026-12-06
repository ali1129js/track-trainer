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
