---
id: T-117
title: Say that it will soon be dark, and never let our server guess where
phase: 2
tier: sonnet
size: M
area: app
status: open
needs: [T-031, T-032]
files: [packages/globe/src/sun.ts (new), packages/globe/src/index.ts, packages/globe/test/sun.test.ts (new), packages/core/src/balance.ts, apps/mobile/src/features/globe/now.ts, apps/mobile/src/features/globe/Trouble.tsx, apps/mobile/src/features/globe/GlobeScreen.tsx, apps/mobile/src/features/outing/Handshake.tsx, apps/mobile/src/state/dusk.ts (new), apps/mobile/src/state/index.ts, apps/mobile/test/features/globe.test.ts, apps/mobile/test/dusk.test.ts (new), packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, packages/i18n/src/en/outing.ts, packages/i18n/src/es/outing.ts, e2e/globe.spec.ts, e2e/outing.spec.ts, docs/COMPLIANCE.md, docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md, docs/ROADMAP.md]
verify: npx vitest run --project globe sun && npx vitest run --project mobile dusk features/globe && npm run e2e -- globe outing
parts: []
---

## Goal
The page for families says "we are back before it gets dark". Our quiet hours follow the clock and begin at eight, but in January it is dark in Dublin at half past four (gap G16; the first families walk from 18 January 2027). The phone knows where its globe is and what day it is, so it can compute the sunset and say it in time.
It only says it: a grown-up knows whether the street has lamps.

## Read first
- `docs/COMPLIANCE.md` G16; `docs/legal/SAFETY_CONCEPT.md` section 2, row "Darkness", and section 6
- `apps/mobile/src/features/globe/now.ts` (`Trouble`, `troubleOf`) and `Trouble.tsx` (`TroubleNote`)
- `apps/mobile/src/features/outing/Handshake.tsx`: `askWeather` and `GrownUpLine`

## What is there already
- `useDevice((d) => d.globe)` → `PlacedGlobe { center: { lat, lng }, radiusM, salt } | null`, only on this phone. `Clock { now, tz }` with `tz` = minutes to add to UTC, `services.clock.now()`, `services.clock.tz()`, `MINUTE`, `minuteOfDay(clock)` in core
- `player.safety.outingMinutes` (15 to 60), `player.outing.daylightMs`, `.activeMs`. "Daylight" there means the length of a walk and has nothing to do with the sun
- The handshake asks about the weather once a week (sentence 5); the first half of G16 is done
- `TroubleNote({ trouble })`: a line of paper under the ribbon with a picture and `home.trouble.<trouble>`. `troubleOf` returns the one thing that has to be said first. T-039 adds `battery`, shown for twelve seconds once per walk: if it is done, use its way for this one too
- The harness has a clock that can be moved, `game.open({ at })` in `e2e/support/game.ts`

## Steps
1. **`sun.ts`**, pure, no dependency:
   ```ts
   /** The moment of sunset on the local day of this clock, in milliseconds. null = the sun stays up or stays down all day. */
   export function sunsetAt(place: LatLng, clock: Clock): number | null;
   ```
   The usual formula (declination, equation of time, upper edge of the sun at -0.833 degrees), two minutes exact between 65 degrees north and south. Expected values for `sun.test.ts` from official tables, with the address in a comment (Madrid: IGN; one town each in Ireland, Argentina, Ecuador, northern Norway), never from memory. One day of each season, the
   night of the change to summer time, and `tz` of a phone that is still set to another country.
2. **`BALANCE.limits`**: `duskMinutes: 20` (say it so long before sunset), `wayHomeMinutes: 15` (a walk is not over when the lantern sleeps).
3. **`state/dusk.ts`**: hook `useDusk(): 'light' | 'soon' | 'dark'`, without a globe always `'light'`. It looks at the clock once a minute. `soon`: less than `duskMinutes` until sunset; `dark`: from sunset until midnight. Pure part `duskOfDay(sunset, now)` for the test. (`duskOf` in `now.ts` is something else: the colour of the picture at the end of a walk.)
4. **At the door.** `Handshake`: when `now + (outingMinutes + wayHomeMinutes)` lies behind the sunset, one `GrownUpLine` in the place of the question about the weather. Before sunset: *"The sun goes down soon. A short round today?"* / *"El sol se pone pronto. ¿Hoy solo una vuelta corta?"* After it: *"It is dark outside. Only where the street is bright, and with something that shines."* /
   *"Ya es de noche. Solo por calles con luz, y con algo que brille."* The door stays open.
5. **On the way.** `Trouble` gets `dusk`, picture `moon`, after `outside` in the order: *"Soon it gets dark. Shall we walk home?"* / *"Pronto será de noche. ¿Volvemos a casa?"* Twelve seconds, once per walk, only when it changes from `light` to `soon` during the walk. After that the screen is as before.
6. **Tests.** `dusk.test.ts`: the three states, no globe, polar night (`null` → `light`). `now` order in `features/globe.test.ts`. e2e: a globe in Madrid, 18 January, 17:55 local time: the line at the door and the note on the way, both languages, pictures; in June nothing. **And:** count the commands and requests of the phone during the minute of the note: not one more than in a minute without it.
7. **Documents.** SAFETY_CONCEPT: row "Darkness", both numbers in section 5, the three sentences as 10 to 12 in section 6. COMPLIANCE G16: done, and why nothing ends by itself. ROADMAP, row "Eclipse pause": its last two sentences go. RELEASE_CHECKLIST: 9.11 "One walk into the evening in winter".

## Easy to get wrong
- **The moment of sunset is a place.** Together with the day it gives a line on the Earth on which this family lives. So nothing that reaches our server may happen at this moment: no command, no flag in `player.flags` (a flag is a command with a time), no end of the walk, no refusal by the rules in `packages/core`. "Once per walk" is remembered in the component or in a store of the phone. This is why the
  plan of the old roadmap, to end the walk, was dropped
- The rules (`packages/core`) must not learn about it at all: the server plays them again
- The time in words on the screen ("17:51") would be fine, but it looks like a countdown (house rule 7). Say "soon"
- Not for `stroll`: who walks from the sofa sits in the light
- A phone without a placed globe hears nothing. Do not guess the place from the language or the time zone
- Never frightening: no black picture, no "danger", no sound but the usual one of a note

## Done when
- [ ] The sunset of five towns in four seasons agrees with the official tables within two minutes
- [ ] The test that counts commands and requests exists and fails when somebody adds a `run({ type: 'flag', … })` at this place (try it)
- [ ] Pictures of the door and of the note were looked at on the smallest phone, with large text
- [ ] G16 is *Done*, `npm run check` is green
