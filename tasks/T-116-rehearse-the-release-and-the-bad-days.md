---
id: T-116
title: Rehearse the release and seven bad days with two people, before the store pages open
phase: 4
tier: human
size: L
area: ops
status: open
needs: [T-003, T-099, T-101, T-107, T-108, T-111, T-117, T-118, T-119, T-160, T-173, T-213, T-220]
files: [docs/DEPLOYMENT.md, infra/README.md, docs/legal/RELEASE_CHECKLIST.md, docs/legal/SAFETY_CONCEPT.md, docs/store/REVIEW_NOTES.md]
verify: node tools/tasks.mjs check && npx vitest run --project tools
parts: []
---

## Goal
Every single step of a release has a script, a test or a page. What nobody knows: whether a person who did not write them can follow them on a Tuesday, and what happens when the machine dies on a Saturday. Wave 2 opens the store pages for a hundred families on **22 March 2027**, and the stores want the finished version three weeks earlier. So two people take two days **in the second half of February** and do everything once, with invented families, on a real machine and on real phones. Whatever they stumble over is cheap then.

## Read first
- `docs/DEPLOYMENT.md` 6, 7, 8; `infra/README.md` (New version, Backups, Keys, When something is wrong, Moving)
- `docs/legal/RELEASE_CHECKLIST.md`; `docs/legal/SAFETY_CONCEPT.md` 7
- The sheet for real phones in `apps/mobile/README.md` (written by T-099)

## What is there already
- `infra/test.sh` proves on every change: start, register, backup, restore, "whoever has left stays away". `infra/deploy.sh` goes back by itself when a version does not start (measured: after 34 seconds). `infra/check.sh` runs every five minutes and calls `CHECK_PING_URL`; when the call stays away, that service writes to you
- `release.yml` in mode `rehearse` builds both apps without an account. `node infra/smoke.mjs https://…` looks at a server and changes nothing
- Machines look at permissions and libraries (`tools/native-privacy.mjs`), at all screens as five people (T-104), at 2,000 pretended phones (T-112), at the charter (T-103). This task is for what only people can see

## Who
**A** has built or run the project. **B** has not, reads English and has the vault. A sits beside B, says nothing, and writes down every question. **Each question is a mistake in a document**, not of B. An agent repairs the documents in the evening.

## Steps
**Day 1: an ordinary release**
1. **The machine.** B sets up production on an empty rented machine, only with DEPLOYMENT 6 and the vault. The maps of both countries of wave 2 were made before (T-213), B only copies them. Stop after four hours, whatever happens. Then `sh infra/check.sh` and `node infra/smoke.mjs`.
   B opens the console with an authenticator app on a real phone. So far only programs have read its QR code from the screen (T-084), and the two codes of the game as well (invitation and globe, 30 December: read down to 50 points of width by a reader that is not ours). No camera has seen any of them yet.
   *Do families of wave 1 already play on this address?* Then take another name for two days (`rehearsal.…`) and set the repository variable `API_URL` to it: the address is **built into the app** (`release.yml`). Put it back afterwards.
2. **Version one.** Tag, images, `release.yml` with *send* (the button exists only when this project stands on the default branch: T-160), TestFlight and Google's internal track, each with a group in which only you two are. Both phones install from there, never from a cable.
3. **The checklist.** B goes through RELEASE_CHECKLIST 1 to 8, 10 and 11, copied into an issue. Do not leave out 1.3: watch the network of a real iPhone and of a real Android phone for 15 minutes with AR, also when somebody did it before wave 1 (gap G5): every new version of a library may send something new.
4. **Outside.** Section 9 on a real street, one kilometre, with one child whose parents know what is tried. 9.10 with people who really need it: somebody who uses a screen reader, somebody with large letters, somebody with one hand. Pay them. Only after that an accessibility label may be ticked in a store.
   On the way B makes the two things that no machine can make: 60 seconds of film of a real walk for the testers at Apple (`docs/store/REVIEW_NOTES.md` 2), and picture 6, Flipjack on a real kitchen table (`docs/store/PICTURES.md` 2). Never a child in them, never a street sign or a house number.
