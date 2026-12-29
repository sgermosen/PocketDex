---
id: T-024
title: Bring the models of a new globe in time, and give them to guests too
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-29 23:40
by: 2026-12-29-a
needs: []
files: [apps/mobile/src/state/packs.ts (new), apps/mobile/src/state/start.ts, apps/mobile/src/services/assemble.ts, apps/mobile/test/packs.test.ts (new), apps/server/src/routes/public.ts, apps/server/test/public.test.ts, apps/server/README.md]
verify: npx vitest run --project mobile packs && npx vitest run --project server public && npm run typecheck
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
- [ ] A guest with an unlocked second globe has its models: a test with a guest and the real file route, or tried with `npm run dev` after `npm run assets`
- [ ] `apps/mobile/test/packs.test.ts` proves the order and the calm of the keeper, the server test the open route with its limit
- [ ] The sentence in `docs/ARCHITECTURE.md` section 7 and the privacy notice are true
- [ ] `npm run check` is green

## Where it stands
Just started.
