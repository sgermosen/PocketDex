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
- [ ] Table, settings and the pictures name the same four things in both languages.
- [ ] `npm run check` is green.

## Where it stands
Just started.
