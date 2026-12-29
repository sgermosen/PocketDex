---
id: T-047
title: Say in both languages why a soft spot helps and what makes a Brumigo grumble
phase: 1
tier: haiku
size: S
area: translation
status: taken
since: 2026-12-29 23:02
by: 2026-12-29-a
needs: []
files: [packages/i18n/src/en/common.ts, packages/i18n/src/es/common.ts, packages/i18n/src/vocabulary.ts, packages/i18n/test/reasons.test.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project i18n
parts: []
---

## Goal
"Hot cocoa needs a marshmallow." The 36 little reasons of the soft-spot chart are how a child learns it by common sense. Today they exist only in English, inside the rules, so a Spanish family would read
English. After this task every screen (album, encounter, Cheer-Off) can say them in the language of the player.

## Read first
- `packages/core/src/chart.ts`: `SOFT_SPOTS` (each element has exactly two entries `{ needs, because }`) and `GRUMBLES` (one entry `{ at, because }`). It stays as it is
- `packages/i18n/src/vocabulary.ts` (15 lines of types: the compiler asks for a word for every id) and the group `element` in `packages/i18n/src/en/common.ts` and `packages/i18n/src/es/common.ts`
- `packages/i18n/test/texts.test.ts`: the checks that already run over every text, among them the list of words that we never write

## What is there already
- `common.softSpot` as a word stands in `common.word.softSpot`, the names of the elements in `common.element.<id>`. The 12 ids are `ELEMENTS` from `@game/core`
- `t` is typed and accepts a key that is put together from a union type: ``t(`common.because.${element}.first`)`` compiles when `element` is an `ElementId`

## Steps
1. `vocabulary.ts`: import nothing new, `ElementId` is there. Add to `Vocabulary`:
   ```ts
   /** Why the first and the second soft spot help, in the order of SOFT_SPOTS in @game/core. */
   because: Readonly<Record<ElementId, Readonly<{ first: string; second: string }>>>;
   /** Why it grumbles at the charm in GRUMBLES. */
   grumble: Words<ElementId>;
   ```
2. `en/common.ts`: add the groups `because` and `grumble` behind `effect`. **Copy the English sentences letter by letter from `chart.ts`**: `because.<element>.first` is `SOFT_SPOTS[element][0].because`,
   `second` is `[1]`, `grumble.<element>` is `GRUMBLES[element].because`.
3. `es/common.ts`: the same groups at the same place with this table:

   | Element | `because.first` | `because.second` | `grumble` |
   |---|---|---|---|
   | cozy | El chocolate caliente necesita un malvavisco. | No hay nada como el lado fresco de la almohada. | Los calcetines mojados son lo peor. |
   | splash | Un baño sin barquito no tiene gracia. | A los veleritos les encanta un poquito de viento. | ¡El agua y la electricidad nunca se mezclan! |
   | bloom | A todas las flores les da sed. | Con el sol se estira y se estira. | ¿Pétalos helados? No, gracias. |
   | breeze | El viento lleva mucho tiempo esperando una cometa. | Le encanta soplar dientes de león. | Las paredes son muy maleducadas con el viento. |
   | pebble | Las piedras sueñan con dar saltos en un estanque. | Con un gorro de musgo, cualquier piedra se siente elegante. | La música muy alta hace temblar las rocas. |
   | frost | ¡Brrr! Necesita un abrazo calentito. | Un rayito de sol y se pone a brillar. | Con viento, el frío es más frío. |
   | zap | Algo firme a lo que agarrarse. | Hasta las pilas necesitan descansar. | ¡Qué lío de enredaderas! |
   | tune | Las canciones viajan con el viento. | Toda canción necesita un ritmo firme. | ¡Teclas de piano pegajosas! |
   | sweet | ¡El helado tiene que estar bien frío! | Un pastel espera su canción de cumpleaños. | ¡Se está derritiendo! |
   | dream | Primero, una manta. | Después, una canción de cuna. | Demasiado ruido para dormir. |
   | shine | Las estrellas necesitan la noche para que las vean. | Una chispita y se enciende. | Debajo de una manta nadie puede ver su luz. |
   | play | Los juguetes necesitan pilas nuevas. | ¡Pausa! Hora de un bocadito. | ¿La siesta? ¡Pero si el juego acaba de empezar! |

4. `packages/i18n/test/reasons.test.ts`, in the style of the last test of `texts.test.ts`: for every element of `ELEMENTS` the English texts are **equal** to the sentences of `SOFT_SPOTS` and `GRUMBLES`
   (imported from `@game/core`), and every Spanish one exists (`createTranslator('es').has(key)`) and differs from the English one. So nobody can change the chart and forget the texts.
5. Guide (`docs/guides/ADD_A_SCREEN.md`): the row `common.because…` leaves section 17; in section 12 `because` and `grumble` join the list *Already in `common`*.

## Easy to get wrong
- The order matters: `first` and `second` must never be swapped, a screen shows the picture of the charm beside the sentence
- T-054 adds other groups to the same three files at the same time. Pull before you push, and when both changed the same place keep **both** groups
- Do not touch `chart.ts`: the rules, the tests of `packages/core` and the workshop pages read it. No new area file either: `common` is the place for words that several screens share
- `common.effect` (`soft`, `plain`, `prickly`) is something else: one word for the result of a charm. It stays

## Done when
- [x] `npx vitest run --project i18n` and `npm run typecheck` are green
- [x] The new test turns red when one sentence in `chart.ts` or in `en/common.ts` is changed alone (try it once, then put it back)
- [ ] `npm run check` is green

## Where it stands
All of it is there: the 36 sentences in both languages, the types that ask for them, the test and the guide. What is missing is one `npm run check` over the whole tree, at the end of T-033.

- **"Veleritos", not "velas pequeñas"**, for *Little sails love a little wind*: "vela" is a candle as well, and no candle loves the wind. The table above is corrected.
- That the test turns red was tried on a copy of the texts, because others build in the same tree.
