---
id: T-045
title: Build the wardrobe, with a mirror for the keeper
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/features/wardrobe/index.ts (new), apps/mobile/src/features/wardrobe/WardrobeScreen.tsx (new), apps/mobile/src/features/wardrobe/drawers.ts (new), apps/mobile/src/features/index.ts, apps/mobile/src/ui/game/LookPicker.tsx (new), apps/mobile/src/ui/game/CosmeticPicture.tsx (new), apps/mobile/src/ui/icons/cosmetics.ts (new), apps/mobile/src/ui/surfaces/Shelf.tsx (new), apps/mobile/src/ui/index.ts, packages/i18n/src/en/wardrobe.ts, packages/i18n/src/es/wardrobe.ts, packages/i18n/src/en/onboarding.ts, packages/i18n/src/es/onboarding.ts, apps/mobile/test/features/wardrobe.test.ts (new), e2e/wardrobe.spec.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile features/wardrobe && npm run e2e -- wardrobe
parts: [screens/wardrobe, texts/wardrobe]
---

## Goal
A child dresses its keeper like a doll: open a drawer, touch a hat, it sits on the head at once. Nothing here is stronger than anything else, and nothing asks to be bought. Whoever got new glasses, a wheelchair or another
haircut in real life finds the same thing here, so the figure can always be the child.

## Read first
- `docs/guides/ADD_A_SCREEN.md`, above all section 8. `docs/UX_BLUEPRINT.md` sections 1, 3 (beat 3, the turntable) and 8. `docs/ENGAGEMENT.md` E9 and E10
- `packages/content/src/cosmetics.ts` and `CosmeticDef` in `packages/core/src/content-types.ts`; `wardrobeEquip` in `packages/core/src/rules/shop.ts`
- `packages/core/src/look.ts`: every part of a figure. `apps/mobile/src/ui/icons/keeper.ts`: `keeperDrawing`

## What is there already
- `player.wardrobe`: `{ owned: CosmeticId[], equipped: { [slot]: id } }`. Everybody owns `lantern-classic`, `ribbon-silver`, `globe-classic`; `equipped` begins empty. `COSMETIC_SLOTS` from `@game/core` = hat, outfit, pack, lantern, ribbon, trail, globe;
  names of the drawers `common.slot.<slot>`, icons `slot-<slot>`
- `run({ type: 'wardrobe.equip', slot, id })`, `id: null` takes it off. `locked` = not owned. `content.cosmetics` `{ id, slot, name, description, rarity, source, unlockLevel?, style }`, 71 of them
- `run({ type: 'profile.update', patch: { avatar } })` with `AvatarLook { body, skin, hair, hairColor, aid, color }`; lists `BODY_SIZES`, `SKIN_TONES`, `HAIR_STYLES`, `HAIR_COLORS`, `AIDS`. An unknown value refuses with `invalid`. `player.profile.avatar`
- Scene `{ kind: 'showcase', subject: { keeper: { avatar, equipped } }, realm: player.realm }`: a finger turns it, new clothes arrive without a curtain. Cue `{ cue: 'clip', key: 'keeper', clip: 'happy' }`. It shows hat, outfit, backpack, lantern, and the ribbon
  as a bow on the lantern. **Footprints and glass cannot be seen there**
- `Drawn { drawing, size }` with `keeperDrawing(avatar)`: the head, also with glasses, hearing aid and wheelchair. `KeeperMedallion`. `useStageMissing()`: no 3D picture here, as in most tests
- `CosmeticPicture { cosmetic, size }`: a picture for everything in the drawers, from T-048. Is it not there yet: create it as written there in step 1, with the icon of the drawer as its drawing. The better pictures arrive by themselves later
- Where a look comes from: `source: 'level'` with `unlockLevel`; `'stage'` = in `rewards` of one of `content.realms[].stages[]`; `'event'` = in `rewards` of one of `content.events[].quests[]`; `'shop'` = `content.offers` with this grant. Seven looks and `lantern-golden`
  exist **only for real money** (`price.currency === 'real'`)

## Steps
1. `wardrobe: { component: WardrobeScreen, presentation: 'full' }`, one line in `features/index.ts`, no HUD. The garden and the stall lead here.
2. **`drawers.ts`**, pure:
   - `originOf(look, content)` → `{ kind: 'stall' } | { kind: 'level', level } | { kind: 'stage', realm, stage } | { kind: 'festival', event } | null`. `null` = only for real money, or unknown
   - `drawerOf(slot, player, content)` → `{ look, state: 'worn' | 'owned' | 'asleep', origin }[]`: owned ones first, both groups in the order of the content. **A look with `originOf` null is left out until it is owned**: no child sees what only a purse can open
   - `wornIn(slot, player)`: `equipped[slot]`, for lantern, ribbon and globe the one that everybody has when nothing is chosen
   - `dressUp(player, content, seed)`: one owned thing or nothing for each of hat, outfit, backpack and lantern
