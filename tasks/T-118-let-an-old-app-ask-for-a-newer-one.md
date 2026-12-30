---
id: T-118
title: Let an old app say kindly that a newer one is waiting, before the first version goes out
phase: 2
tier: sonnet
size: L
area: app
status: open
needs: [T-066, T-070, T-086]
files: [packages/core/src/version.ts (new), packages/core/src/index.ts, packages/core/src/api.ts, packages/core/src/content-types.ts, packages/core/test/version.test.ts (new), packages/core/test/strange-input.test.ts, packages/content/src/live-check.ts (new), packages/content/test/live-check.test.ts (new), apps/server/src/http/errors.ts, apps/server/src/http/route.ts, apps/server/src/app.ts, apps/server/src/services/live-schema.ts (new), apps/server/test/http/versions.test.ts (new), apps/server/test/old-apps/* (new), apps/mobile/src/contracts/state.ts, apps/mobile/src/state/game/store.ts, apps/mobile/src/state/game/age.ts (new), apps/mobile/src/nav/newer.ts (new), apps/mobile/src/features/parents/ParentsScreen.tsx (new), apps/mobile/test/game-sync.test.ts, apps/admin/src/pages/live/live.tsx, apps/admin/src/pages/live/versions.tsx (new), apps/admin/src/live/diff.ts, packages/i18n/src/en/shell.ts, packages/i18n/src/es/shell.ts, e2e/newer.spec.ts (new), brand.json, apps/mobile/src/config.ts, .github/workflows/release.yml, docs/ARCHITECTURE.md, docs/DEPLOYMENT.md]
verify: npx vitest run --project core version strange && npx vitest run --project server versions && npx vitest run --project mobile game-sync && npm run e2e -- newer
parts: []
---

## Goal
Every few weeks our server gets new creatures, rules and commands, but a family may keep its app for a year. Today nobody would notice: the server does not look at the version, the app does not know that it is old, and a friend from a globe that this app has never heard of lands in its album. The answer to that must be **in the very first version that strangers install**, because nobody can teach it to an app that is out already.

## Read first
- `apps/mobile/src/state/game/store.ts`: `talk`, `take`, `settle`, `takeLive`, `refreshLive`; `state/start.ts`: `news` (live settings at the start and once an hour)
- `LiveConfig`, `DEFAULT_LIVE` in `packages/core/src/content-types.ts`; `apps/server/src/services/live.ts`; `openSession` in `apps/server/src/http/route.ts`
- `migrate` in `packages/core/src/player.ts`; `examples()` in `packages/core/test/strange-input.test.ts`

## What is there already
- Every request carries `x-game-client: ios/1.2.0` (`HEADERS.client`, `services/assemble.ts`). The server only reads the word before the slash
- `GET /v1/live` needs no session, so guests ask as well. The answer is `content.live` and is kept with the saved game, so it is known without a network, too
- `LiveStore.use` fills fields that an older saved configuration does not have with `DEFAULT_LIVE`
- The rules survive an unknown creature (`speciesById.get(id)?.…`), the screens were never tried with one. `migrate` runs on the **own** save, not on what the server sends
- Moves wait on a phone as long as they have to: the server believes the time since it last heard from this player (`services/guard.ts`). Only the seeds of the map end after nine days (`limits.seedDays`). Then nobody waits on the map any more, and only those come who come along on a walk
- Everybody on a list of the content has their own dice (`Rng.choose`). So a new, rarer or resting creature only changes the places where it stands itself, and an older app meets nearly everybody whom the server meets. Friends of a walk without a network that are the same on both sides: 26 of 32 after a creature has become rarer, 29 of 32 when one rests. Numbers of a meeting
  (mist, light, charms) that an update changes still differ, and then the server counts
- `whileSuspended: true` marks the routes that work for a paused family: own data, deletion, log out
- `openOutside(url)` (T-066) asks for a grown-up and opens a page. `ask`, `tell` in `ui/surfaces/Dialog.tsx`
- **Hole:** `release.yml` never sets `APP_VERSION`, so every release is called like `version` in `apps/mobile/package.json`, and the stores refuse the same number twice

## The design
| State | How the phone knows | What people see |
|---|---|---|
| **A newer one is there** | own version < `live.apps[platform].newest` | One quiet row in the grown-ups' room, *"Version 1.3 is in the store"*. No dot, no number, nothing for children |
| **This one is too old** | own version < `oldest`; or the server answers `outdated`; or the server sends a player with a higher `schema` or with an id that this content does not know | The game **goes on** as without a network. Once per start Wick says it, and the row stands first in the grown-ups' room |

Nobody is thrown out of a walk: a child in the park cannot install anything. Guests only ever see the first state.

## Steps
1. **`version.ts`** in core: `compareVersions('1.10.0', '1.9.2') > 0`, `clientOf(header): { platform, version } | null`. Three numbers, anything else counts as the newest (test builds are called `0.0.0`: they are never too old, write that into the test).
2. **`LiveConfig.apps`**: `Partial<Record<DevicePlatform, { newest: string; oldest: string }>>`, `{}` in `DEFAULT_LIVE`. `liveSchema` and `checkLive` (T-086): real versions, `oldest` ≤ `newest`, and a **warning** when `oldest` grows: *"Phones with an older version stop saving to our server. Is the new one in both stores for two weeks?"*. `describeChanges` in `apps/admin/src/live/diff.ts` names it.
3. **Server.** Error `outdated` (426) in `API_ERROR_CODES` and `TABLE`. `createRouter` gets `live`; in `openSession` a signed request of an app below `oldest` is refused, except where `whileSuspended` is set: rights do not depend on a version.
4. **App.** Pure in `state/game/age.ts`: `foreign(content, state): boolean` (schema, creatures, seeds, realms, items, cosmetics, quests) and `ageOf(version, platform, live, foreign): 'fresh' | 'newer' | 'old'`. `take` and `settle` look at the state **before** they put it into the store; is it foreign, everything here stays as it is, `sync` becomes `'outdated'`, and nothing is sent any more until the app starts again. The queue stays saved. `GameStore['sync']` gets this value.
5. **`nav/newer.ts`**: with `'old'` once per start, on the title or at home, never during an outing or an encounter: *"There is a newer Mirabrilla in the store. You can go on playing: everything you find is kept on this phone. Show this to somebody big."* Buttons *Go on playing* (the big one) and *To the store* → `openOutside`. A row in `ParentsScreen` as in the table. The address comes from `brand.json` (`ios.storeUrl`, `android.storeUrl`, both empty until T-003); without an address there is no button.
6. **Console**: tab *Versions* on the page Live: two numbers per platform, for editors.
7. **Requests of old apps stay readable.** `apps/server/test/old-apps/<version>.json`: one example of every command (from `examples()`, exported) and of every body that the app sends, frozen with each release by `npm run old-apps -- 1.0.0`. The test parses all files with the schemas of today: a renamed field, a new field that is not optional or a removed command turns it red. Files older than 90 days after a newer release may go.
8. **Version of the app** in one place, `apps/mobile/package.json`. `release.yml` in mode `send` refuses a number that a tag `app-v*` has already, and sets this tag at the end.
9. **ARCHITECTURE** (a paragraph "Old apps") and **DEPLOYMENT 4**: first the server, then the app; the server understands apps for 90 days; when `newest` is changed (the new version really is in both stores) and when `oldest` (rarely, two weeks later).

## Easy to get wrong
- **The number of a family quest is not its name.** `familyQuest` in `packages/core/src/quests.ts` is `pool[number % pool.length]`. After a release with one more family quest the same number means another one, so on Monday an old app shows quest A until the answer of the server brings quest B, and the metres of that first minute were counted for A (seen by 2026-12-30-a). What the server says wins, that is right.
  Decide here whether new family quests may only be added at the end of the list **and** the pool keeps its old length for running numbers, or whether the server sends the id together with the number
- `outdated` is not an error of the network: no "try again" every five minutes, the battery would pay for it
- After the update the waiting moves are sent as usual (`rev` and queue are still there). Test it: old app, 20 moves, `outdated`, a new store on the same saved game, everything is on the server
- `newest` changes minutes after the store says "released", but not every phone sees the version at once: the row says *is in the store*, never *you must*
- No countdown and no blame, and no number of days: nothing that a child finds is lost. But the map of an app that gets no answer is empty after nine days. So an answer `outdated` brings the seeds of the coming days as well, or the page says it to the grown-ups
- A gift from a friend with a newer app is such an unknown id. It must not disappear: it waits on the server
- Everything in the live settings is public. A version is no secret

## Done when
- [x] The five ways into "too old" (number, 426, schema, unknown friend, unknown globe) each have a test, and in none of them a move or a friend gets lost
- [ ] e2e with `g.stores.game.setState`: notice at the title, not during an outing; the row in the grown-ups' room; a guest child sees nothing but the notice. Pictures looked at in both languages
- [x] Rename a field of a command by hand: the test of step 7 turns red. Undo it
- [ ] `npm run check` is green

**Seen from outside** (2026-12-30-a, 08:08 UTC, review of the rules). An older app and a newer server meet somebody else less often since today: everybody on a list of the content has own dice (`Rng.order`, `Rng.choose`), so one resting creature changes 5 % of the meetings and no longer 43 %. What is left: with other content on the server, 26 of 32 friends of a walk
without network arrive (a rarer creature) or 29 of 32 (a resting one). `purify.start` can carry the species that the phone showed, and the server lets it come when it could come there. And `npm run content:check -- --freeze` writes down the ids of a release (`packages/content/src/released-ids.json`), so that nobody renames one.

**Seen from outside** (2026-12-29-a, 14:47 UTC, from the second look at the festival, read in the code and not played): an older app shows an offer of the operators whose thing it does not know (`packages/core/src/rules/shop.ts`, `shopBuy`, and `apps/mobile/src/features/shop/shelves.ts`). The rules refuse the purchase, no button is lost, but the child gets a no.
Leave such an offer out of the shelf, and say nothing about it.

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**The very next step:** the pictures of `e2e/newer.spec.ts`. [The journal](../docs/journal/2026-12-29-a.md#an-answer-from-before-the-history-was-rewritten) has the command that brings them into `.shots/newer/` (31 of them, both languages, phone, small and tablet; nobody has looked at them yet). One of its tests was red in that run, `newer.spec.ts:57`: it wants to hear *Version 1.3.0 is in the app store. The one on this phone works as well.* and hears *A newer version. 1.3.0 is in the app store. This one works as well.* Then the paragraph "Old apps" in `docs/ARCHITECTURE.md` (decision 25 below is its text), the letters about the release (steps 8 and 9), the two new tasks that *Missing* names, and the second pair of eyes. After it T-144, then T-163.

Begun 30 December, 16:00 UTC. T-086 had built `live-check.ts` and `live-schema.ts` already, so nothing in them is "new".

**Works:** `packages/core/src/version.ts` (compare, `isOlder`, `clientOf`). `LiveConfig.apps` with form, check, merging and wording in the console, and the tab *Versions* there (played through, pictures looked at), each with tests. **The server** (step 3): `services/old-apps.ts` refuses with `outdated` (426) and sends the seeds of the coming days with it, `fromOldApps: true` marks the routes that stay open,
`apps/server/test/http/versions.test.ts` asks every route of the phone.
**The game of the app** (step 4): `state/game/age.ts` (`foreign`, `isTooOld`, `newerThan`), and in `store.ts` the flag `refusesUs`: everything waits on the phone, nothing is sent by itself, `sync` is `outdated`. `apps/mobile/test/game-sync-too-old.test.ts` plays the ways into it with a phone that really lacks the newest globe.
**Payments** (`state/payments.ts`): what was paid is handed in by an app that is too old as well, and such an app sells nothing new.
**What people see** (step 5): `nav/newer.ts` (when Wick may speak, without React) and `nav/NewerNotice.tsx`, `features/parents/Version.tsx` (the card *too old* and the quiet row), `config.storePages` out of `brand.json`, the texts in both languages, `apps/mobile/test/ui/newer.test.ts`.
**What an old app cannot know** (both letters): `createContent` leaves out an offer with a thing that this app does not know, festivals of the operators lose tasks of an unknown kind, a goal of an unknown kind waits instead of stopping every command, and somebody with a hair colour of a later version is drawn with what is there. `packages/core/test/strange-news.test.ts` gives every example command to a player who is full of such things.
**Requests of old apps** (step 7): `apps/server/test/old-apps/today.ts` has an example of everything that the app says (routes, bodies, queries, commands, open line, proofs, a signed request), `old-apps.test.ts` asks the forms of the server about it and about every version that is kept, and turns red when a new field has no example. `npm run old-apps -- --freeze` keeps a version, `-- --frozen` is for the release (`tools/old-apps.ts`).
**Missing:** the pictures of `e2e/newer.spec.ts` (all three tests pass at GitHub since 17:06, nobody has looked at the pictures yet); the documents and the letters about the release (8, 9); two tasks of their own (playing with an old app by the creatures it knows, answers that old apps can read).
**Next:** look at every picture in `.shots/newer/`, then the paragraph "Old apps" in `docs/ARCHITECTURE.md`, then the letters.

Decisions so far, each with its reason:
1. `isOlder(version, limit)` is false when one of the two cannot be read. "Anything else counts as the newest" alone would make a wrong word in `oldest` lock out every phone.
2. `checkLive` got a fourth argument, the published settings. Without them nobody can say that `oldest` *grows*. T-144 wants the same argument and has been told.
3. `apps` is a duty in the form of the server. A console that was opened before the update does not send it, and swallowing that would take the numbers away for everybody: it is refused, and the page has to be loaded again. A draft that such a tab has kept gets the new field when it is read (`draft-context.tsx`), otherwise the page would stay white.
4. The console shows the two stores only. The form also takes `web`, because that is a platform in core, but nobody installs the game of the browser from a store.
5. Nothing refuses an `oldest` above the number that was the newest until now. The warning with its tick asks "in both stores for two weeks?", and a mistake is repaired by putting the number back: so a phone that was told "too old" has to recover by itself when the number is right again.
6. **"Foreign" is only what this app cannot play with:** a newer `schema`, the globe that is placed, a friend, and somebody who grows in a pot. Not items, looks, quests or a globe that is asleep, as step 4 says. Three reasons: the server puts every new globe (asleep) into every player at once (`Players.open`), and new quests within a day, so every app would be "too old" on the morning after a release;
   the rules keep unknown things under their name since then (`Engine.grant(…, earned)`: "an update brings it to light"), so an app would call its own festival present foreign; and the bag, the board and the jar skip what they do not know.
7. **What stays open for an app that is too old:** what protects a child (its rules, ending a friendship, leaving a trade) and what is paid already (list, cancel, wait, confirm: Google gives the money back after three days when nobody confirms). Everything else is refused, also every route that somebody adds later: a door that was forgotten is closed, and a test compares the list with all routes of the phone.
8. Register, log in and pair are refused before anything is made, so no code of the family is used up. No right gets lost with that: an account can be deleted with nothing but a letter (`/v1/auth/leave-link`).
9. The seeds in the answer 426 go by the day in Greenwich, from yesterday to nine days ahead. So nothing has to be looked up about the player, and every time zone is in it.
10. A pause (`suspended`) is said before `outdated`. The open line (`/v1/ws`) is not checked, it carries no version. And a version is a courtesy, never a lock: whoever writes another number into the header only harms themselves. Nothing about versions goes into the log, because the stores show how many phones use which one.
11. **An app that is too old asks the server for a reason, never by a clock** (`Game.ask()`): it comes to the front, the network is back, a grown-up has changed the rules, new live settings were called out, or somebody waits for an answer (sign out, a gift). One empty letter each, never with a move in it. Step 4 says "until the app starts again", but a phone keeps an app in its memory for weeks:
    then neither the seeds nor a limit that was put back would ever arrive.
12. **The answer 426 carries `alone: { seeds, safety }`.** The rules of a grown-up are the second thing a phone cannot do without: the page of the grown-up says "saved", so the globe has to get smaller on the phone of the child as well, whatever app is on it. Not in the list of the task, but otherwise a promise about safety would be false for weeks.
13. **What waits belongs to the globe where it was played** (`CommandQueue.startOn`). With a globe that the app does not know, the phone goes on on its own one, and after the update the server would have looked for those friends on the new globe: four of five were lost in the test. Now the first word is "back to this globe". It is right for two devices of one child in general, so it is no special case.
    Only when somebody has walked or met somebody: a new day alone calls nobody back.
14. Whoever only passes by, follows a trail or lies in the seed box and is not known here is left out of the copy of the phone (`withoutStrangers`), and the server keeps them. So a saved game knows which version has written it, and a newer app asks for the whole player once (`SavedGame.app`). Otherwise they would stay away after the update, too.
15. **Money of an app that is too old.** What was paid goes to the server at once although the letter before it is refused (Google gives the money back after three days when nobody confirms), and it is in the game after the update. And nothing new is sold as long as `sync` is `outdated`, which is said before a grown-up is asked: a family pays only for what this app can show.
16. **Wick speaks only at home, after five quiet seconds.** Step 5 says "on the title or at home", but whoever has played begins at home and never sees a title. After five seconds the picture of the start has gone, and a child who wants to go out is out of the door. Never on a walk, in a meeting, over a sheet or a question, with the globe on the table or the phone in a pocket.
    The welcome needs nothing: a guest is never too old, and a login says it by itself.
17. **Wick says nothing** when the operators have not written down a newer version for this store (during a review "it is in the store" would be a lie; the room of the grown-ups says "this phone needs a newer one" instead), and nothing more about a version that a grown-up has read about in their room (`newer.read` on the phone): some old phones never get a newer app, and Wick would say it at every start for ever. The next release begins anew.
18. The texts say "app store", because the game has a family store of its own. A grown-up who plays does not read "show this to your grown-up". The version is written as the store writes it (1.3.0).
19. In the room of the grown-ups the card *too old* stands before "sign in again", because signing in needs the newer app as well. It has a button, the quiet row is one line at the end. The report says "the numbers come with the newer Mirabrilla" and has no "try again", which would never help.
20. `ageOf` with three answers became two questions, `isTooOld` and `newerThan`: nobody needed all three at once. An app that is out keeps the address of its store for ever, so `brand.json` has to be filled in **before** the first version goes out (T-003, and the release refuses an empty one: letter in T-173).
21. `common.network.update` ("Please update to go on") is gone. Nobody used it, and it says the opposite of what the game does.
22. An offer with something that this app does not know is left out in `createContent`: one place for the stall, the wardrobe, the family store and the rules. `allOffersById` still knows it, because what somebody has paid is always delivered.
23. **One goal of an unknown kind had stopped every command** (24 of 59 examples in the test: walk, meet, feed, buy …), because `caresAbout` threw and `execute` turns that into a silent "unknown". Now such a goal waits. The copy of the phone and festivals of the operators leave such tasks out, their presents stay under their names.
24. Whoever has a newer app wears here what can be drawn here (`drawable`). One unknown hair colour had broken every page on which this person stands.
25. **The rule for everybody who changes the game later** (belongs into ARCHITECTURE): new ids, kinds of goals and presents and parts of a look are left out by an old app on its own. Everything else (an element, an age band, a way of walking, a phase of a meeting, another meaning of a field) needs a higher `SCHEMA_VERSION`, and that makes every app that is out too old on the day on which the server gets it.
    So: an optional field if possible, otherwise only when the new app has been in both stores for two weeks. And never put an older server in front of players who have the newer schema already.
26. The frozen requests stand next to the tests of the server, because its schemas are the ones that say no. Every body with everything that the app can send, and once more with as little as it may send. Nothing is frozen before strangers get a version: until then a renamed field hurts nobody.
27. `npm run old-apps -- --freeze` and `-- --frozen` instead of `npm run old-apps -- 1.0.0`: the number stands in `apps/mobile/package.json` and nowhere else, and the words are the ones of `npm run content:check`. A version that is kept is never written over, because people have it.
28. **More than the task asks for:** the routes that the app calls, the messages of the open line, the proofs and the signature are kept as well. Another name of a header or another way to sign would lock out every app at once, and the usual tests would stay green, because both sides use the same function.
29. The number of days (90) alone lets no file go: first `oldest` has to stand above that version, otherwise its app gets a "no" that it does not understand instead of the friendly one. `npm run old-apps` says so.

**Seen from outside** (2026-12-29-a, 16:50 UTC, from T-106): `npm run typecheck -- tools` was red since `GameDeps.app` and `HearDeps.ask` exist. Repaired at 16:57 in `tools/load/phone.ts` and `tools/test/wrong-clock.test.ts`.
