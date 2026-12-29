---
id: T-021
title: Start everything with one command, and play the real app in a browser for tests
phase: 1
tier: opus
size: M
area: tools
status: taken
needs: []
files: [e2e, tools/dev.mjs, .github/workflows/ci.yml, apps/mobile/src/debug]
verify: npm run e2e
by: 2026-12-29-a
since: 2026-12-29T21:30Z
---

## Goal
Every screen is played by a machine before people see it: the real app in headless Chromium against a real server, on as many phones as a family has.

## Where it stands
Works: `npm run dev` (server, console, app), `npm run e2e` with the fixtures `game` and `anotherPhone`, families with confirmed mail addresses (`e2e/support/family.ts`), pictures of every
state in both languages with an automatic look-over (`e2e/support/friendly.ts`), pictures of all 3D scenes (`e2e/stage.spec.ts`), the CI job "The real app against a real server".

Next: the first real screens will show what the look-over calls wrong without a reason. Then close this task.
