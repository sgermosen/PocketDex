---
id: T-270
title: Search the web for 173 Spanish names that nobody has looked up
phase: 2
tier: haiku
size: M
area: content
status: taken
since: 2026-12-30 07:05
by: 2026-12-30-a
needs: []
files: [tasks/T-001-search-and-register-the-names.md, packages/content/src/es/*, tools/test/given-up-names.test.ts]
verify: npx vitest run --project tools given-up && npm run content:check
parts: []
---

## Goal
Every name of a Brumigo should be ours. The English names and the names of the globes were looked up when they were invented, 173 Spanish names were not. The search of the others found a toy, a talking clock and an insult behind four names, so this one will find some, too. Better we find them than a lawyer of somebody else, or a mother in Mexico.

## Read first
- `tasks/T-001-search-and-register-the-names.md`, step 4: the list below *Not searched yet*, the table *Given up* and why each of them went
- `docs/guides/TRANSLATE.md`: how a Spanish name is made (two words that fit the creature, a small smile, easy to say)

## What is there already
- The 173 names stand in T-001. What a creature is: `git grep -n "name: 'Castillojín'" packages/content/src/es` shows the file and the id, the file of the same globe in `packages/content/src/realms` shows what it looks like
- `HEARD_IN_NAMES` in `packages/content/src/words.ts`: what nobody may hear in the middle of a name. `npm run content:check` uses it
- `tools/test/given-up-names.test.ts` reads the table *Given up*, so that no name comes back

## Steps
1. One search for each name, in quotation marks: `"Castillojín"`. When nothing comes, once more without them and with *juguete OR juego OR peluche OR app*. Nothing found is the best result and needs no line.
2. **Something found?** Three questions: Is it sold to children, or is it a game, a book, a film or a series? Is it a person who is known by this name? Is it a rude word, an insult or slang in any country that speaks Spanish? One yes is enough for the table.
3. For each yes: one row in the table of T-001 that asks the lawyer (name, link, second name) when only the sound is close, or in the table *Given up* when it is the same word for the same kind of thing, or rude. A second name comes with it: search that one, too.
4. A name that is given up changes in `packages/content/src/es/<globe>.ts` and in every text that says it (`git grep`). The id never changes.
5. Take the names that were searched out of the list *Not searched yet*. When you stop in the middle, the list says how far you were.

## Easy to get wrong
- A surname, a village or a user of a forum is not a reason. Neither is a company for tractors
- Do not register, order or write to anybody. Searching is all
- No name of another game or series in code, content or a commit message. Only the table of T-001 may name them, with a link

## Done when
- [x] The list *Not searched yet* is empty
- [x] Every find has a row with a link, and every name that was given up has a new one that was searched as well
- [x] `npx vitest run --project tools given-up` and `npm run content:check` are green

## Where it stands
Finished on 30 December 2026. Four quick readers looked up all 173 names, an editor judged the 19 finds and read the whole list aloud for a second meaning in seven countries.

- **No name was given up.** Nobody sells a toy, a game or a book under one of these names as far as the search shows, and none is rude.
- **One new row for the lawyer:** *Cortorrisa*, one letter away from a comedy podcast for adults. The second name, *Chisporrisa*, was searched: nothing. *Hoyudini* stood in the table of real people already.
- **The other 17 finds need nothing:** they share a syllable or two with something in another trade (a cereal, a medicine, a supplier of electricity), or are the ordinary word inside the pun (impostor, matrioska).
- *Pantafrío*: one reader remembered a haulier with this name. Four searches did not show one. It would be another trade, so the name stays.
- *Sombrachís* stays although *Deseachís* went: there the whole name was a sentence about a drug, here everybody hears the sneeze.
- What nobody can say from here: whether a name stands in a register. That is the lawyer's part, in T-001.
