---
id: T-049
title: Build the market stall of Nana Mira
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 01:00
by: 2026-12-30-a
needs: [T-021]
files: [apps/mobile/src/features/shop/index.ts (new), apps/mobile/src/features/shop/ShopScreen.tsx (new), apps/mobile/src/features/shop/Offer.tsx (new), apps/mobile/src/features/shop/shelves.ts (new), apps/mobile/src/features/index.ts, apps/mobile/src/ui/game/CosmeticPicture.tsx (new), apps/mobile/src/ui/icons/cosmetics.ts (new), apps/mobile/src/ui/surfaces/Shelf.tsx (new), apps/mobile/src/ui/surfaces/plate-width.ts (new), apps/mobile/src/ui/index.ts, packages/i18n/src/en/shop.ts, packages/i18n/src/es/shop.ts, apps/mobile/test/features/shop.test.ts (new), e2e/shop.spec.ts (new)]
verify: npx vitest run --project mobile features/shop && npm run e2e -- shop
parts: [screens/shop, texts/shop]
---

## Goal
A stall on a village market, with a grandmother who has time. Children learn here what saving is: buttons come from helping Brumigos, everything has one honest price, and it will all still be there next month. It must feel good to leave without
buying anything.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` section 8; `docs/ENGAGEMENT.md`, all of it: this screen is the one where a charter is broken most easily (E1, E2, E9, E10, and *"Never in the shop"* in its first table)
- `shopBuy` in `packages/core/src/rules/shop.ts`; `packages/content/src/offers.ts`; `OfferDef` in `packages/core/src/content-types.ts`

## What is there already
- `content.offers`: `{ id, section, name, description, icon, price, grants, dailyCap?, lifetimeCap?, eventId?, minLevel? }`. For this screen only `price.currency === 'buttons'`: ten things for daily life (three baskets of treats 60 to 70, five helpers 80 to 120,
  second pot 600 from keeper level 4, third pot 1,500 from level 10) and 24 looks (160 to 520, `id` = `wardrobe-<cosmetic id>`, `icon` = only the drawer)
- `run({ type: 'shop.buy', offer })` refuses, in this order: `notFound`, `parentOnly` (real money), `locked` (`minLevel`), `notReady` (festival is over), `lifetimeCap` (has it already), `dailyCap`, `notEnoughMoney`. It gives everything at once
- **Ask the rules without buying**: `execute(player, { type: 'shop.buy', offer }, { now, tz, content })` from `@game/core` changes nothing and tells the code, also right after midnight. In a component: `useGame.getState().wouldRefuse(command)` → the code or null
- `src/fx/reactions.ts` answers `bought`, `item` and `cosmetic` by itself: sound `reward`, the thing flies to the keeper in the HUD. No confetti, nothing more
- `run({ type: 'wardrobe.equip', slot, id })` puts a look on. `player.wardrobe.owned`, `.equipped`
- Scene `{ kind: 'showcase', subject: { keeper: { avatar, equipped } }, realm }`: another hat arrives without a curtain. Cue `{ cue: 'clip', key: 'keeper', clip: 'happy' }`. `useStageMissing()`: no 3D picture, as in most tests
- `CosmeticPicture { cosmetic, size }` (T-048): without it five hats look the same on the shelf. Is it not there yet: create it as written in step 1 of T-048
- `Speaker { who: 'nana', text }`; `Button price={{ text, icon: 'buttons' }}`; `Tag`; `nav` parameter `shop: { shelf?: 'supplies' | 'seeds' | 'wardrobe' } | undefined`
- The words of the **family store** do not belong into `shop.ts`: it is a screen for grown-ups with a tone of its own (task of the family store). It gets `familyStore.ts`, registered with one import and one name in `en/index.ts` and `es/index.ts`. Correct the first line of
  `en/shop.ts` and `es/shop.ts`: *the market stall of Nana Mira*, nothing else

## Steps
1. `shop: { component: ShopScreen, presentation: 'full', hud: true }`: the jar with the buttons has to be seen. One line in `features/index.ts`. It is opened by the garden, by the jar in the HUD, by the wardrobe.
2. **`shelves.ts`**, pure:
   - `shelfOf(offer, content)`: real money → `null`, never here · section `wardrobe` → `clothes` · section `seeds`, or a pot or a seed inside → `garden` · only things of the kind `treat` → `treats` · else `helpers`
   - `shelves(content, clock)` → the four in the order treats, helpers, garden, clothes, each with its offers **in the order of the content, always the same**; one with `eventId` only while `activeEvents` has it; clothes in groups by drawer. An empty shelf is left out
   - `stateOf(offer, player, content, clock)` from the dry run → `{ is: 'open' } | { is: 'saving', missing } | { is: 'asleep', level } | { is: 'enough' } | { is: 'yours' }`, `missing` = price minus `player.wallet.buttons`
   - `insideOf(offer, content)` → everything in it with name and number, for the card; `shelfFor(params)`: `supplies` → treats, `seeds` → garden, `wardrobe` → clothes
3. **Layout** with `OnStage` (section 8 of the guide): the keeper on its podium in the free middle, with `Speaker who="nana"` in `under`. The paper: four big tabs with picture and word (`treats`, `wind-chime`, `pot`, `outfit`), below them one
   `Shelf` with plates of 88 points (new in the UI kit, described in T-045, step 3; whoever is first builds it). A plate: picture, name in one line, price with the `buttons` icon. `yours`: a tick instead of the price. `asleep`: `sign-lock` and the level. `saving` and `enough` look like all the others: **the price
   is never red and nothing is grey**.
4. **First touch: look.** The plate is `selected`, the lower part shows picture, name, `description`, what is inside, and one line or one button. For clothes the keeper wears it at once (`equipped` of the player plus this one); footprints and glass cannot be seen on the podium: the
   big `CosmeticPicture` of 132 points beside it. Another plate or tab: back to the own clothes. Trying on changes nothing in the state.
5. **Second touch: buy**, on the button only: *"Buy"* with the price. No question in between, the price stands on the button and the first touch was only a look. Afterwards cue `happy`, and the button becomes: clothes → *"Put it on"* (`wardrobe.equip`), pot → *"To the garden"* (`nav.reset('garden')`),
   everything else → one more, if the rules allow it.
6. **Instead of the button** one friendly line: `saving` *"24 more buttons. A walk brings some."*, when more than 200 are missing a `ProgressRibbon` with *"{have} of {need}. Every Brumigo you help brings some."*; `asleep` *"Wakes up when you are keeper level 4"*; `enough` `common.error.dailyCap`; `yours` *"This is yours"*,
   for clothes with *"Put it on"* or a tick when it is worn.
7. **Nana says one line per shelf**, only when the shelf is opened, never about money or hurry: *"Treats! Everybody has a favourite. Do you know whose is the popcorn?"*, *"These help you on a walk."*, *"A pot more is a dream more."*, *"Try it on. Looking costs nothing."*
   When something is `yours` now: *"It suits you."* Not after `saving`.
8. Tests. Unit over the whole content: each offer for buttons stands on exactly one shelf, none with real money on any; order the same on two days; festival offers inside and outside of their dates (build one); `stateOf` for every code and at midnight; every `open` is accepted by `execute`.
   e2e with `at: '2026-05-25T15:00'`: poor (`buttons` 36), rich (`g.give([{ type: 'buttons', amount: 3000 }])`): basket, two jars then *enough*, hat tried on and not bought (the state is unchanged), hat bought and put on, pot asleep and open (`player.level` written into the store), opened with
   `{ shelf: 'wardrobe' }`, offline; `small`, `tablet`, left-handed; two pictures with `stage: true`.

## Easy to get wrong
- **Nowhere a word, a door or a picture of the family store**, also not when something is too expensive. Whoever has too few buttons sees the way outside, never a way to pay. A child does not know that real money exists here
- Not: "new", "sale", "popular", "only today", a dot, a number of what is left, a timer until tomorrow, sorting by price, "you may also like", a sad Nana, a crossed out price, "Are you sure?"
- `hud: true` and a sheet do not go together: the card with the chosen thing is a part of the page
- `dailyCap` of a thing in the bag (`item.dailyCap`) and of an offer (`offer.dailyCap`) are different numbers. Only the dry run is right
- The description of the baskets lists five or six treats; `insideOf` shows them as pictures, because children who cannot read come here to look for *their* treat
- `player.wallet.buttons` changes while the screen is open (a gift arrives): compute the state in every render from `player`

## Done when
- [x] A child who cannot read finds a treat for its friend, tries on three hats and leaves without buying anything
- [x] No look for real money and no price in a currency can be found (`page.getByText(/[€$]|\d[.,]\d\d(?!\d)/)` finds nothing on any shelf)
- [x] Every line of steps 6 and 7 was read aloud in both languages by you: does it sound like a grandmother, not like a shop?
- [ ] Pictures of all states were looked at on `phone`, `small` and `tablet`; `npm run check` is green

## Where it stands
Built, then played by somebody else.

- **Works:** every step. `Shelf` and `Plate` in the UI kit (gallery page `surfaces`, row in the guide), `shelves.ts` with a unit test over the whole content, the screen, both languages, fourteen flows in `e2e/shop.spec.ts`, two of its pictures with the 3D view.
  All pictures on `phone`, `small` and `tablet` were looked at. The jar in the HUD opens the stall.
- **Different from the steps, on purpose** (reasons in the journal, 2026-12-30-a): the shelves are the *footer* of `OnStage`, and the chosen thing with its button lies above them, so nothing moves below the finger. Plates find their width by themselves, with names in up to three
  lines, and without names on low phones (less than 700 points, or large letters). After buying a line stands for 1.8 seconds where the button was. Nana's lines are shorter than here, so that the keeper can be seen on the smallest phone. The Spanish shelf of the treats is called
  *Merienda* (words of the editor): "Golosinas" does not fit into a quarter of 320 points.

**Looked at by 2026-12-30-a:** played as five people, and repaired:
- The jar in the HUD opened the stall a second time when it had been opened at another shelf (`nav/stack.ts`, for every screen)
- A child who drummed for longer than two seconds went on buying baskets. Now the button stays away until the finger rests. Two quick taps on *Buy* also put the hat on, unasked
- On the most common phone exactly three plates ended at the edge of the paper: nobody could see that there are twenty-one more things to wear, and the three baskets could be pushed by six points. The next plate always peeks in now, and the three baskets fit on the smallest phone
- Large letters on the smallest phone pushed the shelf out of the screen, and the face of the keeper lay full size behind the card (`OnStage`, for every screen)
- Screen readers said "Buy, 70": it is "Buy, 70 buttons" now, and what a thing does and why it cannot be had is said when it is touched. Families with *Read aloud* hear it as well
- The same hat lay on the screen four times, and the button showed another one. *"It suits you"* about the glass of a globe became *"Oh, how lovely."* Hats lie on a table in the round picture

**Missing for `done`:** only the whole `npm run check`. All 14 flows of the verify command, its unit tests, all tests of `mobile`, `i18n` and the charter, the types of every package, Biome on the files of this task and `tasks -- check` are green, and all pictures were looked at.
Run it once when the folder is quiet, tick the last box, then `node tools/tasks.mjs done T-049`.

**Cannot be tried here:** real screen readers and the letter size of a real phone (tested by hand-made letters at 1.3 times). *To the garden* appears by itself with the garden screen (T-043), whose test should touch it once.
