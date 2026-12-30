---
id: T-294
title: Keep words with a hyphen together, and give the reason of the grown-up gate more room
phase: 2
tier: sonnet
size: S
area: app
status: done
needs: [T-104]
files: [apps/mobile/src/ui/text/Words.tsx, apps/mobile/src/ui/voice.ts, apps/mobile/src/features/settings/settings.ts, apps/mobile/src/services/grown-up/GrownUpQuestion.tsx, apps/mobile/src/ui/surfaces/ScreenHeader.tsx, e2e/everybody.spec.ts]
verify: npx vitest run --project mobile ui && npm run e2e -- everybody -g "large letters"
parts: []
---

## Goal
Three small things in the kit, seen from outside while T-104 was built. Nothing is lost through them, but a grown-up who reads *Privacy notice for grown- / ups* thinks that nobody has looked.

## Steps
1. **A hyphen inside a word does not break.** `unbroken()` in `features/settings/settings.ts` uses U+2011, and neither Nunito nor Baloo 2 has that sign, so a phone borrows it from another font. An ordinary hyphen followed by U+2060 keeps our own one and does not break either. In `Words` it would serve every text.
   Easy to get wrong: tests look for texts on the page (`game.text('... grown-up ...')`) and would not find them any more, `ui/voice.ts` has to take the sign out again before it speaks, and a long word such as *Whisper-weight* has to give back a part of its size with large letters instead of standing out.
   `torn` in `e2e/support/friendly.ts` looks at each half of such a word by itself, so today it does not complain: teach it, and see it turn red first.
2. **The gate for grown-ups** (`GrownUpQuestion.tsx`) on 320 x 568 with letters of 1.3: only the first line of its reason can be seen, the rest has to be pulled. Its keys are 52 points high there and may stay so; the gaps and the box of the answer can give room.
3. **The title and the way back** (`ScreenHeader.tsx`) with letters of 2.0 on 320 points: the tail of the ribbon nearly touches the round button (`.shots/everybody/letters-es.legal-grownUps.png`).

## Done when
- [x] *grown-up* and *grown-ups* stand on one line on 320 points in both languages, and no text is cut
- [x] The gate shows at least two lines of its reason on the smallest phone with letters of 1.3
- [x] `npm run check` is green, and the pictures were looked at

## Where it stands
- **Hyphens: built.** `<Words>` keeps every word with a hyphen in one line: `ui/text/hyphens.ts` finds them, `together.native.ts` writes U+2060 behind the hyphen, `together.tsx` (browser) uses a style, so tests find the text as it is written. A word that is too long gives back what large letters have added, then it may break at its hyphen (`whole.native.ts`, `shrink.ts`).
  `unbroken()` and every U+2011 are gone; tests in `packages/i18n` and `test/ui/hyphens.test.ts` keep them out. `torn` looks at the whole word now, and *it says no* in `everybody.spec.ts` proves it.
- **Gate: built.** Below 500 points of height for each time the letters grow, the picture goes, title and sum stay in one line (they shrink a little) and the rest moves closer together. On 320 x 568 with letters of 1.3 the whole reason is there in English and three of four lines in Spanish. The card also stays away from the clock and the buttons of the phone now
  (safe area), which it did not before. *large letters and the question* in `everybody.spec.ts` counts the lines.
- **Header: built.** Twelve points between the button and a title with several lines, four as before beside a short one.
- **What nobody has seen yet:** the sign U+2060 on a real phone. A browser cannot show it, the lines are only calculated in `torn.test.ts`. Add `screen('legal', { text: 'privacy-notice' })` to `src/debug/parade.ts` (somebody else was in that file), look at it with `npm run look -- phone` and `-- iphone`: no box and no gap behind the hyphen of *grown-ups*, and its two halves in one line.