3. **Layout** with `OnStage` (section 8 of the guide): the keeper in the free middle; `panel` = one `Shelf` with eight drawers (round 56, `held` for the open one: *Me* with the head of the keeper, then the seven), one `Shelf` with what is in it (plates of 76 with
   `CosmeticPicture`, the worn one with a tick, sleeping ones pale with a small `sign-lock`), and one line of words; `side` = the dice (`dice`), and `photo` with `nav.has`; `instead` = `KeeperMedallion` 160. On `small` the keeper keeps at least 200 points.
   `Shelf` is new in the UI kit and belongs, with its row in section 9 of the guide, to whoever is first of T-040, T-041, T-045, T-046 and T-049: a horizontal `FlatList` with `getItemLayout`, `gap` 8, plates that reach the edge of the paper, no bar, `scrollToIndex({ index, viewPosition: 0.5, animated: !calm })` when `chosen` changes
   ```tsx
   /** One row of plates that a finger pushes sideways. The chosen one comes to the middle, so nobody has to swipe. */
   export function Shelf<T>(props: {
     items: readonly T[];
     keyOf: (item: T) => string;
     chosen?: string | null;
     /** Width of one plate in points. */
     plate: number;
     draw: (item: T) => React.ReactElement;
     testID?: string;
   }): React.ReactElement;
   ```
4. **Touch a thing**: owned → `wardrobe.equip`, sound `sticker-press`, cue `happy`, the line shows name and `description`. Worn: hat, outfit, backpack and footprints come off (`id: null`), lantern, ribbon and globe stay. Asleep: nothing is put on, the line says where it
   waits: *"At Nana's stall"* with a button when `nav.has('shop')` → `nav.push('shop', { shelf: 'wardrobe' })`; *"From keeper level 6"*; *"Waits at the end of "{stage}" in {globe}"* (`stage.title`, `realm.name`); *"{festival} brings it, every year"*.
5. The order of a drawer is made when it is opened and stays until another one is opened: nothing jumps away under the finger.
6. **Footprints and globe** in their drawers: a round card beside the keeper with `CosmeticPicture size={132}`, *"You see it on your next walk"*. Without the 3D view (`useStageMissing()`) this card is there in every drawer, with what is worn or was touched last: otherwise nobody would see the hat.
7. **Me** is `LookPicker({ look, onChange })` in the UI kit, without any store: the welcome needs the same one (T-030, step 5). Is `apps/mobile/src/ui/game/LookPicker.tsx` there: use it as it is. Otherwise build it, export it and tell T-030 in its
   *Where it stands*: six small tabs (body, skin, hair, hair colour, helpers, favourite colour), one open at a time, its choices as a row of 56 points that scrolls sideways, their names for the ear in `onboarding.look.<part>.<id>`
   - each choice is the own head with only this one thing changed (`keeperDrawing({ ...look, hair })`), body = the icon `keeper` in three sizes, favourite colour = twelve round buttons with the `base` of `T` in `ui/icons/draw.ts` (red, orange, honey, lime, leaf, teal, sky, blue, violet, pink, cocoa, slate); a colour that is not among them (`DEFAULT_AVATAR`) comes first
   - *"Braids"*, *"Skin, third of eight"*, *"Wheelchair"*: no word judges ("normal", "problem", "despite")
   - `surprise(look, seed)`, pure, in `drawers.ts`: other hair, hair colour and favourite colour. **Never `aid`, `skin` or `body`**: that is the person, not a costume
8. **Dice**: in *Me* `surprise`, otherwise `dressUp`. The seed comes from `services.clock.now()`. Afterwards one round button `sign-back` brings back what was before, as long as the screen is open.
9. Every touch is saved at once by its command; there is no *Save*. Two commands within 150 ms (a child drums on the plates): send only the last one.
10. Tests. Unit over the whole content: every look has an origin except the three of the beginning and the eight paid ones; the eight are hidden and appear when they are owned; a content that lacks an owned id; `dressUp` never gives something that is not owned; `surprise` keeps `aid`, `skin`
    and `body` for 200 seeds. e2e: everything new (three things only); `g.give([{ type: 'cosmetic', id }])` for one per drawer; hat on and off; lantern cannot come off; sleeping ones of all four kinds; *Me* with every tab; dice and back; `small`, `tablet`, left-handed; two pictures with
    `stage: true`.
11. Guide (`docs/guides/ADD_A_SCREEN.md`), section 9: one row each for `Shelf` and `LookPicker`, if nobody has written them yet.

