---
id: T-164
title: Finish the Spanish edition by one hand, from the names to the last button
phase: 3
tier: sonnet
size: M
area: translation
status: done
needs: []
files: [packages/content/src/es/*, packages/i18n/src/es/*, apps/mobile/src/services/grown-up/number-words.ts, apps/mobile/plugins/texts/es.json, apps/server/src/services/letters.ts, apps/server/src/routes/link-texts.ts, apps/server/src/mail/texts.ts, tools/playable/words.json, infra/pages.mjs, docs/guides/TRANSLATE.md]
verify: npm run content:check -- --language=es && npx vitest run --project i18n && npx vitest run --project content && npm run typecheck
parts: []
---

## Goal
More than ten people wrote the Spanish texts, each of them one globe or one screen. Each part is good, but together they call the same thing by three names, and some Brumigos have a name that is no joke in Spanish. **One** editor reads everything in one go. After that three people who speak the language every day read it (T-114), and they should not have to find what we know already.

## Read first
- `docs/guides/TRANSLATE.md`, all of it; the comment at the top of `packages/content/src/es/cozy-hollow.ts` (the voice)
- The comment at the top of every other file in `packages/content/src/es/`: it names the jokes that were made **on purpose** and that look like mistakes (*papelón*, *siéntate*, *diente de león*). Leave them
- `docs/STORY_BIBLE.md` 3 and 4

## What is there already
- On 24 December all globes and festivals were read once. 82 names were made new, among them Regamenco (Wateringo), Cantabotón (Pushalala), Tamborolla (Potatatam), Gansadiós (Goosebye), Sabanoceronte (Linenoceros), Holostra (Helloyster), Hipogótamo (Drippopotamus). They are good: do not start again
- Words that are rude somewhere (*bolita, palito, chichón, chorrito*) are out. Kindness Week no longer praises secrets. The two families with two fathers say so clearly (*un papá y otro papá*). `content:check` finds nothing
- `packages/content/src/words.ts` finds words that we never write. A new rule belongs there and gets one bad and one good sentence in `packages/content/test/support/sentences.ts`

## Steps
1. **Read all names in one list**, English beside Spanish: `rawContentIn` of `@game/content` gives both. Read each one aloud. A good name is a Spanish pun or a Spanish sound, a child of five can say it, and it is not rude in Mexico, the Caribbean, Argentina or Spain. Look up each new one in the dictionary of Americanisms (asale.org).
   - **Still English**, a Spanish child hears no joke: Knozzle, Swoonflower, Thirstle, Clamute, Soggabond, Justaminnow (idea: Minutiburón), Nobodear, Somebodear, Everybodear (Nadiecito, Alguiencito, Todomundito), Lullawolf (Arrullobo), Soapiter (Jabúpiter), Foghankie (Trompañuelo), Wheezebra (Cebruf)
   - **Crabaret** sounds like the place for grown-ups (idea: Cangrejazz)
   - **Telodijenchufe** has 14 letters, that is the limit: look at it in the album on the smallest phone. Tomanorak: *anorak* is not said everywhere
   - **Close to a name that belongs to somebody**: Pankenstein, Shakespera, Avalantía. They stand in the list for the lawyer (T-001). Find a second name for each now and write it into that list
2. **Single places**

   | Where | What |
   |---|---|
   | `es/backyard-wilds.ts:219` and `es/long-light.ts:27` | the same trick *¡Cof, cof!* twice |
   | `es/dreamlight-library.ts:410` | *sapo del día*: nobody says that |
   | `es/snowdrift-lane.ts:101` | *ahorita* is another time in every country |
   | `es/crumb-kingdom.ts:363` | *padrastro* is also the stepfather |
   | the festival *La Luz Larga* | is the high beam of a car (idea: *El día más largo*) |
   | the globe *Calle Callada* | nothing in it says snow, the English name does |
   | texts with *caracola* | the pictures show scallops: *concha* is rude in Argentina, *vieira* is right and strange. Decide once |
   | Costumato | speaks of green card, the model wears green felt |
   | Latecomet, the samosa, the maple syrup | text and picture must show the same thing (ice or snow, *empanada*, *miel*) |
   | Kindness Week, *tan amable que dura dos* | is only true while it lasts two weeks: look at its dates |
   | nursery songs (*Caballito blanco*, *¿Dónde están las llaves?*, *Un barquito chiquitito*) | known in every country? Otherwise a joke that needs no song |
   | *cempasúchil* | right for Mexico. Does the sentence still work for somebody who does not know the word? |
3. **One word for each thing**, in all globes and all screens. Decide, write it into the table of TRANSLATE.md, then `git grep` for the others: *balde* or *cubo*, *auto* or *coche*, *cremallera* or *cierre*, *chancla*, *refrigerador* or *nevera*, *control* or *mando*, *suéter* or *jersey*, the word for the photo smile (*queso, patata, whisky*). In the table stands *tu adulto*; `packages/i18n/src/es/home.ts` says *tu persona adulta*, `shell.ts` and `problems.ts` say *una persona adulta*. Take one for "yours" and one for "any"
4. **The interface**, file by file in `packages/i18n/src/es/`, best in the pictures of `npm run e2e`. Is it an order or an invitation? Does the same button have the same word everywhere? Buttons have room for 18 letters
5. **What the check does not see**, because it lies outside of the two packages: the seven files at the end of `files`. In `letters.ts` and `link-texts.ts` *"¿No has sido tú?"* and its like speak like Spain: *"¿No fuiste tú?"*
6. **TRANSLATE.md** gets a list of these places, so that Portuguese (T-010) does not forget them either: `number-words.ts`, `plugins/texts/<language>.json`, the letters and link texts of the server, `tools/playable/words.json`, `WORDS` in `infra/pages.mjs`, the invented names for children

## Easy to get wrong
- Never change an `id`. Only names and texts
- A name appears in other texts too, for example in quests and in the story. After each new name: `git grep` for the old one, also in `docs/store`
- The letter for the consent and the texts in `docs/legal` are not part of this task: a change there means a new version and a new question to every family
- New screens arrive every day. Somebody who has a task may be writing in the same file of `packages/i18n/src/es` right now: change your lines only, save often
- An unfinished joke is no reason for an explanation. Find another joke

## Done when
- [x] Every line of steps 1 and 2 has a change, or a sentence in the comment of its file why it stays
- [x] The table in TRANSLATE.md names one word for each thing of step 3, and `git grep` finds no other
- [x] Letters, link pages and permission questions read like the game
- [x] The verify command is green

## Where it stands
**All six steps are done, and a second pair of eyes has read everything** (30 December).

Looked at by 2026-12-30-a: all globes, festivals, items, quests and interface texts from the first to the last line, English beside Spanish, then the letters, link pages, permission questions and the store page. Changed:

- **Names**: 183 more Brumigos have a name that a child who speaks only Spanish hears and can say; 298 of 368 now. The pun stands beside each in its file; 70 stay because they work in both languages. Every name has at most 14 letters and exists once
- **Single places**: *serpiente loca* (Manguerumba), *Farol de bola de nieve*, *Semilla de sueño grande*, *Listo a las 1:05* (it is "a la 1:05"), the shelf *Comida*; in `ar.ts` *persona mayor* (elderly), *Para mayores*, *Primero nos quedamos quietos*, *conduces*, *desactivada*
- **Tests**: `packages/content/test/translate.test.ts` (no name twice, no old name left in another text), `packages/i18n/test/texts.test.ts` (no hour behind "a las", no "persona mayor"), `e2e/spanish.spec.ts` (all 368 names of the album on the smallest phone, the longest ones on their own page, the shelves of the stall): 3 passed

What the next one should know:

- **Not searched**: *asale.org* cannot be reached from this machine. The new names were judged by knowledge only; T-001 and T-114 have the list and the question
- **Left alone on purpose**: *"Para jugar, nos paramos"*, *"Primero nos paramos"* and *"Juega con una persona mayor"* stand word for word in `docs/legal`. T-114 changes text and document at once
- **Seen on the smallest phone, both in files of T-040**: two globes lose the end of their name on top of the page (*Reino de las Buenas...*, *Biblioteca Duermev...*, `Leaf.tsx`, `lines={1}`), and long names below the stickers are whole but touch each other
  (*BarrifresaManguerumba*, `StickerPlace.tsx`: the narrowed name fills its place without a gap)
- **English notes on Spanish pictures** are no fault of the texts: the test changes the language while a note, a question or a card is already open
- **Whoever fills one of the empty files** (`account`, `bag`, `family`, `friends`, `garden`, `gifts`, `match`, `parents`, `settings`, `together`, `trade`, `wardrobe`) follows the table in TRANSLATE.md. T-114 reads them
