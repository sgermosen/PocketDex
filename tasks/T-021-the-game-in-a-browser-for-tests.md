---
id: T-021
title: Start everything with one command, and play the real app in a browser for tests
phase: 1
tier: opus
size: M
area: tools
status: done
needs: []
files: [e2e, tools/dev.mjs, .github/workflows/ci.yml, apps/mobile/src/debug]
verify: npm run e2e
by: 2026-12-29-a
since: 2026-12-29 21:30
---

## Goal
Every screen is played by a machine before people see it: the real app in headless Chromium against a real server, on as many phones as a family has.

## Steps
1. One command for server, console and app, with ports of its own, so that several can run side by side.
2. Controls for time, walking, permissions and payments inside of the app; phones and families as fixtures for the tests.
3. Pictures of every state in both languages, looked over by a machine.

## Done when
- [x] A first real screen is played in it, on GitHub too

## Where it stands
Works: `npm run dev` (server, console, app), `npm run e2e` with the fixtures `game` and `anotherPhone`, families with confirmed mail addresses (`e2e/support/family.ts`), pictures of every
state in both languages with an automatic look-over (`e2e/support/friendly.ts`), pictures of all 3D scenes (`e2e/stage.spec.ts`), the CI job "The real app against a real server".

The first five screens (`features/outing`, `features/globe`) are played with it. What the look-over called wrong was wrong. Closed on 29 December 2026.
