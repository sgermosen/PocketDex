# Master plan

One page to understand the project, then one section per part with a link to the detail. How far we are is counted by `npm run status`;
[section 9](#9-status) is a copy of it. Phase 1 is nearly finished, and phase 2 has begun beside it.

## 1. What we are making and for whom

**Mirabrilla** is a native walking game with augmented reality for families: a child of 5 to 12 **and** the grown-up who holds the
other hand. They explore their own neighbourhood (never more than 2 km around home), meet **368 original creatures** born from small
family moments, notice how each one feels, clear the Mist around it and make a friend.

| Promise | How we keep it |
|---|---|
| To the child: "They need *you*" | Eight feelings, twelve charms, ribbons, Glow-Ups, a garden full of friends |
| To the grown-up: "This is about us" | Every creature is a joke or a memory from the grown-up side of family life, plus one good question to talk about |
| To the family: "We went outside, and it was our idea" | Metres are the engine of everything; the outing has a beginning, a sunset and a campfire |
| To the regulator and the worried parent | No ads, no paid luck, no countdown, no streak, no stranger, no position on any server |

**Success is not screen time.** The numbers we steer by are outings with a grown-up, metres per screen minute, and the share of outings that
end at the campfire ([ENGAGEMENT.md](ENGAGEMENT.md)).

## 2. The idea in five systems

1. **Globes (worlds).** Eight different worlds are laid over the same streets, one active at a time. Each has 12 stages, 40 creatures, a guardian,
   a legend, its own rule, music and look. New ones are added as data.
2. **Encounter.** Feel → soothe → ribbon → true colours. No throwing, no luck; the weakness is what it *needs*.
3. **Friendship.** Hearts, levels, Glow-Up (evolution: 56 families with two, 60 with one, 80 creatures with none), garden, buddy.
4. **Together.** Handshake, duet ribbon, family quests, family Cheer-Offs on up to four phones, gifts, trades with a grown-up's yes.
5. **The year.** Twelve festivals with 48 creatures that only come then, and come back every year.

Rules: [GAME_DESIGN.md](GAME_DESIGN.md) · Story and words: [STORY_BIBLE.md](STORY_BIBLE.md)

## 3. Walk, or pay a little

The best things are found on foot. For rainy weeks, illness or little time there is a *Cloud Ride*: at most two a day, one a week free, a real
price in the parents' area, no advantage in strength. It can be switched off without a release (`sellShortcuts`), because the law on
"pay to progress" for minors is moving. Everything else for money is looks. Buttons and thread are earned and never sold.

## 4. Technology

| Part | Choice | Why it lasts |
|---|---|---|
| App | React Native + Expo, TypeScript | Native on both systems, one code base, the largest hiring pool of its kind, MIT |
| 3D and AR | ViroReact: ARKit and ARCore, own C++ renderer, MIT | The same scene runs in 3D and in the real room |
| Rules | One pure TypeScript engine, used by app **and** server | Instant and offline for the player, authoritative for the economy |
| Server | Node + Fastify + PostgreSQL | Same language, boring on purpose, runs in one container |
| Models, music | Made by code from small text recipes | 368 consistent creatures, no licences, any agent can add one |
| Admin | React web console | Internal tool for operations |

Why not Unity, Flutter, C# or a web app: [adr/](adr). Structure: [ARCHITECTURE.md](ARCHITECTURE.md).

## 5. Protection

Server-side truth for every coin, creature and purchase; signed requests; genuine-app proof from Apple and Google; receipts checked with the
stores; append-only ledger; trades in one transaction; roles, one-time codes and four eyes in the admin console. Children's data is protected by
not having it. People who fake their GPS are ignored on purpose. Details: [SECURITY.md](SECURITY.md), law: [COMPLIANCE.md](COMPLIANCE.md).
What of this is not built yet stands in [`tasks/`](../tasks/README.md): four eyes for large gifts (T-085).

## 6. How the work is organised

- **Contracts first.** [`packages/core`](../packages/core/src) fixes ids, state, commands, routes and content shapes. The app's inner contracts are in
  [`apps/mobile/src/contracts`](../apps/mobile/src/contracts). Many people or agents can work in parallel without waiting.
- **Data, not code.** Creatures, globes, items, quests and festivals are data with a checker. A small model can add a creature safely.
- **Everything runs without accounts.** `npm run dev` starts server, console and app harness with sandbox payments and a synthetic map.
- **Every change is proven** by `npm run check` and `npm run e2e`, a change of the balance by `npm run simulate`; the native apps are built in CI.
- **Backlog by difficulty.** [`tasks/`](../tasks/README.md): `local` (small local model), `haiku`, `sonnet`, `opus`, `human`.
- **Anybody can continue.** All accounts and agents share one branch. `npm run status` measures what is there, `tasks/` says what is left and who has it, [`journal/`](journal/README.md) says why.
  The rules are in [AGENTS.md](../AGENTS.md#continue-where-the-last-one-stopped).

## 7. Phases

| Phase | Result | Exit test |
|---|---|---|
| **0 Foundation** | Research, rules, contracts, art style | Engine plays a whole afternoon in a test |
| **1 Complete game** | All worlds, creatures, screens, server, console, tests | A guest can go from "blow on the lantern" to a festival legend; families trade and cheer together |
| **2 Hardening** | Security review, balance, accessibility, performance, store texts | No open critical finding; targets of GAME_DESIGN section 16 are met |
| **3 Family playtest** | 8 families, 2 weeks, real phones | 70 % go out again without being asked; no safety incident |
| **4 Soft launch** | One Spanish-speaking and one English-speaking country, own server and accounts | Crash-free 99.5 % (Android vitals in the Play Console and Crashes in App Store Connect; the app itself reports nothing), played-together share above 60 % |
| **5 Launch and seasons** | A new globe every quarter, festivals every month | [ROADMAP.md](ROADMAP.md) |

## 8. What only the owner can do

Accounts, money and legal identity: Apple and Google developer accounts, signing keys, Play Integrity and App Attest set-up, domain, server, e-mail
sender, legal operator name, trademark search by a lawyer, real-phone tests with children. The exact list with links and commands is
[DEPLOYMENT.md](DEPLOYMENT.md); no code change is needed, only configuration.

## 9. Status

Counted by `npm run status -- --write` from the contracts and the code. Without `--write` the same command prints it fresh, together with the open tasks; `--details` names what is missing.

<!-- status:start -->
| Part | There | Planned | |
|---|---|---|---|
| Screens of the app | 38 | 38 | complete |
| Text files of the screens (English, then Spanish) | 35 | 35 | complete |
| 3D scenes | 9 | 9 | complete |
| Views in the real room (AR) | 3 | 3 | complete |
| Routes of the server | 67 | 82 | 81 % |
| Live line for family parties | 1 | 1 | complete |
| 3D recipes of the creatures | 368 | 368 | complete |
| 3D recipes of the scenery and the wells | 72 | 72 | complete |
| Tasks | 67 | 153 | 38 in work |
<!-- status:end -->
