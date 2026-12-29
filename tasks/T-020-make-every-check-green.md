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
since: 2026-12-29T20:30Z
---

## Goal
Others can only build on a base that says clearly whether something is broken.

## Where it stands
Done on 29 December 2026: 198 lint errors, 4 failing tests and 1 missing check repaired. The reasons are in [the journal](../docs/journal/2026-12-29-a.md).