## Easy to get wrong
- Never "missing", "0 of 16", "complete your set". A drawer with one thing is a drawer with one thing. No marks for new things, no dot
- Outfits and hats of a wheelchair user are the same ones: look at `aid: 'wheelchair'` with an outfit in one picture
- The scene gets a new `equipped` object only when something has changed (`useMemo`), otherwise the figure is built again in every render
- `equipped` can hold an id that this content does not know (an old version of the app): show the drawer without a tick, touch nothing by yourself
- The `profile.update` of a child is allowed, no grown-up is asked: a figure is not a name. The nickname is not changed here (that is `settings`)

## Done when
- [x] A child who cannot read finds the drawer, puts on a hat, takes it off and gives the keeper its own glasses
- [x] No look for real money, no price and no hint at the family store is on this screen (unit test and pictures)
- [x] Pictures in both languages were looked at on `phone`, `small` and `tablet`; the look-over has no complaints; `npm run check` is green

## Where it stands
**From the lead, 06:20 UTC**, run 52688011950 on slow machines (code of 05:36): `wardrobe.spec.ts:193` (*whoever taps everything twice*) was red at `drawer-hat`, and you have repaired that at 05:41 already. `wardrobe.spec.ts:161` (*a small finger that drums*) was red after 1.3 seconds: `document.querySelector('[data-testid="thing-hat-frog"]')` was
null at line 177, because the shelf was not there yet when the finger came. `wardrobe(game)` has to wait for the first plate (`await expect(at(game, 'thing-hat-frog')).toBeVisible()`).

**Found by `everybody` (T-104, 30 December):** `wardrobe`: the small tabs *Size, Skin, Hair, Hair colour, Helpers, Favourite colour* are 44 x 49 points on 320, 48 x 53 on 400 x 640 and 53 x 58 with big buttons, and the drawers 52 x 57 on the open phone (840 wide, `TOUCH - 4` in `WardrobeScreen.tsx:221`): children need 56. And that second row of tabs has no name of its own for a screen reader.

Finished, and played by a second pair of eyes.

- **Works:** every step. `features/wardrobe/`: `drawers.ts` (pure: what lies where, where it waits, both dice), `use-dressing.ts` (what is worn, a breath ahead of the store; sends 150 ms after the last touch and when the screen goes), `Things.tsx` (drawers, plates, the line of words),
  `WardrobeScreen.tsx`. Words in both languages. Unit tests over the whole content in `apps/mobile/test/features/wardrobe.test.ts`, fifteen flows in `e2e/wardrobe.spec.ts`, two of them with the 3D picture.
- **Shared parts:** `CosmeticMedallion` came out of the stall into the UI kit (`CosmeticPicture.tsx`, both screens use it, row in the guide), and there is a new sign `sign-undo`.
- **Different from the steps, on purpose** (reasons in the journal, 2026-12-30-a): the paper is the *footer* of `OnStage` and the words stand above the drawers, so nothing moves below the finger. It opens at the first drawer in which something can be done, for a new keeper *Me*. No dice while they could do
  nothing. The way back from the dice has a bent arrow, because `sign-back` is already the way out. A sleeping thing lies in the round card beside the keeper as well. In *Me* the favourite colours are those of `LookPicker`.
- **Looked at by 2026-12-30-a:** played as a child of four, a child in a hurry, a grandmother with large letters on 320 x 568, by ear, with the left hand, and as a Spanish family without network that owns everything. Changed:
  - A double tap put a hat on and off again, or hit the neighbour because the shelf had moved: `Shelf` is deaf while it moves (every screen with a shelf), and a fresh hat stays on
  - *Like before* took back both dice at once, so a haircut could cost the clothes: each has its own way back now
  - In *Me* hat and outfit hang beside the keeper, otherwise nobody sees new hair or the colour of the coat
  - By ear: taking off, both dice, *Like before* and every choice in *Me* were silent. A screen reader began at the hat instead of the title. In a browser no round tab said that it was open (`Toy`)
  - The dice leave a thing alone that this version does not know: *Like before* could only have refused it
  - The words of a stage fit into two lines, all eight drawers lie side by side on a tablet, tabs and plates of `LookPicker` have air between them
- **Checked:** the whole check on GitHub of 30 December, 06:26 UTC (commit `152eb1b`), has all code of this task in it. Two of its 5,784 tests were red, both of others: `console/attacks.test.ts` (T-084) and the demo family (T-082). All fifteen flows of `e2e/wardrobe.spec.ts`
  were green on a machine of GitHub at 05:51 UTC; the four that touch the one line changed after that (`services.clock` instead of `Date.now`) again at 07:08. All of `shop` and `photo` too, because of `Shelf`. The door from the garden is in `e2e/garden.spec.ts`.
- **Not tried:** a real phone with its largest letters (only by hand-made letters at 1.3 times: with the longest sentence the keeper has about 100 points there), a real screen reader.
