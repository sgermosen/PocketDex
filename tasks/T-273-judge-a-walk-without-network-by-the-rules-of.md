---
id: T-273
title: Judge a walk without network by the rules of its own time
phase: 2
tier: sonnet
size: S
area: server
status: open
needs: [T-038, T-039]
files: [packages/core/src/rules/profile.ts, packages/core/src/execute.ts, packages/core/src/state.ts, packages/core/test/without-network.test.ts, apps/server/src/services/families.ts, apps/server/test/play/sync.test.ts, docs/legal/DATA_MAP.md]
verify: npx vitest run --project core without-network && npx vitest run --project server play
parts: []
---

## Goal
A child is out on Sunday afternoon with a tablet that has no network. At home its father lowers the playing time from two hours to one. When the tablet finds the network in the evening, the server judges the afternoon by the new rule: `outing.start` is refused with *sleepy*, and the whole walk with everybody it has met is
lost. The phone had shown all of it, and nobody has done anything wrong. The same happens with the quiet hours, with the handshake and with a way of moving that is switched off meanwhile. Found by the review of the rules on 30 December (medium).

## Read first
- `packages/core/src/execute.ts`: every command brings the time `at` when it was made
- `packages/core/src/rules/guards.ts` 40 to 55, `rules/outings.ts` 45 to 60, `rules/encounters.ts` 91, `rules/walking.ts` 29: everything that asks `s.safety`
- `packages/core/src/rules/profile.ts`, `safetyUpdate`; `apps/server/src/services/families.ts` around line 302, where the server gives it to the players of the family
- `packages/core/test/without-network.test.ts`: plays an afternoon against thirteen kinds of news from the server

## Steps
1. `safetyUpdate` keeps the rules that were in force until now, with the time: `safetyBefore?: { until: number; safety: SafetySettings }[]` in the state, the last four changes, none that is older than 30 days.
2. `execute` asks for the rules of the time of the command: the first entry whose `until` lies after `cmd.at`, otherwise the rules of now. One place, a helper `safetyAt(state, at)`, and every rule above uses it.
3. **The limit of money is never judged by the old rule.** `purchases` and `monthlyCapCents` belong to the family and do not come from here; leave them out of `safetyBefore`.
4. The phone does the same, because both run the same rules: a phone that has heard the new rule applies it from that moment on, not backwards.
5. Tests: the four cases of the goal against the real server (a walk of an afternoon, the rule changes in the middle, then the sync: everybody whom the phone knew is there), and a walk that begins **after** the change is judged by the new rule. One line in `docs/legal/DATA_MAP.md` for the new field.

## Easy to get wrong
- `cmd.at` comes from the phone. That is no way around a new rule: `services/guard.ts` never lets the time go back behind the last command that has arrived, so only a phone that was without network can still speak of the time before
- The day counter `day.activeMs` stays as it is: after the walk has arrived, the globe rests for that day when the new limit is reached
- `SCHEMA_VERSION` stays: the field is optional

## Done when
- [ ] Each of the four changes at home leaves an offline walk of the same afternoon as it was, and holds for the next one
- [ ] The tests are red without the helper, `npm run check` is green
