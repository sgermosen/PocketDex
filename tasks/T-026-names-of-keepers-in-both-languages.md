---
id: T-026
title: Say the names of the keepers, and the pretend shop, in the language of the reader
phase: 1
tier: sonnet
size: S
area: translation
status: done
needs: []
files: [packages/core/src/nicknames.ts, packages/i18n/src/nicknames.ts (new), packages/i18n/src/translator.ts, packages/i18n/src/en/harness.ts, packages/i18n/src/es/harness.ts, packages/i18n/test/nicknames.test.ts (new), apps/mobile/src/nav/ShellBars.tsx, apps/mobile/src/debug/SandboxSheet.tsx, apps/server/src/mail/templates.ts, apps/server/test/adapters/mail.test.ts, apps/server/package.json, package-lock.json, docs/guides/TRANSLATE.md, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project i18n && npx vitest run --project server adapters/mail && npm run typecheck
parts: [texts/harness]
---

## Goal
Every player has a name out of two word lists, for example *Brave Lantern*. The lists are English, so a grandmother in Oaxaca is called *Brave Lantern* on her own phone, in the HUD, at the kitchen table, in the letters to the parents
and in the voice that reads aloud. About twelve screens will show these names: the way to say them has to be there before they are built. The pretend payment sheet of the preview builds, which our test families see, is English only too.

## Read first
- `packages/core/src/nicknames.ts` (all of it): two lists of 40 words, `nickname(seed)`, `isNickname(text)`
- `packages/i18n/src/translator.ts` (`Translator`, `createTranslator`), `packages/i18n/src/vocabulary.ts` (a word for every id, or it does not compile)
- `docs/guides/TRANSLATE.md`, "Words that are fixed in Spanish"
- `HudBar` in `apps/mobile/src/nav/ShellBars.tsx`; `approvalMail` in `apps/server/src/mail/templates.ts`; `apps/mobile/src/debug/SandboxSheet.tsx`

## What is there already
- The English pair is stored in the save, sent to the server and checked there with `isNickname`. A family is called like the second word of its first grown-up (*Otter*), and grown-ups may type another name for it (`PATCH /v1/family`)
- Names that a player gives to a Brumigo are typed by hand (`creature.nickname`). They are never translated
- `common.button.cancel` exists. The sheet of the sandbox stands inside `ThemeProvider`, so `useText()` works there

## Decision
**The English pair stays what is stored and sent; it is translated where it is shown.** A family can use two languages on two phones, nothing in the database has to change, and `isNickname` stays the only check. So nobody ever compares or
sends the translated name.

## Steps
1. **core:** export both lists as `NICKNAME_FIRST` and `NICKNAME_SECOND` with their types `NicknameFirst` and `NicknameSecond`. Not one word changes: names in saves must stay valid.
2. **`packages/i18n/src/nicknames.ts`**: a complete `Record<NicknameSecond, readonly [word: string, gender: 'm' | 'f']>` and a complete `Record<NicknameFirst, string | readonly [m: string, f: string]>` for Spanish, and
   `nicknameIn(language: Locale, name: string): string`. Spanish puts the noun first: *Farol Valiente*, *Nutria Dorada*, *Erizo de Miel*. One word alone (a family) becomes the noun alone. Every word that is not in the lists comes
   back as it is, so a typed name of a family stays untouched.
3. **`Translator.nickname(name: string): string`**: "The name of a player or a family. Never for the name of a Brumigo."
4. **The words.** Each Spanish noun only once, at most 22 characters together, no word that is rude somewhere. "de Menta", "de Musgo", "del Viento" are fine where there is no good adjective. Traps, already decided:

   | English | Spanish | Why |
   |---|---|---|
   | Lantern | Farol | "linterna" is a flashlight |
   | Kite, Comet | Cometa (f), Lucero (m) | both would be "cometa" |
   | Ladybird | Luciérnaga | "mariquita" insults people in some countries, "catarina" is unknown in Spain |
   | Turnip, Moth | Zanahoria, Libélula | the literal words are rude in Spain and in Peru |
   | Muffin, Mushroom | Pastelito, Champiñón | understood everywhere |
   | Whistle, Mitten | Silbato, Guante | "pito" is slang; the bag already says "Guante solitario" |
   | Starry, Twinkly, Peachy | Estelar, Brillante, Dulce | "estrellado" is also "crashed"; the fruit has another name in every country |
   | Toasty, Pepper, Velvet | Tostado, de Canela, de Seda | "calentito" and "picante" have a second meaning; "de Terciopelo" is too long |
5. **Show it:** `HudBar` gives `t.nickname(nickname)`. Then `grep -rn "nickname" apps/mobile/src/features`: every name of a person or a family that a screen shows goes through `t.nickname`, also inside sentences and labels.
6. **The letter to the parents:** `approvalMail` uses `createTranslator(mailLanguage(who.locale)).nickname(d.nickname)`. For that the server gets `"@game/i18n": "0.1.0"` in its `dependencies`; `npm install --package-lock-only --ignore-scripts` keeps
   the lock file right. It is a package of this repository, the bundle takes it in by itself.
7. **The pretend shop:** `harness.shop`: `note` (*"Pretend shop. No money moves."*, *"Tienda de mentira. Aquí no se mueve dinero."*), `pay`, `refused`, `later`; the fourth button is `common.button.cancel`. `SandboxSheet` uses them. The comment
   "never reach players" on top of both files is wrong: preview builds are made with `EXPO_PUBLIC_STORE=sandbox`. `HarnessPanel.tsx` stays as it is: only developers ever see it.
8. `TRANSLATE.md`: a new language also needs `nicknames.ts`, with two sentences on how. `ADD_A_SCREEN.md`: `t.nickname` moves from the list of helpers with their own task to the section about words.
9. Tests: all 1,600 pairs in Spanish are different, at most 22 characters long and contain no English word of the lists; masculine and feminine; *Otter* → *Nutria*; *Los Rayos de Sol* stays; English stays the same; an old save with an unknown
   word stays. The mail in Spanish says *Farol Valiente* and not *Brave Lantern*.

## Easy to get wrong
- `PUT` and `POST` calls and `profile.update` always carry the English pair, or the server answers `invalid`
- When somebody chooses a name, the choices are made with `nickname(seed)` and shown with `t.nickname`: the state of the screen keeps the English one
- Do not translate `Fighter.name` or anything else that comes from `content`: it is already in the language of the player
- Sorting a list of people: by the shown name, not by the stored one
- "Coral" and "Robin" are words of the lists as well: test against whole words

## Done when
- [x] With Spanish set, the HUD, its label for the screen reader and the letter to the parents say the Spanish name; the stored profile is still the English pair
- [x] The test over all pairs is green, and leaving out one word does not compile
- [x] `texts/harness` is no longer in `npm run status -- --details`, and the payment sheet was looked at in both languages. It opens in the console of `npm run dev` with
      `void __game.services.store.buy({ orderId: 'x', productId: 'family_outfit_dragon', provider: 'sandbox' })`
- [x] `npm run check` is green (on GitHub, commit `d0b84dd`: types, privacy and 3,858 of 3,863 tests; the red ones were of T-046, of T-109 and of three tests that are repaired now)

## Where it stands
**Everything of the steps is built and was seen**: HUD label (*"Erizo Dorado, nivel de Guardafarol 1"*), the letter (unit test), the pretend shop in both languages on small, phone and tablet. The `verify` command is green.

**Missing:** nothing.

**Decisions**
- *Teapot* is **Tacita**, not "tetera": that word has second meanings in several countries, as a name for a person it is a risk. *Pebble* is **Piedrita**, the word the game already uses for the element
- *Coral* is **Coralino, Coralina**: "de Coral" would contain an English word of the lists, which the test forbids
- *Hopping* is **a Saltitos**: "brincón" and "saltador" are taken or have a second meaning
- Only a complete pair or one noun alone is translated. *Golden Retrievers* or *Brave Doorbell* come back as they are, so a typed family name is never half translated
- The sheet of the sandbox stands **outside** of `App` in `Root.tsx`, so `useText()` alone would always speak English there. It takes the language from `useDevice`, like the question for grown-ups. The name of the thing comes from
  the content of the player, because `sandbox-store.ts` only knows the English one
