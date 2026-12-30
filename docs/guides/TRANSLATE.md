# Translate

English is the source. Every language is a set of files with the same keys in `packages/i18n/src/<language>/`. The type checker finds missing keys.

Texts live in two places: the interface in `packages/i18n/src/<language>/`, and creatures, stories, items and festivals in
`packages/content/src/<language>/` (one file per globe, same ids as the English data; `npm run content:check -- --language=es` finds what is missing).

1. Copy `en/` to your language code, or open the existing one.
2. Translate meaning and joke, not words. A Brumigo's *name* may be adapted when the pun is lost, but keep it short and easy to say.
3. Keep the placeholders (`{name}`, `{count}`) and the length: buttons at most 18 characters, bubbles at most 140.
4. Use the word list in [STORY_BIBLE section 3](../STORY_BIBLE.md#3-words-we-use). The forbidden words are forbidden in every language: nobody is caught, hurt or trained.
   A new language brings its own list in `packages/content/src/words.ts`, with a bad and a good sentence for every entry in `packages/content/test/support/sentences.ts`.
5. Speak to a child informally, to a grown-up politely.
6. Give every player a name in your language: `packages/i18n/src/nicknames.ts`. The English pair (*Brave Lantern*) is what is stored and sent, so nobody ever compares yours: it is only shown.
   Every noun appears once, a pair has at most 22 characters, and no word may be rude in any country that speaks your language.
7. A new language? Run `npm run towns` once and commit `apps/mobile/assets/towns.data`: the list of towns has the name of every country in every language.

```bash
npm run typecheck && npm test -- --project i18n && npm run content:check -- --language=es
```

Good size for one task: one globe (40 creatures, five short texts each).

## Words that are fixed in Spanish

Neutral Latin American Spanish with "tú", understood on both sides of the ocean. No word that is rude somewhere.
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
| Count Hurry, Rushlings | el Conde Prisas, las Prisitas | Wick, Nana Mira, Tock | the same |
| your grown-up | tu adulto | album | álbum |

- "Persona grande" means an elderly person in some countries: say "un adulto", "una persona adulta" or turn the sentence.
- Count Hurry says "¡No hay tiempo!" and "Muy eficiente." and always leaves with "¡Me voy, me voy, me fui!". When his Prisitas play, the P falls
  off and only "risitas" are left.
- The reference for the voice is `packages/content/src/es/cozy-hollow.ts`. Read it before you write a line.
