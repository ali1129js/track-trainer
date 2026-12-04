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
