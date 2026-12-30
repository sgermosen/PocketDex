# Translate

English is the source. Every language is a set of files with the same keys in `packages/i18n/src/<language>/`. `npm test -- --project i18n` names missing texts; the type checker lets them through, because they fall back to English.

Texts live in two places: the interface in `packages/i18n/src/<language>/`, and creatures, stories, items and festivals in
`packages/content/src/<language>/` (one file per globe, same ids as the English data; `npm run content:check -- --language=es` finds what is missing).

1. Copy `en/` to your language code, or open the existing one.
2. Translate meaning and joke, not words. A Brumigo gets a *name* of its own when a child who speaks only your language would not hear the joke in the English one or could not say it: at most 14 letters, the pun in a comment beside it. In Spanish that is four in five.
   A joke that needs a season, a food or a custom of one country is written anew: August is winter in Brazil, and hardly anybody there knows a paper crown from a cracker.
   Two words become one, so say it aloud and listen to the middle: "Todopack" was a schoolbag to us, and naked pictures to every teacher in Mexico. `HEARD_IN_NAMES` in `packages/content/src/words.ts` refuses what everybody hears.
3. Keep the placeholders (`{name}`, `{count}`) and the length: buttons at most 18 characters, bubbles at most 140.
4. Use the word list in [STORY_BIBLE section 3](../STORY_BIBLE.md#3-words-we-use). The forbidden words are forbidden in every language: nobody is caught, hurt or trained.
   A new language brings its own two lists in `packages/content/src/words.ts`, for texts and for names, with a bad and a good example for every entry in `packages/content/test/support/sentences.ts`.
   Begin with `EVERY_KIND` in that file: the days are counted, hurry, days in a row, somebody misses you … The test names every kind that your list still lets through. Then go through the comments of the Spanish list and write each group. A native speaker reads both lists before anybody can choose the language.
5. Speak to a child informally, to a grown-up politely.
6. Give every player a name in your language: `packages/i18n/src/nicknames.ts`. The English pair (*Brave Lantern*) is what is stored and sent, so nobody ever compares yours: it is only shown.
   Every noun appears once, a pair has at most 22 characters, and no word may be rude in any country that speaks your language.
7. A new language? Run `npm run towns` once and commit `apps/mobile/assets/towns.data`: the list of towns has the name of every country in every language.
8. **The places outside of the two packages.** No check finds them when they are forgotten:

   | File | What it says |
   |---|---|
   | `apps/mobile/src/services/grown-up/number-words.ts` | the numbers of the question for grown-ups, in words (a test tells when a language is missing) |
   | `apps/mobile/plugins/texts/<language>.json` | the questions of the phone: camera, steps, place, photos, face |
   | `apps/server/src/services/letters.ts`, `apps/server/src/services/approval-texts.ts`, `apps/server/src/mail/texts.ts` | letters to the family. The letter that asks for the consent repeats `docs/legal`: change both or neither |
   | `apps/server/src/routes/link-texts.ts` | the pages behind the links in those letters |
   | `infra/pages.mjs`, `WORDS` | the frame around the legal pages |
   | `tools/playable/words.json`, `tools/album-page/words.json` | the game and the album as a web page |
   | `docs/store/LISTING_<LANGUAGE>.md`, `docs/store/notes/` | the pages in the stores. They repeat names of globes and festivals |
9. **At the very end** the line in `LANGUAGES` of `packages/i18n/src/locale.ts`: from this moment every phone offers the language, so nothing may be missing any more. The type checker then asks for what belongs to it.

```bash
npm run typecheck -- content i18n && npm test -- --project i18n && npm run content:check -- --language=es
```

Only one part of the content: `--only=<globe or festival>`, or `--only=shared` for items, looks, offers and quests.

Good size for one task: one globe (40 creatures, five short texts each).

## Words that are fixed in Spanish

Neutral Latin American Spanish with "tú", understood on both sides of the ocean. No word that is rude somewhere: the ones that look innocent are on the list
(`rude` in `packages/content/src/words.ts`), and whoever knows another one adds it with a sentence.
Finished things in the simple past, as in Latin America: "Me tropecé", not "He tropezado". "Ustedes", never "vosotros".

| English | Spanish | English | Spanish |
|---|---|---|---|
| Brumigo, Brumigos | Brumigo, Brumigos | lantern | farol (a "linterna" is a flashlight) |
| the Mist, clear the Mist | la Bruma, despejar la Bruma | Keeper | Guardafarol |
| charm, soft spot | encanto, debilidad | Light | Luz |
| ribbon, duet ribbon | lazo, lazo a dúo | buttons, thread | botones, hilo |
| magic globe, wishing well | globo mágico, pozo de los deseos | hearts, treat | corazones, golosina |
| dream seed, dream pot | semilla de sueño, maceta de sueños | Glow-Up | Gran Brillo |
| outing, cloud ride | paseo, viaje en nube | Cheer-Off | Duelo de Ánimos |
| handshake | apretón de manos | stage, festival | etapa, festival |
| wind chime | campanilla | do something together | con alguien que quieres |
| Count Hurry, Rushlings | el Conde Prisas, las Prisitas | Wick, Nana Mira | the same |
| your grown-up, a grown-up | tu adulto, un adulto | album, sticker | álbum, sticker |
| to talk about it | hablar, contarnos (not "conversar") | to stop, to drive | detenerse, manejar |

**Things that every country calls something else.** One word everywhere, so that a child finds the same thing under the same name:

| English | We write | Not |
|---|---|---|
| bucket | balde | cubo, cubeta |
| car, bumper car | auto, carrito chocón | coche, carro |
| zip | cremallera | cierre |
| flip-flop (a sandal is a "sandalia") | chancla | ojota, cholas |
| fridge | refrigerador | nevera, heladera |
| remote control, game controller | control remoto, control | mando |
| jumper | suéter | jersey, chompa |
| battery, in a toy too | batería | pila |
| glasses | lentes | anteojos, gafas |
| computer, phone | computadora, teléfono | ordenador, móvil, celular |
| lift | ascensor | elevador |
| kite | cometa | papalote, barrilete |
| potato | papa | patata |
| ice lolly | helado | paleta, polo |
| for the photo | "queso" | "patata", "whisky". Only the family of Días de Mesa Larga says both, that is its joke |

- "Persona grande" means an elderly person in some countries: say "un adulto" or turn the sentence. "Una persona adulta" sounds like a form: only the legal
  texts say it.
- "Adentro", "afuera" and "allá", not "dentro", "fuera" and "allí", when they stand alone: "aquí adentro", "Ir hasta allá".
- Never a clock time behind "a las": at one o'clock it is "a la una". Turn it: "Próximo deseo: 13:05".
- Never "ahorita" (now, later or never, depending on the country), never "al conducir".
- "Para jugar, nos paramos" is the sentence of the safety concept and of `docs/legal`. In half of America "pararse" is to stand up. Whoever changes it changes it in
  all places at once, together with the version of the legal text.
- Count Hurry says "¡No hay tiempo!" and "Muy eficiente." and always leaves with "¡Me voy, me voy, me fui!". When his Prisitas play, the P falls
  off and only "risitas" are left.
- The reference for the voice is `packages/content/src/es/cozy-hollow.ts`. Read it before you write a line.
