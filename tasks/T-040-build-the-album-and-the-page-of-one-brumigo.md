---
id: T-040
title: Build the album and the page of one Brumigo
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-047]
files: [apps/mobile/src/features/album/index.ts (new), apps/mobile/src/features/album/AlbumScreen.tsx (new), apps/mobile/src/features/album/Leaf.tsx (new), apps/mobile/src/features/album/Asleep.tsx (new), apps/mobile/src/features/album/SpeciesScreen.tsx (new), apps/mobile/src/features/album/book.ts (new), apps/mobile/src/features/album/clues.ts (new), apps/mobile/src/features/album/StickerPlace.tsx (new), apps/mobile/src/features/album/TurningLeaf.tsx (new), apps/mobile/src/features/album/use-turning.ts (new), apps/mobile/src/features/album/little-globe.ts (new), apps/mobile/src/features/album/Family.tsx (new), apps/mobile/src/features/album/Living.tsx (new), apps/mobile/src/features/album/ReadAloud.tsx (new), apps/mobile/src/services/use-pack.ts (new), apps/mobile/src/ui/surfaces/Shelf.tsx (new), apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/index.ts, apps/mobile/src/features/index.ts, packages/i18n/src/en/album.ts, packages/i18n/src/es/album.ts, apps/mobile/test/features/album.test.ts (new), e2e/album.spec.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile features/album && npm run e2e -- album
parts: [screens/album, screens/species, texts/album]
---

## Goal
The album is a real book of round stickers. Empty places make curious and never feel like a debt. The page of one Brumigo tells the little family moment it was born from and gives a child and a grown-up
something to talk about: it is the only place where the texts of all 368 are read.

## Read first
- `docs/guides/ADD_A_SCREEN.md` (all of it, it is not repeated here); `docs/UX_BLUEPRINT.md` sections 1, 7 and 12; `docs/STORY_BIBLE.md` section 3 (words)
- `packages/core/src/content-types.ts`: `Species`, `EventDef`, `GameContent`. `packages/core/src/spawn.ts`: `legendOf`
- `apps/mobile/src/ui/game/Portrait.tsx`, and the gallery (`nav.push('gallery', { page: 'pieces' })`), which shows every piece named below

## What is there already
- `useGame((g) => g.player)`: `album[speciesId]?: { seen, purified, prismatic, firstAt?, talked? }`, `realms[id]?.unlocked` and `.cleared`, `realm` (the active globe), `creatures`, `flags`.
  `useGame((g) => g.content)`: `species` (368, `no` without gaps), `realms` in order (`unlockAfter` = the globe before), `speciesById`, `itemById`, `realmById`, `eventById`, `lines.get(species.line)` =
  Glow-Up family by stage. Names and sentences are already in the language of the player
- 40 species per globe: numbers 1-40 belong to the first globe and so on. 321-368 are the festivals: `realm === FESTIVAL_REALM`, four per `eventId`, in the order of the calendar
- `Portrait { species, size, look: 'friend' | 'misted' | 'shape', prismatic, element, rarity, named }` draws a stand-in until the pack is on the phone. Its label is only "?" for everybody who is no friend
- `services.assets`: `pack(id)` → `{ state: 'missing' | 'loading' | 'ready', progress }` (a new object every time), `ensure(id)` (a promise that rejects without network), `onChange(listener)` → stop. The pack of
  a species is `species.eventId ?? species.realm`. The first globe is always `ready`
- `t('common.because.<element>.first')` and `.second` (T-047) in the order of `SOFT_SPOTS[element]` from `@game/core`; `common.element | mood | ribbon | rarity | ring | daypart`; `common.count.brumigos`, `common.progress`
- Command `talk { speciesId }`: refuses `notFound` (no friend yet) and `alreadyClaimed`. Buttons and hearts come and fly by themselves. Command `flag { key, value }` with keys that begin with `ui:`
- `say({ text, language, onDone })` and `hush()` read aloud, `useTheme().readAloud` = the family wants it. `PageShine { run }` in `src/fx`. Sounds `page-turn` (`feel.page()`), `sticker-press`. `hasPass(player, now)`
- `npm run album` builds something else: a web page for people who write creatures. Take nothing from it

## Steps
1. `index.ts`: `album: { component: AlbumScreen, presentation: 'full', tab: 'album' }`, `species: { component: SpeciesScreen, presentation: 'sheet' }`, each on one line, and one line in `features/index.ts`.
2. **`services/use-pack.ts`**: `usePack(id): number` with `useSyncExternalStore(services.assets.onChange, …)`. The snapshot is a number, never the object: 1 = there, 0 to 0.99 = loading, -1 = missing.
3. **`book.ts`**, pure: `bookOf(player, content, since)` → nine chapters `{ id, name, awake, readable, waitsFor?, have, all, leaves }`. A leaf has eight stickers in the order of `no`: five leaves per globe, six for
   the festivals (two festivals per leaf, each with name and yearly dates). Sticker = `{ species, look, fresh }`: `friend` when `purified > 0`, `misted` when `seen > 0`, else `shape`; `fresh` when `firstAt > since`.
   `awake` = `realms[id]?.unlocked`, festivals always. `readable` = awake, or something of it was met already (dream seeds and trades bring friends from any globe). Group festival friends by `eventId` and
   do not ask `eventById` whether they may be shown: a festival can be switched off by the server, its friends stay in the book for ever (then without dates).
4. `gridFor(width, height)` → `{ columns: 2 | 4, sticker }`: takes the arrangement with the bigger sticker, 2 x 4 or 4 x 2, at least 56, at most 132 points, name below it. A leaf never scrolls, not on 320 x 568.
5. **AlbumScreen**: `<Page ground="paper" scroll={false}>`, `useMusic('album')`. From top to bottom: the number of friends in one friendly line (`common.count.brumigos`, never a percentage and never what is missing);
   nine bookmarks in a `Shelf` (new in the UI kit, described in T-045, step 3; whoever is first builds it; accent of the globe from `realmColours(realm.theme)`, icon `globe`, festivals `star`, sleeping ones `sign-lock`); the leaf with the name of the globe and `have` of `all`; below it
   two arrows of 56 points around "page 2 of 5". First leaf: `params?.realm`, else the active globe, there the first leaf with something fresh, else the first.
6. **`Leaf.tsx`**: a page of felt and paper with a seam. Both lower corners are folded a little and can be dragged: the page turns around its other edge (`rotateY` with perspective, a soft shadow; `usePanGesture` as in
   `src/ui/surfaces/Sheet.tsx`), from 35 % or with a flick it goes over, otherwise it falls back. Arrows do the same. Calm mode: 160 ms cross-fade. Only the leaf and its neighbour are mounted. At the end of a chapter the next one follows.
7. Every sticker is one button of at least 56 points and opens `species`. Its label: the name; "Somebody in the Mist. …clue"; "Nobody here yet. …clue". A misted sticker gets a small `MoodFace` in the corner, because
   its picture looks like the one of an unknown Brumigo as soon as the pack is there. With `hasPass` the leaf has a golden seam. Say nothing about it to anybody else.
8. **Fresh stickers** press themselves in when their leaf is seen: from 1.25 to 1, `sticker-press`, 90 ms apart, `PageShine` once; more than eight at once: only eight. Then one `flag { key: 'ui:album', value: now }`,
   and only when there was something fresh. `since` = that flag as it was when the screen opened.
9. **Packs**: when a readable chapter is opened, `ensure` its pack once; for festivals only the packs of those that were met or are on right now (`activeEvents`). While it loads a small `ProgressRibbon` lies under
   the leaf. A rejected promise shows one quiet line (*"The postman is asleep. The colours come later."*); the book stays usable with its drawn stand-ins, and the next visit tries again.
10. A sleeping chapter that is not readable is one closed leaf: the globe under a cloth and *"Backyard Wilds wakes up when Cozy Hollow shines again."* No load, no stickers, no lock sound.
11. **`clues.ts`**, pure: `clueOf(species, player, content)` → `{ key, params }`, the first that fits: guardian *"Guards {globe}. The journey leads to it."* → legend (`legendOf`) before and after `realms[id].cleared`
    → last of a festival (rarity legendary) *"Waits at the end of the path of {festival}"* → festival *"{festival}, from {from} to {to}. It comes back every year."* → stage 2 or 3 whose form before is a friend *"{name}
    can grow into this one"* → place (`ring`) and, when it has one, time of day, as two short sentences → without anything: *"A present of the journey."*
12. **SpeciesScreen** is a sheet; stacked on a phone, side by side from 520 points of width. For a **friend**: big sticker (170), name, `No. 12`, `ElementBadge`, `RarityButton`, `RibbonShape`, `MoodFace`, each with its word;
    **moment** as the first text, with a read-aloud button (`sign-read-aloud`; starts by itself only with `readAloud`; `hush()` when the sheet goes); mischief ("Before") and gift ("Today"); the two soft spots as
    element picture plus sentence; favourite treat with picture; where and when; the family as stickers in a row with small arrows (touch shows that one **in the same sheet**, no second sheet); a switch for the
    shimmering colours when `prismatic > 0`; its own friends of this species → `nav.push('creature', { uid })`.
13. At the end `GrownUpLine` (the quiet line with the teacup) with `askTogether` and the button *"We talked about it"* → `talk`. Afterwards, and when `talked`, a small heart instead of the button. Never promise a reward.
14. **Misted**: sticker with its feeling, mischief, clue; the name stays "?". **Unknown**: shape, clue, element picture, the family without names. Neither shows moment, gift, stats or a number of what is missing.
15. Tests. `album.test.ts`: `bookOf` for a new player, a full album, a friend of a sleeping globe, a switched-off festival (content without its `EventDef`); `gridFor` for the four sizes of `e2e/support/game.ts`;
    `clueOf` for one species of each kind, and that all 368 have a clue. `album.spec.ts`: empty book, one fresh friend (press, then gone on
    the second visit), misted entry, chapter 2 asleep, festivals, arrows and bookmarks, page of a friend, of a misted one, of an unknown one, talk; `offline(true)` with a friend of `backyard-wilds`; small and tablet.
16. Guide (`docs/guides/ADD_A_SCREEN.md`): the row `usePack(id)` leaves section 17 and becomes one sentence in section 8, at the line about models that are not on the phone yet.

## Easy to get wrong
- **Never send a child out at night.** `daypart: 'night'` means "more often then", not "only then": *"It loves the dark. Sometimes it is up by day, too."* No "go", no "come back at eight"
- No countdown, no "only until", no "still 32 to find", no red. A festival has dates and comes back every year. The guardian and the legend are no disappointment: they have a clue like everybody
- In a test: a friend = `g.give([{ type: 'creature', speciesId }])`. A misted entry = `g.run({ type: 'outing.start', together: false })`, `const id = g.call(speciesId)`, `g.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' })`,
  `g.run({ type: 'purify.leave' })`
- 368 portraits at once make old phones stop: mount two leaves, not nine chapters, and compute the book once with `useMemo` over `player.album`, `player.realms` and `content`
- `firstAt` can be missing (very old entries): then it is not fresh. The same species can be a friend several times: the album counts species, `purified > 0`, never `purified`
- Screen readers read a leaf as a list of eight buttons; turning pages works with the two arrows alone. Large letters: names shrink to one line (`Portrait named`), the texts of a species scroll
- The Glow-Up family of an unknown species shows shapes, no names: the surprise belongs to the child
- `params.id` that this version does not know (a trade from a newer app): `EmptyState` with own words, *"This page is not in our album yet"*, and the way back. `common.error.notFound` speaks of somebody who walked away and does not fit

## Done when
- [x] A new player opens an empty book and sees eight shapes with a clue each; nothing else is asked
- [x] A new friend presses itself in once, on the right leaf, and not again after `reopen()`
- [x] All 368 species can be opened in all three looks without an empty line (unit test over the content in English and Spanish)
- [x] Pictures in both languages, small phone and tablet included, were looked at; the look-over has no complaints; `npm run check` is green

## Where it stands
Everything in *Build it* is there and works: the book with its nine bookmarks, pages that turn with a finger or an arrow, new friends that press themselves in once, closed leaves, festivals, packs with ribbon and postman, and the page of a friend, of
somebody in the Mist and of nobody yet. `npx vitest run --project mobile features/album` is green, `npm run e2e -- album` makes a picture of every state in both languages, on a small phone and on a tablet.

Where to look: `book.ts` and `clues.ts` decide (pure, with unit tests), `use-turning.ts` turns the pages, `Leaf` and `StickerPlace` draw them, `AlbumScreen` puts it together. The reasons stand in the journal, page 2026-12-30 a.

Looked at by 2026-12-30-a: played as a child who drums on everything, one in a hurry, a grandmother with large letters, somebody with a screen reader and a Spanish family without network. Repaired, each with a test in `album.spec.ts` or `album.test.ts`
unless it says something else:
- Pulling a page **forwards** never worked, only backwards: the direction was read before the finger had one. Quick fingers can now pull the next page while the last one is still falling.
- An arrow that was touched while a page fell back was lost. It takes the page over now.
- The second of two quick touches on a sticker closed the page of the Brumigo again. Repaired in `Sheet`, so for all sheets.
- When a globe woke up on another phone of the family, the open book jumped to another page (`placeIn`).
- Whoever cannot see the page hears after turning which one it is (`announceForAccessibility`; no test, a browser has no such voice).
- With large letters the name and the dates of a festival ran into each other, and four words did not fit beside each other on the page of a friend (no test: a browser does not know the letter size of a phone; look at it on a real one).
- New stickers that somebody sees on a second page are written down as well.
Made nicer: the closed page is an evening that can be touched (`Asleep.tsx`), nine bookmarks lie beside each other on a tablet, the switch of the shimmering colours beside the story, and there is a picture of the ribbon while a pack is on its way.

**The whole check** was run in its parts at 03:37 UTC on 30 December: types, style, 2,034 tests of the app and its words, 449 of the rules, 143 of the content, 337 of the tools, globe, server and console. Red was only what others have in their hands in this moment: two recipes of T-165, `team.test.ts` of T-084 and the format of four files of T-043 and T-062.

Nobody has seen the album on a real phone yet (T-005): look there first at the page while it is being pulled (perspective, and whether the finger ever meets the edge gesture of the system), at large letters, and at the sound of eight new friends in a row. The doors to the own friends of a
kind on the page of a friend appear as soon as the screen `creature` (T-041) is there; T-041 has to make a picture of them.
