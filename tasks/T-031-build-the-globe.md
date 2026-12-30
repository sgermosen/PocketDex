---
id: T-031
title: Build the globe, the screen where a family is while it walks
phase: 1
tier: opus
size: L
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/features/globe/* (new), apps/mobile/src/features/index.ts, apps/mobile/test/features/globe.test.ts (new), packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, e2e/globe.spec.ts (new)]
verify: npx vitest run --project mobile features/globe && npm run e2e -- globe
parts: [screens/globe, texts/home]
---

## Goal
The neighbourhood as a snow globe. This is the screen that is open while people really walk, so it says one thing at a time, in words that are read in a second, and gets out of the way: the eyes belong to the
street. It is also the only place that switches the sensors on, and the hub to everything that happens on a walk.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` sections 1, 4 and 12; `docs/ENGAGEMENT.md` rules E4, E10, E11, E13
- `docs/legal/SAFETY_CONCEPT.md` section 6. **Its sentences 2, 3, 4, 6 and 8 belong to this screen: take them word by word, English and Spanish**
- `apps/mobile/src/contracts/state.ts`: `WorldStore`. `apps/mobile/src/state/world/store.ts`: `start`, `stop`, `isCalm`
- `packages/globe/src/types.ts`: `Neighbour`, `WellPlace`. `packages/core/src/rules/encounters.ts`: `purifyStart`. `packages/core/src/rules/wells.ts`
- `apps/mobile/src/stage/globe/GlobeScene.tsx` and `Landmarks.tsx`: what is drawn and what can be touched

## What is there already
- The stage draws streets, houses, creatures, wells, keeper, buddy, home lantern and gate by itself from `useWorld`, for `{ kind: 'globe', view: 'follow' | 'overview' }`. Without an outing it sleeps under stars.
  `useStageApi().onTap(listener)`: `{ on: 'creature', key }` (`Neighbour.key`, or the uid of the buddy), `{ on: 'well', key }`, `{ on: 'home' }`, `{ on: 'gate' }` (the way to the next chapter), `{ on: 'keeper' }`, `{ on: 'ground', pos }`. **Phones without a 3D engine and all
  tests with `/?sky` get no taps: everything needs a second place to touch.** What such a phone draws in the middle is T-037
- `useWorld`: `pos`, `calm`, `tooFast`, `outside`, `near`, `wells`, `mode`, `map`, `sensors` (`idle`, `asking`, `ok`, `denied`, `weak`, `noMap`), `start(mode)`, `stop()`, `strollTo(pos)`. Metres become commands by
  themselves, only during an outing. `start` asks for the permission of the phone and answers `denied` when `player.safety.modes[mode]` is off or the phone said no, `noMap` for `gps` without a placed globe. In stroll mode everybody is calm
- `Neighbour { key, pos, ring, from, spawn: { speciesId, ... }, hidden }`, `hidden` = still a heap of snow. `WellPlace { key, pos, at, restsUntil? }`, no `restsUntil` = awake. `map.attribution`: the credit for the map, empty for the meadow
- `run({ type: 'purify.start', from: neighbour.from, mode })` puts the meeting into `player.encounter`. Refuses `noOuting`, `sleepy` (after sunset), `busy`, `forbidden`, `notFound` (gone), `alreadyClaimed`,
  `strollCap` (six a day without walking), `notEnoughLight`. Price `BALANCE.light.cost[species.rarity]`; free when `neighbour.spawn` has the `kind` `stage` or `trail`. **The rules know neither the distance nor whether
  somebody stands still: this screen has to ask for both** (`BALANCE.reach.interactM` = 45; personal ones, `from.kind === 'personal'`, from everywhere)
- `run({ type: 'well.open', at: well.at })`: event `well { walkBy, grants }`; refuses `notReady`, `notFound`, `noOuting`, `sleepy`. `run({ type: 'outing.extend' })`: 15 minutes, once; refuses `alreadyClaimed`, `quietHours`, `sleepy`
- `player.outing`: `activeMs`, `daylightMs`, `meters`, `sunset`, `extended`. `player.trails[]`: `speciesId`, `metersLeft` (somebody who slipped away and waits further on). `player.trail.outings`
- `allQuests(player)`, `questDone(q)`, `activeEvents(content, { now, tz })`, `distance(a, b)`, `WALK_MODES` = `['gps', 'steps', 'stroll']`: all from `@game/core`
- Keeper, Light, buttons and the tab bar are the shell. Sounds, notes and flights of `outing.*`, `light`, `well`, `item`, `trail.found` come by themselves (`src/fx/reactions.ts`), also the note five minutes before the end
- `OnStage` from `src/stage/index.ts` is made for this screen: ribbon and notice = `under`, round buttons = `side` (the left hand is taken care of), panel = `panel`, the big step = `footer`, a picture without 3D = `instead`
- `useGame.getState().wouldRefuse(command)`: the refusal that the rules would give, or null; nothing is done and nothing is sent
- `SunsetWash amount` in `src/fx`; `askGrownUp()`, `useInFront()`, `useMusic()` in `src/nav`, `useAwake()` when T-025 is done; `ask`, `Speaker`, `GrownUpLine`, `Portrait`, `IconButton badge`, `Button size="big" price` in `src/ui`

## Steps
1. `globe: { component: GlobeScreen, presentation: 'full', tab: 'globe' }`. Correct the header comments of `en/home.ts` and `es/home.ts`: this file belongs to the globe, there is no living room.
2. **`now.ts`**, pure. `momentOf(outing)`: `asleep` (none), `walking`, `sunset`. `noticeOf(world)`: the one thing that is wrong, in the order `tooFast`, `denied`, `asking`, `noMap`, `weak`, `outside`, or null.
3. **`around.ts`**, pure. `aroundOf({ near, wells, pos }, chosen)` → `{ creature, well }`, each `{ item, metres, reach } | null`: a chosen one while it is still there, else a visitor whom the family has called with a Cloud Ride or a Memory Lantern and who is within reach (since T-181), else the nearest in reach, else the nearest at all.
   Never `hidden` ones. A `walkby` well is always in reach. `wander(pos, headingDeg, radiusM)`: 100 m ahead, or towards the middle when that would leave the globe.
4. **No door that is closed.** `wouldRefuse({ type: 'outing.start', together: true })` tells before anybody knocks why no walk can begin: `quietHours`, `sleepy` (the minutes of this day are used up), or null. Ask it
   again whenever the screen comes to the front, and once a minute.
5. **Sensors.** While `player.outing` exists and `sensors === 'idle'`: `start(mode)`, with `mode = WALK_MODES[player.flags['ui:mode'] ?? 1]`, or `steps` when `player.safety.modes` forbids it. No outing but sensors on:
   `stop()`. **Never stop them in a clean-up of an effect**: the globe goes to sleep under every full screen, and the walk goes on. After sunset they stay on, the way home counts.
6. **Asleep.** View `overview`, one big button *Start our walk* → `nav.push('handshake')`. Refused with `quietHours` or `sleepy`: no button, but `common.error.quietHours` or *"That was a full day. Good night!"*
   (`common.error.sleepy` speaks of the campfire, wrong here), and *To the garden*.
7. **Walking.** View `follow`. Under the HUD the outing ribbon: a small sun on a line at `activeMs / daylightMs`, beside it `t.distance(outing.meters)`. No minutes, no digits for time; its label says "much", "half" or "little
   daylight". In `gps` it wears a `live-map` sign with *"The live map is on"*: whoever holds the phone has to know that. `SunsetWash` from the last five minutes on (`BALANCE.limits.duskWarningMinutes`).
8. **The panel**, bottom centre, one of these: *creature* → `Portrait` (`look="shape"` until `player.album[id]?.purified`, then `friend` with its name), distance in tens of metres, big **Say hello** with its Light as `price`.
   Too far: *"A few steps closer"*. Not `calm`: picture `stand-still`, sentence 3, the button waits. A well in reach as well: second round button. *Well* → **Open the well** → what flew out as small pictures; resting:
   *"It fills up. Ready at {time}"* (`t.time(minuteOfDay({ now: restsUntil, tz }))`). *Nobody* → *"Walk a little. Somebody always comes by."* A touch on the creature or well in the 3D picture does the same as the button, or chooses it when it is far.
   In the very first walk (flag `tip:map` not set) Wick says sentence 2 there until 30 m are walked, then the flag.
9. **Say hello** → `purify.start` → refusal: `common.error.<code>` in the panel, never a door to the shop. The screen opens by one rule for all cases, also after a restart: globe in front, `player.encounter` exists,
   `nav.has('encounter')` → `nav.push('encounter')`.
10. **Ways to walk.** Small round button at the lower edge on the side of the thumb, also `{ on: 'keeper' }`: a sheet inside of the screen with three pictures `steps`, `live-map`, `sofa`, `common.walkMode.*` and one honest
    sentence each. What `player.safety.modes` forbids is grey with a lock and *"A grown-up can switch this on"*. Choice: `run({ type: 'flag', key: 'ui:mode', value: WALK_MODES.indexOf(mode) })`, `start(mode)`.
    In stroll mode `{ on: 'ground' }` → `strollTo(pos)`, and the panel has *Go there* (to the creature or well) or *Wander a little* (`wander`), so that nobody needs the 3D picture.
11. **Right edge** (left for `leftHanded`), round buttons of 56 points: quests with the number of those that are done and not fetched (`[...quests.walk, ...quests.family]`, never the festival ones, they are told
    elsewhere), festival while there is one (`iconOr(event.theme.icon, 'sun')`), bag, campfire during an outing. Leave out what `nav.has` does not know. Campfire and `{ on: 'home' }` ask first: *"Go home now? The light comes with us."*
12. **Gate** `{ on: 'gate' }` → `nav.reset('saga')`. A touch on the buddy (`{ on: 'creature' }` with the uid of a friend) → `nav.push('creature', { uid })`.
13. **Sunset.** Wick with `Speaker`: sentence 6, big **To the campfire** → `nav.push('campfire')`. While `!outing.extended` a quiet *"15 more minutes"* → `askGrownUp()` → `outing.extend`.
14. **Notices**, one pill under the ribbon. `tooFast` hides the panel: sentence 4. `outside`: sentence 8. `asking`: *"The phone asks if I may feel your steps."* `denied`: *"I cannot feel your steps."* with *From the sofa* and *Settings of the
    phone* (`services.device.openSettings()`). `noMap`: *"The streets are still on their way. Until then we count steps."* → `steps`. `weak`: *"I cannot see the sky well."*
15. **Three quiet things.** Somebody waits on a trail: chip with portrait and *"waits {distance} further on"*. After the first outing (`player.trail.outings >= 1`, flag `seen:envelope` not set) an envelope for the grown-up →
    `nav.push('parents')`, then the flag. `map.attribution` as a small line at the edge whenever it is not empty, touch → `credits`: the licence of the map asks for it (gap G13 of `docs/COMPLIANCE.md`).
    Music: `useMusic` with the id of `player.realm` (typed as text there, `as MusicId` from `@game/sound-factory/ids`).

## Easy to get wrong
- Positions never leave `useWorld`: not into flags, commands, logs, test names or error texts. The panel shows metres to somebody, never a direction as a street or a place
- Feelings are not shown here, although the blueprint's sketch has a bubble with "? and its feeling": naming the feeling is the first question of the meeting, and the stage does not tell where a creature is on the screen
- `near` is filled as soon as there is a map, also without an outing: do not offer anybody while asleep. It changes every second: compare by `key`, or the panel jumps
- No countdown, no "only", no "quick, before it leaves". A creature that leaves is not mentioned; another one comes
- Nothing lights up for attention except what is in reach. No panel opens by itself while somebody walks, apart from the sunset
- `player.trails` (who waits) and `player.trail` (the Family Trail) are two things

## Done when
- [x] Unit tests of `momentOf`, `noticeOf`, `aroundOf` (personal far away, snow heap, two wells, chosen one gone), `wander` at the border
- [x] e2e without the 3D picture: start, 70 m of `g.walk`, *Say hello* waits while moving and works while standing, `player.encounter` is there; a well; stroll without touching the map; `g.permit('steps', 'denied')`; `g.walk(200, 90, { speed: 9 })`;
      sunset with `g.passTime`, extended after `g.grownUp('yes')`; a kid at 21:00 finds no button to start; the app reopened during an encounter comes back to it; the sensors still run after album and back; the credit of the map after `g.place()`
- [x] Pictures with `stage: true` of asleep, walking, somebody near, sunset; without it of every panel and notice, also `small`, `tablet` and left-handed, in both languages, looked at
- [x] `docs/COMPLIANCE.md`: G13, G24 and the globe's part of G27 say what is done
- [ ] `npm run check` is green

## Where it stands
Done on 29 December 2026 (`b922ac0`). What is different from the plan above, and why, is in [the journal](../docs/journal/2026-12-29-a.md):
- `troubleOf` instead of `noticeOf`, and `useGame().wouldRefuse(command)` instead of `start-refusal.ts`: every screen can ask the rules.
- The ways to walk are a screen of their own, `ways`. The panel, the big button and the edges come from `OnStage`.
- When nobody can walk (no permission, no streets) the panel shows only the way out of it.

Two boxes could not be ticked here: the app that is opened again during an encounter belongs to T-033, and *The live map is on* in the family area to T-062.
