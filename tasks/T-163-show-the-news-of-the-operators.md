---
id: T-163
title: Show the news that the operators write, quietly and only to grown-ups
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 15:47
by: 2026-12-29-a
needs: [T-070, T-086]
files: [packages/core/src/content-types.ts, packages/core/test/announcements.test.ts (new), apps/mobile/src/features/parent/*, apps/mobile/test/features/news.test.ts (new), packages/i18n/src/en/*, packages/i18n/src/es/*, apps/admin/src/pages/live/messages.tsx, packages/content/src/live-check.ts, packages/content/test/live-check.test.ts, apps/server/src/services/live-schema.ts, packages/content/src/validate.ts, e2e/parent.spec.ts (new)]
verify: npx vitest run --project mobile news && npx vitest run --project core announcements && npm run e2e -- parent
parts: []
---

## Goal
In the console colleagues can write news with a title, a text, a beginning and an end (`LiveConfig.announcements`). The app shows them nowhere, so a colleague who writes *"The server sleeps on Sunday from 6 to 7"* believes that the families know it.

## Read first
- `packages/core/src/content-types.ts`: `Announcement`, `LiveConfig`; `apps/admin/src/pages/live/messages.tsx`; `tasks/T-086-*.md` step 4 (the server refuses fields that it does not know) and step 2 (`ANNOUNCEMENT_LIMITS` in one place for both)
- `apps/mobile/src/state/start.ts`: how the live configuration reaches the phone. `docs/ENGAGEMENT.md`: no countdown, no pressure, nothing that calls a child back

## Steps
1. **Two languages.** `Announcement` has one `title` and one `body` today. It becomes `texts: Partial<Record<Language, { title: string; body: string }>>` with English as the duty and every other language as an offer. The console shows one field for each language that the game has, and the check warns when one is missing. Every text is compared with the forbidden words of its own language (`forbiddenWord(text, language)`): rules E10 and E11 of the charter hold for news as well. There are no
   published news yet, so nothing has to be converted; the server drops what does not fit the form.
2. **`newsFor(live, now, language)`** in the app, pure: only what runs now, the newest first, at most three, in the language of the reader, otherwise in English.
3. **Where:** in the grown-ups' room (`parent`, T-070) as a card *News from the workshop* on top, with the date and without a button. No red dot on the map, no window that opens by itself, no sound, never on a screen of a child.
4. Read news are remembered on the phone (`services.local`, only the ids of news that still run). Unread ones have a small warm dot on the button of the grown-ups' room, and only there.

## Easy to get wrong
- The text comes from outside: it is shown as plain text. No links, no pictures, no formatting. The console says so below the field.
- The clock of the phone may be wrong: use `services.clock`.
- Without a network there are no news. That is no error and needs no word.

## Done when
- [ ] A test with a live configuration shows one of three news in Spanish, one in English because Spanish is missing, and hides one that is over
- [ ] A child never sees them, in no place
- [ ] The console asks for both languages, and an old configuration without `texts` does not break the start of the app

## Where it stands
Not begun. It was only reserved, and given back on 30 December when the owner paused the work.
