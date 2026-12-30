---
id: T-114
title: Let people who speak the language every day read every text, in two rounds
phase: 3
tier: human
size: M
area: translation
status: open
needs: [T-078, T-164]
files: [tools/reading-sheet.ts (new), tools/test/reading-sheet.test.ts (new), package.json, packages/content/src/es/*, packages/content/src/realms/*, packages/content/src/festivals/*, packages/i18n/src/es/*, packages/i18n/src/en/*, docs/legal/es/*, docs/legal/en/*, docs/store/LISTING_ES.md, docs/store/LISTING_EN.md, apps/server/src/mail/texts.ts, apps/server/src/services/letters.ts, apps/server/src/routes/link-texts.ts, apps/mobile/plugins/texts/es.json, tools/album-page/words.json, docs/guides/TRANSLATE.md]
verify: npx vitest run --project tools reading-sheet && npx vitest run --project i18n && npm run content:check -- --language=es && npm run store:check && npm run legal && npm run typecheck
parts: []
---

## Goal
About 55,000 Spanish words and as many English ones were written by people and machines who do not speak the language at their own kitchen table. The game lives from small jokes and from sentences that a grown-up trusts: *"I agree that..."* must be right, *"Born from one lost sock"* must be funny. No machine can say whether a joke is a joke. After this task three people have read everything, and what they found is a rule that a test keeps.

## Read first
- `docs/guides/TRANSLATE.md`, "Words that are fixed in Spanish"; `docs/STORY_BIBLE.md` 3
- The comment at the top of `packages/content/src/es/cozy-hollow.ts`: the voice, and words with a rude cousin
- `docs/store/README.md` 7, step 3; `docs/COMPLIANCE.md` 10

## What is there already
- Every text exists in both languages with the same keys; tests find missing ones, wrong placeholders and forbidden words (`packages/i18n/test/texts.test.ts`, `npm run content:check`)
- **Decided** (TRANSLATE.md): one Spanish for everybody, neutral Latin American, "tú" and "ustedes", finished things in the simple past, no word that is rude somewhere
- **Not kept everywhere**: `letters.ts` ("¿No has sido tú?", six places) and `link-texts.ts` (two) speak like Spain. In the legal texts and globes look at each *has/ha/hemos + -ado/-ido*: with "todavía" it is right everywhere
- **Before the readers**, one editor goes through all of it: T-164. Part 1 may be read earlier, when the first families are waiting for their letter
- Order of the words: legal 5,900, letters and web pages 2,800, interface 4,600 (more with every new screen), store 1,200, creatures and stories 40,700

## Steps
**A. A sheet that everybody can read** (an agent, half a day)
1. `npm run reading -- --part=1` writes `.data/reading/part-1.html`: one page without network, big letters, English on the left, Spanish on the right, above each group who speaks and where it appears (*"Wick, on the globe, when it gets dark"*). Behind each line a field for a remark and the buttons *funny*, *not funny*, *I would never say this*. *Save my remarks* downloads `remarks-<part>.json` with key, language, text and remark, nothing about the reader.
   Texts come from `flatten` (`packages/i18n/src/translator.ts`), `rawContentIn` (`@game/content`), the constants of the letters and the Markdown files. `--remarks=<file>` prints for each remark the file and line where the text stands.
2. Parts of at most one hour (about 9,000 words): 1 = consent, letters, safety sentences, welcome, first outing, encounter · 2 = the rest of the interface, legal texts · 3 = store · 4 to 8 = two globes or six festivals each.

**B. Three readers** (the owner finds them; `docs/MARKETING.md` 12 has money for it)

| Reader | Reads | Asks |
|---|---|---|
| From **Latin America**, best with a child at home | everything Spanish | Would you say it like this to your child? Is a word rude in a country you know? |
| From **Spain** | parts 1, 2, 3 and two globes | What sounds foreign? What would you not understand? |
| With **English** as first language | parts 1, 2, 3 and two globes | Is it warm, or is it translated? |

3. **Round one, before wave 1 (18 January 2027): part 1.** Wrong here means that a consent is not valid or that a child does not stop at a road. The lawyer reads the legal texts for the law, the reader for people: both, in this order.
4. **Round two, before the store pages open: everything else.** Read at least one globe **aloud** to a child or to another grown-up, and note where nobody laughed. Read ten names of Brumigos aloud: can a child of five say them?
5. Read part 1 once more **in the app**, with "read aloud" switched on: the voice of the phone stumbles over other words than the eye.

**C. Put it into the game** (an agent, one or two hours per part)
6. Each remark becomes a change, or an answer why not. English is the source: a joke that dies in Spanish gets another joke in Spanish, never an explanation.
7. What appears twice becomes a rule: a word into the list of T-103 (`packages/content/src/words.ts`), a line into the table of TRANSLATE.md.
8. A legal text that changes its meaning gets a new date in its head, and everybody is asked again. A comma does not. Decide it for each text and write it into the commit.

## Easy to get wrong
- *"Para jugar, nos paramos"* (`onboarding.ts`, `home.ts`, `docs/legal/SAFETY_CONCEPT.md`, `docs/legal/es/before-the-first-walk.md`): in half of America "pararse" is to stand up. Ask the reader from Latin America; *nos detenemos* is clear everywhere. All places change at once
- *"Juega con una persona mayor"* (`ar.safety.words`, word for word in `docs/legal/STORE_FORMS.md` 6): an elderly person in most countries, and *"quédate quieto"* speaks to boys only. Better: *"Juega con tu adulto. [...] Después, no te muevas."* Both places change at once, and so does the test "calls a grown-up" in `packages/i18n/test/texts.test.ts`
- Spain has 47 million people, Latin America more than 400: when both disagree, take the word that both understand, not the word of the stronger reader. Two sets of Spanish texts mean twice the work for ever. Only if the reader from Spain names more than twenty places that hurt, open a task for it
- The Spanish texts avoid "he or she" by turning the sentence. A reader will find one or the other line stiff: turn it again, do not add an ending
- The readers are not our employees and not in the repository: no names, no addresses, not in commits either. A thank-you by name stands in the credits only if they want it (T-073)
- Buttons have room for 18 letters. The sheet shows the limit beside the field, otherwise the best suggestion does not fit
- Do not let a language model "improve" what a person has chosen

## Done when
- [ ] Part 1 was read by all three before the first family of wave 1 got its letter
- [ ] All parts were read, every remark has a change or an answer (`.data/reading`, not in Git; the numbers stand in the journal)
- [ ] `letters.ts` and `link-texts.ts` speak like the rest
- [ ] A child laughed at least once while somebody read a globe aloud. If not, write down which globe: that is a task of its own
- [ ] The verify command is green

### Seen from outside
- From 2026-12-30-a: *una persona mayor* in `packages/i18n/src/es/ar.ts` means an old person to many families; everywhere else the app says *un adulto*. And *nos paramos* means *we stand up* in much of Latin America. It stands in `home.ts`, `onboarding.ts` and `ar.ts` and
  in `docs/legal/es/before-the-first-walk.md`, and must be the same sentence in all of them. *Nos detenemos* or *nos quedamos quietos* is understood everywhere. A native reader decides, then all four places change in one go
- 30 December, by the second pair of eyes of T-069, moved here from T-078: the English texts in `docs/legal/en` have straight quotation marks and apostrophes (`"This is an adult."`, `{nickname}'s`; `privacy-notice.md` lines 15, 41, 42, 44, 49, 67, 78, 128, 152, 153,
  `parental-consent.md` 16, `terms-of-use.md` 100). The game writes “ ” and ’ everywhere, and the title of the consent shows it. The Spanish ones are right. Change the texts themselves, then the web pages of `infra/pages.mjs` are right as well. `mail.test.ts` compares text 1 of the consent with the first letter
  word by word: `child's` in `apps/server/src/mail/texts.ts` changes in the same go
- From the review of the content, 30 December: seven Spanish names say something harmless and still make somebody laugh somewhere. We keep them until **one reader each from Chile, Argentina, Venezuela and Mexico** has heard them aloud: *Cucharlupa*,
  *Cucharonesa* and *Almocuchara* ("cuchara" is vulgar in Venezuela, Guatemala and El Salvador), *Yacasitera*, *Gorretera* and *Pozo de la Tetera* ("tetera", Argentina), *Nana Mira* ("nana" is the nanny in ten countries and the housemaid in Chile; the
  story says "mi nieto"). What a name must not sound like is in `HEARD_IN_NAMES`, `packages/content/src/words.ts`: another part comes with a bad and a good name in `packages/content/test/support/sentences.ts`
- From the builder of the second phone (T-061), 10:53 UTC, 30 December: the interface has two words for a child. *Menor, menores* in eight places (`account.ts`, `pairing.ts`, `problems.ts`, `rules.ts`), *niños* or *un niño o niña* in six (`approvals.ts`, `pairing.ts`, `parents.ts`), sometimes on two pages in a row. `docs/legal/README.md` 5 keeps
  *menor* for places where the law needs it. A native reader chooses the warm word, then all places change in one go; the buttons have room for 18 letters

- 30 December, 16:30 UTC, from T-038: what Wick says at the sleeping globe (`asleep.hello` in `home.ts`) is shorter than the edition of T-164, in both languages: *Shhh, todos duermen. ¿Despertamos el farol?* On the smallest phone the old one needed six lines and
  covered the globe. Whoever changes it keeps it at four lines there: `e2e/globe.spec.ts` "on the smallest phone Wick is brief" measures it
- 30 December, 14:13 UTC: *Valientina* and *Valienterna* are two families and differ by two letters. `npm run content:check` says so (yellow). A native reader decides whether a child mixes them up when somebody reads the names aloud