5. **Version two**, while both phones are on a walk: first the server, then the app. Change one creature and one text. Nobody loses a metre. The phone that has not been updated says that there is a newer version (`newest`), then that it is too old (`oldest`), as T-118 describes. After the update its moves arrive.
6. **Money.** Buy, refund and delete once in each store with test accounts, and trade once. Production has `INTEGRITY_MODE=enforce`: the build from the track may do it, a build from a cable is refused.
7. **The tester.** B plays the person at Apple: a phone that has never seen the game, another network, only box 2 of `docs/store/REVIEW_NOTES.md`, word by word. Then box 3 as the person at Google.

**Day 2: seven cards.** B draws one, A solves it with nothing but the documents, B stops the time. Then they change places.

| Card | How to make it happen | Good is |
|---|---|---|
| The new version does not start | `printf 'FROM <our image>\nUSER root\nRUN rm /app/apps/server/dist/main.js\nUSER node\n' \| docker build -t broken -`, then `sh infra/deploy.sh broken` | The old one runs again by itself. Nobody on a walk notices |
| The machine is gone | Switch it off at the hoster. New one, vault, newest copy from the second machine | Families play again within four hours and have lost at most seven (a backup every six, fetched every hour) |
| Somebody left yesterday | Delete a family, then restore the backup from before | The family stays away: `forget` before `switch` |
| A stranger has read our keys | Change `data_keys`, `lookup_key` (T-107) and the password of the database, log everybody out | Everybody gets in again. The old keys open nothing new |
| Creatures stand at a lake | A letter names the place. `game quiet` (T-108) | Class S2: out of the game on both phones within 24 hours |
| A mother writes on Saturday evening | B sends a letter to the safety mailbox **without telling anybody**, some weeks later | A person answers the same day. The first hour goes as in SAFETY_CONCEPT 7 |
| Somebody has copied the database | On paper: who calls whom, which authority, what do families read? Fill in the real form of your authority as a draft | Form and letter are ready within two hours. B can say both clocks: 24 hours for a hole that somebody uses, 72 hours for the data |

8. In between, without a card: stop the servers for ten minutes at noon. The alarm reaches a phone in a pocket. The game goes on without a network.
9. **Write it down.** DEPLOYMENT 7 gets a table *"Rehearsed"*: date, card, minutes, what was wrong. A wrong sentence is corrected on the same evening, everything bigger becomes a task. Times that nobody can keep are changed in SAFETY_CONCEPT **and** in the texts for families.
10. Repeat what failed until it works. Once more in the week before 15 May: version two, the dead machine, the letter on a Saturday.
11. **Texts that are too old or too early.** `docs/legal/en/before-the-first-walk.md:51` and the Spanish one (`:52`) name the eclipse of **6 February 2027**: take it out after that day, with a new version date, and leave 2 August. Then read `docs/store/LISTING_*.md` and `REVIEW_NOTES.md` once against the build that you send: whatever it does not have (friends, tables, a globe) leaves the text. Both stores refuse an app that promises more than it shows.
12. **On the day of the release** (one new line in DEPLOYMENT 7, "On the day"): one of you buys the cheapest thing with real money and gives it back. TestFlight takes no real money, so nothing before that day can show it.

## Easy to get wrong
- Invented families, own phones, and a machine that is thrown away or emptied afterwards. Never real families
- The build of this rehearsal must never reach a family of wave 1: their phone would talk to the wrong server
- Nothing from the vault in the issue, and no name of a person who tests: this repository is public
- A rehearsal in which A helps is worth nothing. It is allowed to be embarrassing
- A backup key that stays on the server after the restore is a hole: empty the file, as the last line of the instructions says
- When a gate fails, the date moves, never the gate (`docs/MARKETING.md` 6)

## Done when
- [ ] B has set up production alone and has released version two
- [ ] Every line of RELEASE_CHECKLIST 1 to 6 is ticked, every open one in 7 to 11 has a name and a date
- [ ] All seven cards were solved within the time, and the table "Rehearsed" says so
- [ ] For each question of B there is a changed sentence or a task
- [ ] `API_URL` has the address that families use, and the build of the rehearsal is out of both stores
