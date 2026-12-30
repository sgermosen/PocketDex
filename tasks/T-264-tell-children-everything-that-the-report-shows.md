---
id: T-264
title: Tell children everything that the report shows
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 10:04
by: 2026-12-29-a
needs: [T-073]
files: [docs/legal/en/privacy-for-children.md, docs/legal/es/privacy-for-children.md, packages/i18n/src/en/settings.ts, packages/i18n/src/es/settings.ts, e2e/settings.spec.ts, docs/COMPLIANCE.md]
verify: npm run legal && npx vitest run --project mobile ui/legal && npm run e2e -- settings
parts: []
---

## Goal
The report for grown-ups shows four numbers about a child: metres, minutes, helped Brumigos and talks (`ReportDay` in `packages/core/src/api.ts`). The kitchen table says all four (`family.seen` in
`packages/i18n/src/en/family.ts`). A touch on that sentence opens the eight pictures for children, and there it is only "how far you walked and how long you played". A child must not find two different promises one touch apart.

## Steps
1. The fifth picture in both files of `docs/legal`, and `seen` in both `settings.ts`: the same four things as `family.seen`, in one short sentence that Wick can say aloud. Pictures and their number stay.
2. New `version:` in both legal files, as `docs/legal/README.md` asks for. `npm run legal` writes them for the app.
3. The sentence stands word for word in `e2e/settings.spec.ts` and in line G27 of `docs/COMPLIANCE.md`: change both.
4. Look at the fifth card and at the row in the settings on a phone of 320 x 568 in Spanish: the sentence is longer now.

## Easy to get wrong
- "How long" is the time of the walks (`minutes`), not the time in front of the screen. Read where the server counts it before you write "played".
- The text is a draft for a lawyer: it stays `DRAFT`.

## Done when
- [x] Table, settings and the pictures name the same four things in both languages.
- [x] `npm run check` is green (GitHub).

## Where it stands
Finished (30 December, 10:15 UTC), by the lead of the page 2026-12-29-a. The four things have the words of `family.seen`, in singular: *how far and how long you walked, how many Brumigos you helped and how often you talked together*.
- **"How long" are the minutes with the app open on a walk** (`day.activeMs`, only `tick` of an outing adds to it): so "walked", not "played"
- **The version stays 2026-12-30.** The date is the version, the text got it today, and nobody outside has read it: it is a draft. Whoever changes it from tomorrow on gives it a new date
- `test/ui/legal.test.ts` holds the three sentences together in both languages: the fifth picture = the row in the settings = the beginning of the line on the family table
- Looked at on 320, 390 and 820 points in both languages: the sentence needs five lines in the bubble and six in the row of a small phone, and the arrows are still below it on the first screen
