# Architecture

## 1. The system on one page

```
                         build time                                    run time
 packages/content ──┐
   species, globes  │   creature-factory ──► GLB models + thumbnails ──► signed asset packs ─┐
   looks/*.json ────┘   sound-factory ─────► music + effects (m4a) ───► bundled in the app   │
                                                                                             ▼
 ┌────────────────────────────── phone ─────────────────────────────┐      ┌──────────── server ────────────┐
 │ apps/mobile (React Native + Expo, native iOS and Android)         │      │ apps/server (Node + Fastify)   │
 │  screens ─► store ─► @game/core execute() ─► instant result       │      │  sessions, families, devices   │
 │  ViroReact scenes: globe, encounter, AR (ARKit / ARCore), garden  │ HTTPS│  @game/core execute() again    │
 │  @game/globe: placement, slots, walking filter, map meshes        │◄────►│  = the result that counts      │
 │  position NEVER leaves this box                                   │  WSS │  trades, co-op, receipts, live │
 └───────────────────────────────────────────────────────────────────┘      └───────┬───────────────┬────────┘
                                                                                    │ Postgres      │ Apple, Google
                                                            apps/admin (web console)┘               └ receipts, attestation
```

**One rule makes everything else simple:** the only way to change a player is `execute(state, command, ctx)` from
[`packages/core`](../packages/core/src/execute.ts). It is pure and deterministic. The app calls it for an instant, offline
result and queues the command; the server calls the same function on its own copy, and the server's result counts.

## 2. Packages

| Path | Name | Runs on | Responsibility |
|---|---|---|---|
| `packages/core` | `@game/core` | everywhere | Rules, numbers, contracts. No DOM, Node, React or clock |
| `packages/content` | `@game/content` | everywhere | Data: 368 creatures, 8 globes, items, festivals, quests. Toy recipes in `looks/` (build time only) |
| `packages/glb` | `@game/glb` | everywhere | GLB writer, reader, merge, recolour |
| `packages/globe` | `@game/globe` | device | Placement, slots, walkable places, movement filter, map to 3D meshes |
| `packages/i18n` | `@game/i18n` | app, admin | Typed texts. English is the source, Spanish included |
| `packages/creature-factory` | `@game/creature-factory` | build | Toy recipe → rigged, animated GLB + sticker + signed pack |
| `packages/sound-factory` | `@game/sound-factory` | build | Music and effects from code |
| `apps/mobile` | `@game/mobile` | iOS, Android | The game |
| `apps/server` | `@game/server` | Node 22+ | API, WebSocket, jobs |
| `apps/admin` | `@game/admin` | browser | Operations console |

Dependencies point downwards only: apps → globe/i18n → content → core. `core` depends on nothing but `immer`.

## 3. Technology and why

| Area | Choice | Reason |
|---|---|---|
| App | React Native 0.88 + Expo SDK 58, TypeScript | Really native UI, one code base, shares the rules engine with the server, huge long-term community, MIT |
| 3D and AR | ViroReact 3.6 (ARKit, ARCore, own C++ renderer, MIT) | The maintained open-source AR engine for React Native; same scene code for AR and 3D |
| 2D effects | Skia + Reanimated + Gesture Handler | 60-120 fps on the UI thread, shaders for Mist and ribbons |
| Server | Node 22 + Fastify 5 + zod | Same language and same engine as the app |
| Data | PostgreSQL 19; embedded PGlite (the same version) for tests and first run | Transactions and row locks for money and trades; no second database to learn |
| Admin | React + Vite | Internal web tool, not the product |
| Models | Own toy maker (vinyl, knit, ceramic, felt) → standard GLB | 368 original, consistent characters from small text recipes; no artist licences; engine-independent |

