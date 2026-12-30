---
id: T-024
title: Bring the models of a new globe in time, and give them to guests too
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 04:47
by: 2026-12-29-a
needs: []
files: [apps/mobile/src/state/packs.ts (new), apps/mobile/src/state/start.ts, apps/mobile/src/services/assemble.ts, apps/mobile/test/packs.test.ts (new), apps/mobile/src/state/hear.ts (new), apps/mobile/test/hear.test.ts (new), apps/server/src/routes/public.ts, apps/server/test/public.test.ts, apps/server/README.md]
verify: npx vitest run --project mobile packs test/hear && npx vitest run --project server public && npm run typecheck
parts: []
---

## Goal
Only the first globe is part of the app. All others and the festivals are packs that have to be loaded. Two things are wrong today. **Guests never get them:** our server asks for a session, although the privacy notice says that the
3D figures come "also without an account" and `docs/COMPLIANCE.md` promises that the guest has the whole game. **And nobody loads them in time:** only a figure that is already on the stage and has no model asks for its pack. So a family
that wakes its second globe stands among eggs, and a repaired model never reaches a phone that has the old one. `docs/ARCHITECTURE.md` section 7 says "download when a globe unlocks": make that true.

## Read first
- `apps/mobile/src/services/assets/packs.ts` (`ensure`, `state`) and `service.ts` (`isBuiltIn`, `manifest`)
- `download()` in `apps/mobile/src/services/assemble.ts`
- `apps/mobile/src/state/start.ts`: `news()`, `quietly()` and the last block with `backstage.openAssets()`
- `/v1/assets/files/:sha256` in `apps/server/src/routes/public.ts`, `shortAddress` in `apps/server/src/http/network.ts`, `docs/legal/en/privacy-notice.md` ("What the phone asks our server for, also without an account")

## What is there already
- `services.assets.ensure(id): Promise<void>`: loads the signed list (kept for six hours), compares, loads only files that are missing or have changed, four at a time, and goes on where it stopped. Built-in packs resolve at once. Safe to
  call again: the same pack is never loaded twice at the same time. Rejects with an `AssetError` (`code`: `space`, `network`, `hash`, `unknownPack`, `signature`, `manifest`) or a `NetError` (`offline`)
- `services.assets.pack(id)`: `{ state: 'missing' | 'loading' | 'ready', progress }`. The pack of a creature is `species.eventId ?? species.realm`. Sizes: 9 to 19 MB for a globe, below 2 MB for a festival
- `usePack(id)` for a ribbon that fills comes with T-040 (`services/use-pack.ts`). It is not needed here
- `Creature.tsx` on the stage asks for the pack of a figure without a model, the album for the chapter that is read (T-040). Both stay: they are the net below this task
- `player.realm` (active), `player.realms[id]`: `{ unlocked, stage }`, `stage` = index of the first stage that is not cleared. `activeEvents(content, clock)`, `nextEvent(content, clock)`: `{ event, days } | null`, both from `@game/core`
- `limiter.take(key, { max, windowS })`. In front of everything `PER_NETWORK` in `apps/server/src/app.ts` allows 3,000 requests a minute per shortened address

## Steps
1. **Server:** the file route needs no session any more. Take away the token and count by address instead: `` limiter.take(`files:${shortAddress(request.ip)}`, { max: 20_000, windowS: 3_600 }) ``, about 140 globes in an hour, because
   whole villages share one address of a mobile network. Everything else stays: only files of the list, `immutable`, no path from outside.
   Reason, for the comment: these files are no secret, everybody can take them out of the app, and without a token the server cannot know who loads what.
2. **Server test** `are files that never change, for everybody who is logged in`: it becomes "for everybody". The request without a token gets 200, the same bytes and the same headers. Add one that the limit answers `slowDown`.
   `apps/server/README.md`, "Downloads": without the header.
3. **App:** `download()` returns the address without `authorization`, for guests and families alike. Remove the code `session` from `AssetError` when nothing uses it any more.
4. **`packsFor(player, content, clock): string[]`** in `state/packs.ts`, pure, every id once, most urgent first:
   1. the active globe, 2. the homes of all friends in `player.creatures` (trades and dream seeds bring friends from anywhere), 3. festivals that are on or begin within three days, 4. all other globes that are awake,
   5. the globe after the active one (`unlockAfter === player.realm`), as soon as its last stage is the current one: it is there in the moment when it wakes up.
5. **`createPackKeeper({ wanted, ensure, now })`** → `{ look(): Promise<void> }`: goes through `wanted()` one after the other. A pack that went well is asked for again after six hours at the earliest, so a repaired model arrives without
   anybody doing anything. **An error ends the round**, only `unknownPack` goes on with the next one: `tidy()` in `packs.ts` throws away a half-loaded pack as soon as another one is complete, and a phone in a tunnel would begin again
   and again. The next `look()` goes on with the same pack, not sooner than after a minute. A `look()` during a round is not a second round, it only makes sure that the list is read again at the end.
