---
id: T-271
title: Lay out every picture of the browser tests as a phone does
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 14:12
by: 2026-12-30-a
needs: [T-099]
files: [e2e/support/game.ts, e2e/support/phone-layout.ts, e2e/support/phone-layout/*, docs/guides/ADD_A_SCREEN.md]
verify: npm run e2e -- phone-layout dialog
parts: []
---

## Goal
Every screen was built and judged in a browser. A phone lays out by habits of its own, and two real faults of the finished apps came from them: an empty page on the first day, and words of a few letters beside a button. `e2e/phone-layout.spec.ts` finds both, but only in the
first moment of each screen, 38 of them. The browser tests photograph about 800 states in 59 files: trays, questions, errors, empty lists, Spanish, tablets. Each of these pictures should be laid out as a phone does it, too, so that nobody is surprised by a real one.

## Read first
- `docs/guides/ADD_A_SCREEN.md`, section 15: the two exceptions and how they are repaired
- `e2e/support/phone-layout.ts` and `e2e/support/phone-layout/`: `page.mjs` reads the styles that the app has written out of React and lays them out with Yoga, the engine of the phones; `ruler.mjs` lets the browser measure the letters
- `picture()` in `e2e/support/game.ts`, and *Where it stands* of `T-099`

## What is there already
- `unlikeOnAPhone(page)` answers with one sentence for each difference, `[]` when both agree. It costs about a tenth of a second for each picture on a busy machine
- With `{ toys: false }` it lays out as if the toys had no rules of their own (`Layout` in `ui/controls/Toy.tsx`): there you see how it looks when it finds something
- Every row of the app that wraps was looked through on 30 December. Four of 47 never wrap on a phone: the bottom of an offer is repaired, `Row` stands in T-104, `Trouble` in T-062, the row `who` of the garden in T-268. `apps/mobile/test/ui/rows-that-wrap.test.ts` holds that, but it cannot see what a row gets from outside (`{children}`)

- It also says where a line is higher than its box: on a phone such a word ends as a dot. Behind a touch three such words were found only by reading the code: on a parcel (T-062), on the lantern of `big-breaths` (T-034), and in a ribbon, in the offer of the shop and in the trays of a creature (T-274, repaired at 10:20 UTC).
  Set one of them back for a moment: your first run has to find it

- **Every screen as it opens agrees** on a usual phone with letters of 1, 1.15, 1.3 and 2 and on a small one with 1, 1.3 and 2 (no word is torn with usual letters either), and so do the pages with every building block (`e2e/gallery.spec.ts`, since 10:13 UTC). Those were 9 points lower on a phone: a round button of 48 asked for a `height` under the smallest height of a toy (the guide, section 15, third exception)
- **Friends, parcels, tables and questions were tried with every page inside of them** (lane "friends", 30 December, 10:12 to 10:26 UTC: about 60 states, on 320 points with letters of 2 and on 360 with 1). Two sentences came, both only with letters of 2, and both are right on a phone:
  1. *Somebody you know* on its ribbon has 130 points there, *Somebody* needs 140. **A mistake of the tool, repaired** (T-099, 11:13 UTC): a phone makes large letters smaller until no word is torn (`whole.native.ts`), the tool counted one more line. Now it knows that (`roomIn` in `ruler.mjs`, held by `tools/test/phone-layout.test.ts`), and a word that is torn with usual letters is a finding
  2. `trades`: beside a face a browser moves a sentence below it when its longest word has no room, a phone keeps it beside the face with smaller letters. The reason: react-native-web gives `minWidth: 0` to every `View` and forgets it for a `Text`, so here a text is never narrower than its longest word. One word in `Words.tsx` repairs it (T-104, *Seen from outside*, 11:36 UTC). Once it is there, both sentences are gone for good, and `standsOut` in `page.mjs` can go, too
- Borders of half a point and rounded lines are no differences any more: a name drawn by lot (17 of 480) fitted here and not in the second layout. All 480 agree since 09:51 UTC

## Steps
1. **Look before anything can be red.** In `picture()`, right after `complaints(this.page)`, ask `unlikeOnAPhone(this.page)` as well and only write what it says into `.shots/<file>/unlike-on-a-phone.txt`, with the name of the picture. Play all files: here one after the other, or with `npm run look -- <files>` on the machines of GitHub,
   which brings `.shots` home. Tried by hand on 30 December with the shop (25 pictures, three sizes, the largest letters) and with the end of a game (4): nothing is different there.
2. Go through the sentences, the most frequent first (`cat .shots/*/unlike-on-a-phone.txt | sort | uniq -c | sort -rn`). Each one is one of three things:
   - **a fault of the app**: something grows in a box without a height, or a row does not wrap. Both repairs are one word, see the guide. In a file that somebody holds it goes into their task
   - **right on a phone and wrong in the browser**, like the place to touch a friend in `Meeting.tsx` (T-033): repair it as well, because the page to try the game out (`npm run playable`) is a browser. Otherwise it goes into `fine` with its reason
   - **a mistake of the tool**: it knows nothing about something new. Repair it in `page.mjs`, never by an exception. Five were found that way: what React keeps twice (`fibreOf`), what nobody sees (`checkVisibility`), the longest word that sticks out of its box (`standsOut`), borders of half a point (`SIDES` in `build`), and large letters that get smaller again (`roomIn`)
3. When the list is empty: hand the sentences to the same `expect` as `complaints`, so that a picture is red like for a button without a name. `fine` of a picture counts for both.
4. Say it in the guide, section 15, in the row of `picture(name, …)`.

## Easy to get wrong
- A finding that comes and goes is something that moves: `settled()` waits for it, `picture()` calls that already. What flies on its own (notes, sparks) says so with `position: 'absolute'` and changes nobody's place
- The numbers of a phone differ by a point or two, because letters are rounded in another way. `TOLERANCE` in `page.mjs` is 6 points: nothing on our screens is closer together than 8
- `unlikeOnAPhone` throws when it could read fewer than 20 elements. That is right: whoever reads nothing finds nothing wrong, and that must not look like a yes. A page with fewer needs its own number, not a `catch`
- `npm ci` first: the engine is a package of its own (`yoga-layout`, only for tests)

## Done when
- [ ] Every picture of every browser test is laid out both ways, and a difference is red
- [ ] Each fault that came out is repaired, or stands in the task of whoever holds the file
- [ ] One picture was spoilt on purpose in both ways (a growing face without `Layout`, a row that does not wrap), and it was red
- [ ] The guide says it

## Where it stands
Just started.

## Where it stands
(16:00 UTC, 30 December) `picture()` lays every picture out as a phone does and writes what differs into `.shots/<file>/unlike-on-a-phone.txt` and, as a line that begins with `≠`, into the log of every run, also of the complete one on GitHub. It is **not red yet**: that is the last step, in `#unlike` of `e2e/support/game.ts`.

- `photo(name)` is new: one picture of the state as it is, for tests that turned the phone into something special. Twelve hand-made screenshots use it
- Looked through and repaired: account, album, bag, festival, flat-globe, friends, globe, play-on, place-globe, saga, safety, shell, story, trades, gifts, family, parents, quests, outing, dialog, shop, tray, settings, reminder, scanner, spanish, keyboard
- On their way: rest, pairing, wardrobe, photo, store, creature, garden, welcome, match, then coop, games, cosmetics, stage, encounter, room
- `e2e/support/phone-layout/waits.ts`: the notes (`Toasts.tsx`) wait for T-314