Decisions with alternatives: [`docs/adr`](adr). The web target of the app is **only a test harness**: it runs the same screens and the
same C++ 3D engine (compiled to WebAssembly) in headless Chromium, so that every change can be checked without a phone.
Two things no picture of a browser shows, because React Native lays out by habits of its own. A box without a height of its own takes **all the room there is** as soon as something in it may grow (`flexGrow: 1`, `flex: 1`): a question lost its words that way, and the page on which a family puts its globe.
And a row that should wrap **never wraps** when exactly one thing in it may both grow and shrink: with large letters the words beside a switch were left a column of a few letters. All toys are safe from the first (`Layout` in `src/ui/controls/Toy.tsx`); what your own boxes and rows need stands in [ADD_A_SCREEN, 15](guides/ADD_A_SCREEN.md#15-the-flow-in-the-browser).
`e2e/phone-layout.spec.ts` lays every screen out a second time with Yoga, the engine of the phones, and says what comes out in another way.

## 4. The app

```
apps/mobile/
  index.ts, src/App.tsx    providers, fonts, splash
  src/config.ts            build-time settings (EXPO_PUBLIC_*)
  src/contracts/           what the parts promise each other: screens, services, stores, stage, legal texts
  src/state/               stores: game (engine + queue), device (place, settings), session, world (walking), party, payments
  src/services/            one folder per native capability, each with an interface, a native and a harness version
  src/stage/               the one persistent 3D view and its scenes; the AR view
  src/stage/flat/          the globe as a flat picture, for phones without the 3D view
  src/ui/                  design system: colours, type, buttons, sheets, icons
  src/fx/                  confetti, hearts, Mist, ribbons, and what answers to an event of the game by itself
  src/nav/                 tiny screen stack (typed routes)
  src/meet/, src/games/    what several features need: a creature on its stage, the soothing games
  src/features/<name>/     one folder per feature: screens + parts; features never import each other, only the folders above
  src/debug/               harness controls, hidden in production builds
```

- **One stage.** A single Viro view stays mounted behind the UI. Features ask for a scene (`useStage`), the UI floats above it.
  The real room (AR, `stage/ar/`) is a second engine that **takes the place** of the stage while it is open; two at the same time would melt a
  phone and share one clock. The curtain closes, the first engine goes, 250 ms nothing, the second one comes. The pause is needed: an engine that
  goes throws all built materials away, also those of the one after it. The wish of the screen stays all the time, and the director goes on
  without frames, so that no curtain stays shut, but never while the app is in the background: iOS ends an app that draws there. What may open
  it and what is asked before: only `stage/ar/entrance.ts`. Screens use `useRealRoom`.
- **The engine never gets a file that lies inside of the Android package**, only an address that begins with `file://`
  (`stage/files/unpack.ts`). It copies a packed file to one fixed place each time while other threads read it, and two equal tulips in one
  moment end the app. Models go through `<Model>`, which takes care of that; no other place may use `Viro3DObject`.
- **On a phone all sets share one light from all sides** (`stage/look/StudioLight.tsx`), and the next one waits until the engine has drawn with the last one. The engine of
  Android frees the picture of a light as soon as another one is loaded, also when its drawing thread has not taken it yet, and then the app is gone (T-325).
- **What shines is never transparent.** Halos, beams and rings are pictures that are black around their shape and are added to what is behind them
  (`spriteMaterial(…, 'shine')`). Android multiplies the colours of a transparent picture before the engine does it, and soft light gets thin and
  dark. What covers (`'cover'`) may be transparent and needs a hard edge.
- **One class of the engine is repaired when the Android app is built** (`apps/mobile/plugins/repair-engine.gradle`): it handed the colours of
  particles over 255 times too bright. A new version of react-viro stops the build until somebody has looked whether the repair is still needed.
- **The library for sound is repaired when the Android app is built** (`apps/mobile/plugins/repair-sound.gradle`): it opened a media session for every
  player, and so the buttons of the headphones obeyed the game and not the podcast of the family. Now no player has one. Another version of expo-audio stops the build
- **The iPhone app takes a cure of the engine when it starts** (`apps/mobile/plugins/repair-engine.ts`). Without it, whatever is put *between* others below one `ViroNode` is not drawn until that node changes by itself, and the app may stop:
  React Native keeps it waiting. The engine takes this cure only when the camera room opens.
- **Two small things of Android are our own Kotlin** (`apps/mobile/modules`, Expo links that folder by itself). `hidden-window` hides the window while the
  code of a globe is in it. It goes on before the code is drawn, and off only when the app is in front again and has drawn the page without it
  (`nav/hidden.ts`): while an app goes away Android draws nothing new, but takes the picture for its list of open apps.
  `motion` feels the pushes of the ground (25 a second, for phones without a step counter) and how the phone is held (20 a second), on a thread of its own, so that a
  phone that is busy drawing loses no step. It needs no permission. `services/phone/motion.ts` is the only door to it and takes `expo-sensors` where it is missing: on
  iPhones, and when Android does not switch a sensor on.
- **Services** are the only code that touches sensors, storage, network, store or audio. Every service has a fake, chosen by
  `EXPO_PUBLIC_HARNESS=1`, so that tests can walk, pay and pass attestation without hardware.
- **Offline first.** The engine runs locally; commands wait in a queue (SQLite) and are sent in batches. The server answers with
  the new revision, or with a corrected state when something did not match.

## 5. Movement and places (all on the device)

1. The grown-up places the globe. The phone downloads the region pack (zoom 12 tile: 95 km² at the equator, 43 in Munich, 24 in Oslo) and keeps it.
2. `@game/globe` cuts the map around the centre, lists cells every 70 m and gives each cell a **slot** number with a permutation that
   depends on the family's **salt**. Only numbers without geography ever reach the engine.
3. `wildAt(seed of the day, slot, window, ring)` says who waits there. The server owns the seed, so it can verify "slot 812 in this
   half hour is a rare Quiltimoth" without knowing where slot 812 is.
4. Other phones of the family receive centre, radius and salt by QR code from phone to phone, never through the server.
5. The walking filter turns GPS fixes or steps + compass into accepted metres → `walk` commands.

**What works in the pocket.** With the screen off, or with another app in front, only the step counter of the phone counts. It is a chip of its own, needs next to nothing, and hands its steps over when the game is open again.

| What | In front | In the background |
|---|---|---|
| Step counter (`services/phone/steps.ts`) | while the way *Steps* is on | the chip goes on counting, our code sleeps |
| Pushes of the ground, for phones without that chip (`motion.ts`) | the same | off, so steps in the pocket are lost there |
| Compass (`compass.ts`) | while somebody walks | off: our Kotlin module stops the sensor, and `compass.ts` its listener |
| Position (`location.ts`) | while the *Live map* is on | off: Android stops it with the page (`expo-location`), and we ask an iPhone for "while using" only. No build has the permission for the background |
| World: a look at the surroundings every second, metres every 5 s (`state/world/store.ts`) | always | `pause()` writes down the last metres and ends the timer |
| Playing time, news, sync, live settings (`state/start.ts`) | every 15 s to some minutes | `game.beat(true)` and one last sync when the app leaves, then nothing |
| 3D picture, curtain, meter of the quality (`stage/`) | every picture of the screen | the engine is paused, and `keepGoing` moves nothing |
| Battery, daylight, old pictures (`battery.ts`, `dusk.ts`, `leftovers.ts`) | once a minute or less | nothing: they are timers of JavaScript |
| The screen stays bright (`useSignsOfLife`, `nav/bright.ts`) | while somebody plays or walks | listeners only, no timer |

No timer of ours runs in the background, also where nothing stops it by name: React Native for Android halts them all together with the page, and an iPhone puts the whole app to sleep after some seconds.
Whoever adds a sensor or a timer that is not one of JavaScript adds a line here and stops it by itself.

## 6. Server

- **Layers:** `routes/` (HTTP, validation) → `services/` (use cases, transactions) → `db/` (SQL). No ORM. SQL is written once and runs
  on PostgreSQL and PGlite.
- **Player state** is one JSONB document per player with a revision number, plus tables that need queries or guarantees: families,
  members, sessions, devices, orders, ledger, trades, gifts, friends, approvals, audit, metrics per day and week.
- **Sync:** `POST /v1/player/sync` locks the player row, replays the commands with the server clock, writes state, ledger and metrics in
  one transaction. Command ids make retries harmless.
- **Realtime:** `/v1/ws` for family parties, picture messages and Cheer-Offs. The match runs on the server. Tables live only in the memory of
  one process. How it works: "The open line" in [`apps/server/README.md`](../apps/server/README.md#the-open-line).
- **Jobs:** seeds of the day, expiries, inactivity deletion, risk scoring, metrics.
- **Scaling:** stateless processes behind a load balancer. Only the open lines all go to the first healthy one (`infra/caddy/Caddyfile`), because
  whoever plays together has to meet in the same process; a line that no table needs begins anew after ten minutes, so a family finds together
  again after a change. Notifications travel over Postgres `LISTEN/NOTIFY`. Tens of thousands of daily families fit on small machines
  because the phone does the heavy work.

## 7. Asset pipeline

`npm run assets` reads `packages/content/looks/**.json` and writes, only for changed recipes (content hash cache):

| Output | Use |
|---|---|
| `<id>.glb` | Rigged model with named clips `idle, happy, misted, trick, walk, sleep, talk, wave` and face states |
| `<id>.webp` | Album sticker, 512 px, transparent |
| `<id>.mist.webp` | Silhouette for creatures not met yet |
| `manifest.json` + signature | Packs `core`, one per globe, one per festival; SHA-256 per file; Ed25519 signature |

`npm run assets:cosmetics` (the first part of `npm run assets`, `tools/cosmetic-pictures.ts`) puts every hat, outfit, backpack and lantern into the same studio and writes
`build/assets/cosmetics/<id>.webp`, 256 px. The app builds these things out of code (`apps/mobile/src/stage/keeper`), so they have no recipe and are in no pack: their pictures always ship inside the app.
Ribbons, footprints and glass are effects. They are drawn from their colours by `apps/mobile/src/ui/icons/cosmetics.ts`, which also stands in for every picture that is not there.

Globe 1 and the core pack ship inside the app. All others come by themselves before they are needed (`apps/mobile/src/state/packs.ts`), for guests too:
the next globe while the last stage of the one before is open, a festival three days before it begins, the homes of all friends at once. Every file is
verified before use. A pack that is on the phone is compared with the list every six hours, so a repaired model arrives without an update of the app.

## 8. Environments

| Name | Start with | Payments | Attestation | Data |
|---|---|---|---|---|
| dev | `npm run dev` | sandbox | dev proof | embedded, `.data/` |
| test | `npm test`, `npm run e2e` | sandbox | dev proof | in memory; the tests of the server after every push also in a real PostgreSQL (job `database` in `.github/workflows/ci.yml`) |
| staging | `sh infra/setup.sh staging`, then `sh infra/stack.sh staging up -d --build --wait` | sandbox or store sandbox | monitor | PostgreSQL |
| production | see [`DEPLOYMENT.md`](DEPLOYMENT.md) | Apple, Google | enforced | PostgreSQL with backups |

The server refuses to start in production mode with a dev secret, the sandbox payment provider or dev attestation.

## 9. Quality gates

`npm run check` = types + lint + unit tests + recipes + content check + backlog. The unit tests also follow every link, command and path in the
documents (`node tools/documents.mjs`). `npm run e2e` = the real app in the harness against a real server.
`npm run simulate` = a few hundred model families for 60 days against the balance targets. `.github/workflows/native.yml` builds both apps on
the main branch, and on others when the message of the commit says `[native]`. It starts them, opens an invitation and waits for the question for a grown-up, and `tools/native-privacy.mjs` reads in the finished packages what the stores will
read: permissions, hardware, versions, memory pages, texts, privacy manifest, trackers. What is allowed stands with its reason in `apps/mobile/privacy-rules.json`. What only a hand with a
phone can find out: [the sheet](../apps/mobile/README.md#the-sheet). A change is done when all are green and the matching document is updated.

### Fast enough

*Weak* is Android 8 to 10 with 3 GB of memory, sold about 2019. *Middle* is three years old. These numbers were set before any real phone was measured
([T-105](../tasks/T-105-run-smoothly-on-a-cheap-phone.md)): the first measurement may correct them, with its reason beside them.

| What | Weak | Middle | Who says it |
|---|---|---|---|
| From the touch on the sign of the app to the first button that answers | 5 s | 3 s | V8 of [the sheet](../apps/mobile/README.md#the-sheet) |
| Slowest tenth of the frames: globe, encounter, garden, Cheer-Off | 40 ms | 20 ms | the page *Speed* |
| Longest moment without an answer to a finger, while a scene opens | 300 ms | 150 ms | the page *Speed*, `stuck` |
| A scene opens (curtain) | 4 s | 2 s | the page *Speed*, `opens` |
| Ten minutes of globe on a warm day: the level falls at most | one step | not at all | the page *Speed*, before and afterwards |
| Battery for an outing of 25 minutes | 10 % | 7 % | H2 of the sheet |
| Download from the store / pack of one globe | 120 MB / 20 MB | the same | `native.yml` stops above it / the last line of the creature factory, which stops nobody |

The page *Speed* belongs to the gallery and shows its numbers to nobody but the person who holds the phone. The game itself measures too (`stage/quality.ts`): it finds one of three levels, looks again every three minutes and then only goes down, and remembers
the level on the phone until the next version. Saving power, by our own switch or by the phone, means the level `low`. No number of it ever reaches us.