6. **`start.ts`**: the first `look()` after `openAssets()`, the next in `news()` (the app comes to the front, the network is back) and when `player.realms` or `player.creatures` of the game store is another object than before or
   `player.day.dayKey` another day. All of it inside `quietly(...)`.
7. Tests: the order with a festival friend from a trade, a globe that wakes up, the last stage; one after the other; offline and back; full phone; nothing twice within six hours, again after them (`ManualTime` in `test/support/time.ts`).

## Easy to get wrong
- No note, no question, no sound: loading is not an event. Whoever wants to see it opens the album. Never write "download" to a child
- Never wait for a pack before a screen opens. The stage shows an egg, `Portrait` draws a stand-in
- `player.creatures` is a new object after every walk (`buddyMeters`): compare the list of ids with the last one before anything is asked for
- The first `look()` must not run before `openAssets()` is done, or everything that is on the phone counts as missing
- The test server of `npm run e2e` has an empty list, so every `ensure` is refused with `unknownPack`. That must stay silent: an error in the console fails every browser test
- `EXPO_PUBLIC_ASSETS_URL` (files from another host) works as before and never sees a token
- There is no way to ask for the kind of network without a new library, so packs also come over a mobile network: once per globe, as much as a few photos. Write this into *Where it stands* if a family complains

## Done when
- [x] A guest with an unlocked second globe has its models: a test with a guest and the real file route, or tried with `npm run dev` after `npm run assets`
- [x] `apps/mobile/test/packs.test.ts` proves the order and the calm of the keeper, the server test the open route with its limit
- [x] The sentence in `docs/ARCHITECTURE.md` section 7 and the privacy notice are true
- [x] `npm run check` is green

## Where it stands
**Works:** the server hands the files to everybody and counts by network (`public.test.ts`, also that neither the name of a file nor a complete address is written down); the app asks without saying who it is; `packsFor` and `createPackKeeper` in
`state/packs.ts` with their tests, connected in `start.ts`.

Tried in the browser with a guest and the real file route (`build/assets` of `npm run assets`): a friend from the second globe brings all 94 files of its home with the next heart-beat, and the guardians of the globes 2, 3, 4 and 6 stood behind
their stories in their own scenery. The egg turns into the figure as soon as its pack is complete.

**Played by a second pair of eyes** (30 December, 05:58, in the browser with the real files): a guest whose second globe has just woken up, and a tunnel after 24 files. Nothing is said and nothing is shown. After the tunnel the app goes on where it stopped: 136 answers for 136
files, nothing is loaded twice, no request says who asks, the list is read once. Behind the story of that globe its guardian stands as itself, and as a shape while it is still in the Mist. The code was read from the first to the last line: no fault found.

**Not tried:** `infra/smoke.mjs`, which asks for its file as a guest now, against a server that is out in the world.

**`npm run check`** on 30 December: every step is green, how and when stands in T-036.

**Seen from outside** (30 December, 04:12, by the second pair of eyes of T-064)
- `hear()` in `apps/mobile/src/state/start.ts`: the topic `state` only sends what waits. But the server says `state` whenever the live line has opened again, so everything that was said on `family` and `approval` while it was closed is lost: a child who joined, a yes of a grown-up. The lists of T-064 load on `state` since
  today; the session should do the same (`refresh()` and `refreshApprovals()`, quietly). Test: `test/state/start.test.ts` or where `hear` is tested, one case for each of the two.
- **Repaired** (04:18): what the app does with a call of the server is in `state/hear.ts` now, with a test for each of the two. `state` loads the family again, and with it the open questions: `refresh()` asks for them when there are any and
  forgets them when there are none. A missed `live` was never lost: every answer to a sync names the version of the festivals.

**Decisions**
- *The keeper is asked with the heart-beat of the app (every 30 seconds in front) instead of watching the player* (step 6 said: when `realms`, `creatures` or the day are another object). With nothing to do it only compares a few names, so it is cheap, no change
  can be forgotten, and an attempt that broke off in the middle of a walk goes on by itself. With events only, the return of the network within the minute after an error would have been ignored, and nobody would have asked again.
- *Four answers count as final and not as an interruption* (step 5 said: only `unknownPack`): `unknownPack`, `signature`, `manifest`, `hash`. They come from what we have published and are the same a minute later. An old app with an old key would otherwise load the
  list (135 KB) every minute. They are asked again after six hours, or when the app starts.
- *The list is read again before every pack*, not only at the end of a round: a new friend is next, and `look()` during a round needs nothing special.
- *Dream seeds that grow count too*: the pot knows already who will come out of it, and that is no moment for an egg.
- *All festivals of the next three days count*, not only the next one (`nextEvent` knows one).
- *Any globe at its last stage brings the next one*, not only the active one: the family may be visiting an older globe on that day.
- *The time since an error or a success is counted without its sign*, because the server may correct the clock of the phone in both directions.
- *`Download` with its headers is gone*, a file has an address and nothing else. `infra/smoke.mjs` loads its file as a guest too.
- *Packs also come over a mobile network*, once per globe: there is no way to ask for the kind of network without a new library.