**Seen from outside (2026-12-30-a, 13:16 UTC): two things of the hyphens in the bubble of a story, both repaired.** On GitHub *with the 3D picture: the guardian waits in the Mist* (`e2e/story.spec.ts:380`) was red with *"T-shirts for the Mist. Very efficient."* (1) React complained about a missing key: what stands side by side in a `<Words>` needs none, but `inWords` made a list of it, and
`Children.toArray` remembers that there was no key. Now `keyed` in `hyphens.ts` gives them, with a test that really renders (`test/ui/hyphens.test.ts`). (2) `unwritten` in `story.spec.ts` looked for the only element in the bubble, and "T-shirts" is one now, too: it takes the last one. Please look whether another test counts elements inside of a text.
- **Tests (13:19 UTC):** green on GitHub: everybody (*large letters*, *letters a step larger*, *it says no*), settings (the texts, eight pictures, twice as large), shell (*after five minutes*), dialog (*finds the way out*), place-globe (largest letters). The whole `npm run check` was not run by whoever built this, so its box is open. In the tests of the app only `gestures.test.ts` was red:
  `stage/flat/FlatGlobe.tsx` of T-037 is missing in its list.

**Seen from outside** (the lead, 13:32 UTC), two things about your files:
- **The sign U+2060 is invisible on a real Android phone.** `phone -g "without 3D: screen-hyphens"` (look `phone-mya5zb0b`, a new scene in `src/debug/parade.ts`): *Privacy notice for / grown-ups* stands in two lines, "grown-ups" is whole, with no box and no gap behind the hyphen. The gate (`question-grown-up`) is right there, too. The same on an iPhone waits for a free Mac.
- The same picture showed the dots of a list in the middle of their paragraph instead of beside its first line. `FLAT` in `Words.tsx` said `textAlignVertical: 'center'`, which only Android knows: words in a box that is taller than they are stood somewhere else than on an iPhone and in the browser. It is gone, and a test in `words.test.ts` keeps it out. All screens of the real app are being photographed again.

**Looked at by 2026-12-30-a (13:50 UTC), played with six sizes of phones, six sizes of letters, both languages and the edges that a phone keeps for its clock and buttons.** Repaired:
- *¿Cómo caminamos / ?*: with large letters the question mark stood alone in its line, in the browser and by the same rule on a phone, and no test said a word. Signs belong to their word now (`CLOSING`, `OPENING` in `hyphens.ts`, `torn.ts`, `shrink.ts`, `torn` in `friendly.ts`); *it says no* proves it.
- The gate showed one of three lines on 320 x 568 with **usual** letters and an edge of 24 points above and below, and with letters of 1.1. Now it is at least two lines everywhere, and in Spanish with 1.3 the whole reason. Its test plays with these edges (`Emulation.setSafeAreaInsetsOverride`), so the safe area has been seen.
- By ear nobody could check what was typed: a phone reads the box of the sum as one thing, and that said only the numbers. Now it says the answer and *Try again*, too.
- Titles with one line (*A new account*, *Intercambio*) stood 4 points from the round button; now 8.
- A text in several pieces began again with its largest letters whenever its page was drawn anew, and was read aloud with the hidden sign in it (`plainText`).
- In a browser with our own three fonts U+2060 has no width and leaves no gap. The real phone is still to be looked at: `screen-hyphens` stands in `src/debug/parade.ts`, `npm run look -- phone -g screen-hyphens`, then `-- iphone`.
- **Tests (14:05 UTC), all green on GitHub:** everybody (*large letters*, *letters a step larger*, *it says no*, *one hand, the left*), and eleven tests with large letters or with this question in dialog, pairing, place-globe, settings, shell, story and welcome. Here: typecheck, biome on the files, all tests of the app but `gestures.test.ts:96`, which waits for the
  line of T-037 (`stage/flat/FlatGlobe.tsx`).
- **Missing for `done`:** one whole `npm run check`, which nobody was allowed to run in the shared folder. When it is green, tick the last box and run `node tools/tasks.mjs done T-294`.

**Finished by the lead (14:15 UTC, 30 December).** All 57 flat screens of the real Android app were looked at after the change of `FLAT` (look `phone-mya6brcs`): nothing hangs at the top of its box, nothing is cut, and *grown-ups* stays whole. The check of GitHub on commit `1f8aab4` (run 52765957591) is red in nothing of this task: `gestures.test.ts` waits for T-037,
`threads.test.ts` was a line in the photo spot that somebody was just writing (green since), and the lint named two files of T-278 and T-233. Still unseen: U+2060 on an iPhone (`screen-hyphens` is in the look `iphone-mya771ja`, see T-300), and VoiceOver and TalkBack in the gate (line H8 of `apps/mobile/README.md`).
Small and open, for whoever comes by: *Lo que sabemos de ti* leaves *ti* alone in its line at 320 points with the largest letters, and after three wrong answers the keys turn pale without a word why.
