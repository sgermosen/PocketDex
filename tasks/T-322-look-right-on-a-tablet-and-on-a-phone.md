---
id: T-322
title: Look right on a tablet and on a phone that folds, also in the middle of something
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 15:19
by: 2026-12-30-a
needs: []
files: [e2e/fold.spec.ts (new), e2e/support/friendly.ts, tools/parade.mjs, tools/test/parade.test.ts, apps/mobile/plugins/family-game.ts, apps/mobile/test/plugins/family-game.test.ts (new), apps/mobile/src/ui/surfaces/Row.tsx, apps/mobile/src/ui/surfaces/Leaf.tsx (new), apps/mobile/src/features/account/parts.tsx, apps/mobile/src/features/pairing/parts.tsx, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile test/plugins ui && npx vitest run --project tools parade && npm run e2e -- fold
parts: []
---

## Goal
Many children play on the old tablet of the family, and more and more phones fold. Every screen has been drawn for 390 points of width and looked at once or twice on a tablet. Nobody has looked at all of them there with one pair of eyes, and nobody has ever unfolded a phone in the middle of something: a half-drawn ribbon, a Cheer-Off, a form
that is half filled in. Two families must feel at home there as well: the grandmother with a tablet on her knees, and the father who unfolds his phone so that two can look at it.

## Read first
- `SIZES` in `e2e/support/game.ts` (closed, book, square, tablet); `e2e/everybody.spec.ts` and `e2e/support/friendly.ts`, which visit every screen; `e2e/support/phone-layout/`
- `READING_WIDTH` in `apps/mobile/src/ui/`, `Page.tsx`, `Sheet.tsx`, `free-window.ts`, `use-size.ts` (T-274: some phones lose the report of a size), `docs/guides/ADD_A_SCREEN.md`
- `apps/mobile/plugins/family-game.ts`: where the finished manifest of Android is written. [T-170](T-170-run-properly-on-folding-phones.md) has what Google wants from August 2027 on; it stays there

## Steps
1. **Look at everything.** Every screen of the list in `nav/` on `tablet`, `book`, `square` and `closed`, in English, with somebody who has something of everything; the largest letters on `closed`. Put them side by side and judge like the art director: a line of text of more than about 75 letters, a button as wide as the tablet, a desert with one small thing in it,
   a toy that is as small as on a phone, something that a child's thumb cannot reach. Then the places with a 3D picture: is the creature large enough, is nothing cut?
2. **Repair at the root**, in the kit and not on each screen: `Row.tsx` looks the same on a tablet as on a phone, only wider, and three pages draw the same sheet of paper themselves, each with an own `Leaf` (account, pairing, place of the globe). One piece of the kit gives them their width.
3. **Unfold it in the middle of something**, with a real change of the size of the window (`page.setViewportSize`) while: a finger draws the ribbon; a Cheer-Off asks for the ring; a little game runs; the globe walks and a creature waits; a story talks; a sheet is half pulled down; the album is between two pages; a form is half filled in; a question for grown-ups is open;
   the camera looks for a photo; the handshake waits for two thumbs. And back again. Nothing begins anew, nothing typed is lost, nothing stands outside of the window, no finger is forgotten, and the picture finds its new frame without a jump that hurts calm eyes.
4. **On the real Android app.** The finished manifest says `configChanges="keyboard|keyboardHidden|orientation|screenSize|screenLayout|uiMode|smallestScreenSize|assetsPaths|locale|layoutDirection"`: `density` and `fontScale` are missing. So Android throws the window away and makes a new one when a phone unfolds to a screen with another density, and when a grown-up
   makes the letters larger in the settings of the phone while the game waits behind them. Nobody has seen what our 3D picture does then. Prove it first, with the app as it is: at the end of the parade (`tools/parade.mjs`) `wm size` and `wm density` of a phone that opens, then `settings put system font_scale 1.3`, then back; a picture after each; is it still the same
   process, was the activity made anew (`logcat -b events`: `wm_relaunch`), has anything ended? Then decide: into the list of the manifest, or a game that survives a new window. Whoever decides for the list has to see that letters and sizes really follow.
5. `docs/guides/ADD_A_SCREEN.md`: what a new screen has to do on a tablet, in three lines.

## Easy to get wrong
- The game stays upright, also on a tablet. Android ignores that on large screens for ordinary apps, but not for a game (`android:appCategory="game"`, already there)
- Touch areas may grow with the screen, the way of a thumb does not: what one needs often stays at the lower edge
- A wide screen is no reason for more on it. Paper in the middle and the picture of the game around it is lovely; letters that are stretched are not
- Many colleagues work in `ui/` at the same time. Read a file again right before every change, and look at the phone once more after it: 390 x 844 must stay exactly as it was

## Done when
- [ ] Things that can be checked.

- [ ] Somebody has looked at every screen in the four sizes, side by side, and has said in *Where it stands* what was changed
- [ ] `e2e/fold.spec.ts` unfolds and folds in the middle of all the things of step 3, and is green
- [ ] The real Android app was unfolded, folded, and got larger letters while it was open: the pictures and what the log says stand in this task
- [ ] Nothing has moved on 390 x 844, and the three lines stand in the guide

## Where it stands
Just started.
