---
id: T-020
title: Make every check green
phase: 1
tier: opus
size: M
area: tools
status: done
needs: []
files: [tools, biome.json, apps/mobile/src/state/world/store.ts, apps/server/src/main.ts]
verify: npm run check
by: 2026-12-29-a
since: 2026-12-29 20:30
---

## Goal
Others can only build on a base that says clearly whether something is broken.

## Steps
1. `npm run check`, and repair what it says at the place where the mistake is, never in the check.

## Done when
- [x] Types, lint, tests, content and backlog are green

## Where it stands
Done on 29 December 2026: 198 lint errors, 4 failing tests and 1 missing check repaired. The reasons are in [the journal](../docs/journal/2026-12-29-a.md).
