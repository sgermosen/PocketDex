---
id: T-005
title: Test augmented reality on real phones
phase: 3
tier: human
size: M
area: app
status: open
needs: []
files: [apps/mobile/README.md (new)]
verify: npm run typecheck
---

## Goal
Containers have no camera. The AR scenes were only tested in a synthetic room.

## Steps
1. Build a development client (see `apps/mobile/README.md`) for an iPhone and for two Android phones, one of them cheap.
2. In a bright room, a dark room and outdoors: encounter, photo with three friends, tabletop globe.
3. Write down: time until the floor is found, size, shadow, lost tracking, temperature and battery after ten minutes.

## Done when
- [ ] A table with results and a task for every problem
