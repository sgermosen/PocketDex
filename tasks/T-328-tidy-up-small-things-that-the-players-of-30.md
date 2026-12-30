---
id: T-328
title: Tidy up small things that the players of 30 December have noticed
phase: 2
tier: sonnet
size: S
area: app
status: open
needs: [T-038]
files: [apps/mobile/src/ui/game/ThumbPad.tsx, apps/mobile/src/ui/game/Speaker.tsx, apps/mobile/src/ui/game/StoryPlayer.tsx, apps/mobile/src/features/garden/PotTray.tsx, apps/mobile/src/features/album/SpeciesScreen.tsx, e2e/support/journey.ts, e2e/support/everybody.ts, e2e/pairing.spec.ts]
verify: npm run check && npm run e2e -- story pairing garden ears
parts: []
---

## Goal
Whoever played, attacked and repaired the screens on 30 December has seen some small things in files of others. None of them stops a family, each one takes a quarter of an hour. They stood only in a conversation until now.

## Steps
Look at each one in the running game first: it may be repaired already.
1. **The soft shadow of a text may be cut on an iPhone:** `ui/game/ThumbPad.tsx:199` (6 points wide) and `features/globe/GlobeScreen.tsx:392` (4 points). T-300 has the cure and the reason. Nobody has seen these two on the real iPhone: `npm run look -- iphone -g "screen-handshake|globe-walk"`
2. **A name is said twice to people who listen:** the round face carries the name as its label and the name stands beside it in letters: `ui/game/StoryPlayer.tsx:182`, `ui/game/Speaker.tsx:106`, the big picture in `features/album/SpeciesScreen.tsx`. T-316 did the same in the rooms of the grown-ups: the picture is silent (`label=""`) where the name stands beside it.
   `e2e/story.spec.ts` finds the faces by that name and needs another way, for example a `testID`
3. **`features/garden/PotTray.tsx:169` may tear a name in two:** two lines, in large letters. Every other place with a name uses the shrinking letters of T-046 (`ui/text/shrink.ts`)
4. **The letters of Wick do not grow on a tablet** (`ui/game/Speaker.tsx`), while the cards around them do
5. **Some screens read the height of the whole window** (`useWindowDimensions`) although a bar of the system or a keyboard takes a part of it: `useFreeWindow()` in `ui/surfaces/free-window.ts` knows what is free. Read the 40 places (`grep -rln useWindowDimensions apps/mobile/src`), change those that ask for the height to lay something out, and leave those that fill the whole screen on purpose
6. **`notesAreGone` is written three times** (`e2e/support/journey.ts:28`, `e2e/support/everybody.ts:381`, `e2e/pairing.spec.ts:105`): once is enough

## Good to know, nothing to do
- A browser test that imports `services/scanner/read-code.ts` makes Playwright find no tests at all, without a word about the reason
- `validateContent` compares all 368 creatures with each other each time (100 ms). The console calls it for every change of a word, and nobody has felt it yet
- A `Toy` knows one press at a time (`games/`): two fingers on two things count as one

## Done when
- [ ] Each step is repaired, or a line here says why it is right as it is
- [ ] A screen reader hears each name once in a story and in the album (`g.heard()`, `e2e/ears.spec.ts`)
- [ ] `npm run check` is green

## Where it stands
Not begun.
