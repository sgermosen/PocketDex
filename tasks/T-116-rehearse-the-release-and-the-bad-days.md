---
id: T-116
title: Rehearse the release and seven bad days with two people, before the store pages open
phase: 4
tier: human
size: L
area: ops
status: open
needs: [T-003, T-099, T-101, T-108, T-111, T-118]
files: [docs/DEPLOYMENT.md, infra/README.md, docs/legal/RELEASE_CHECKLIST.md, docs/legal/SAFETY_CONCEPT.md, docs/ENGAGEMENT.md]
verify: node tools/tasks.mjs check && npx vitest run --project tools
parts: []
---

## Goal
Every single step of a release has a script, a test or a page. What nobody knows: whether a person who did not write them can follow them on a Tuesday, and what happens when the machine dies on a Saturday. Wave 2 opens the store pages for a hundred families on **22 March 2027**. Two people take two days before that and do everything once, with invented families, on the real machines. Whatever they stumble over is cheaper now.

## Read first
- `docs/DEPLOYMENT.md` 6, 7, 8; `infra/README.md` (New version, Backups, Keys, When something is wrong, Moving)
- `docs/legal/RELEASE_CHECKLIST.md`; `docs/legal/SAFETY_CONCEPT.md` 7
- The sheet for real phones in `apps/mobile/README.md` (T-099)

## What is there already
- `infra/test.sh` proves on every change: start, register, backup, restore, "whoever has left stays away". `infra/deploy.sh` goes back by itself when a version does not start (measured: 34 seconds). `infra/check.sh` every five minutes with a call to `CHECK_PING_URL`
- `release.yml` in mode `rehearse` builds both apps without an account. `node infra/smoke.mjs https://…` looks at a server without changing it
- A machine has already looked at: permissions and libraries (`tools/native-privacy.mjs`), all screens as five people (T-104), 2,000 pretended phones (T-112), the charter (T-103). This task is for what only people can see

## Who
**A** has built or run the project. **B** has not, reads English, has the vault, and gets no help: A sits beside, says nothing, and writes down every question. Each question is a mistake in a document. An agent repairs the documents in the evening.

## Steps
**Day 1: an ordinary release**
1. B sets up production on an empty rented machine, only with DEPLOYMENT 6 and the vault. Stop after four hours, whatever happens. Then `sh infra/check.sh` and `node infra/smoke.mjs`.
2. Version one: tag, images, `release.yml` with *send*, TestFlight and Google's internal track. Both phones install **from the store track**, never from a cable.
3. B goes through RELEASE_CHECKLIST 1 to 8, 10 and 11 as an issue. Do not forget 1.3: watch the network of a real iPhone and of a real Android phone for 15 minutes with AR (gap G5: nobody has ever done it).
4. Section 9 on a real street, one kilometre, with one child whose parents know what is tried. 9.10 with people who really need it: somebody who uses a screen reader, somebody with large letters, somebody with one hand. Pay them. Only then may an accessibility label be ticked in a store.
5. Version two while both phones are on a walk: first the server, then the app. Change one creature and one text. Nobody loses a metre. The phone that is not updated says after `newest` that there is a newer one, after `oldest` that it is too old (T-118); after the update its moves arrive.
6. Buy, refund and delete once in each store. A charge of 99 cents, no invented card.

**Day 2: seven cards.** B draws one, A solves it with nothing but the documents, B stops the time. Then they change places.

| Card | How to make it happen | Good is |
|---|---|---|
| The new version does not start | `printf 'FROM <our image>\nUSER root\nRUN rm /app/apps/server/dist/main.js\nUSER node\n' \| docker build -t broken -`, then `sh infra/deploy.sh broken` | The old one runs again by itself. Nobody on a walk notices |
| The machine is gone | Switch it off at the hoster. New one, vault, newest copy from the second machine | Families play again within four hours, and lost at most the last six |
| Somebody left yesterday | Delete a family, then restore the backup from before | The family stays away (`forget`, before `switch`) |
| A stranger has read a key | Change `data_keys`, `lookup_key` (T-107) and the password of the database, log everybody out | Everybody gets in again. The old key opens nothing new |
| Creatures stand at a lake | A letter names the place. `game quiet` (T-108) | Class S2: out of the game on both phones within 24 hours |
| A mother writes on Saturday evening | B sends a letter to the safety mailbox **without telling anybody**, some weeks later | A person answers the same day. The first hour goes as in SAFETY_CONCEPT 7 |
| Somebody has copied the database | On paper: who calls whom, which authority, what do the families read? Fill in the real form of your authority as a draft | Form and letter are ready within two hours, the clock says 72 |
7. In between, without a card: stop the servers for ten minutes at noon. The alarm reaches a phone in a pocket. The game goes on without a network.
8. **Write it down.** DEPLOYMENT 7 gets a table *"Rehearsed"*: date, card, minutes, what was wrong. Every wrong sentence is corrected on the same evening, everything bigger becomes a task. Times that nobody can keep are changed in SAFETY_CONCEPT **and** in the texts for families.
9. Repeat what failed until it works. Once more in the week before 15 May: version two, the dead machine, and the letter on a Saturday.

## Easy to get wrong
- Invented families, own phones, a machine that is thrown away afterwards. Never a real family, never the domain of the playtest: wave 1 is still running until 14 March
- Never write the content of the vault into the issue, and no name of a person who tests (this repository is public)
- A rehearsal in which A helps is worth nothing. It is allowed to be embarrassing
- A backup key that lies on the server after the restore is a hole: empty the file, as the instructions say
- If a gate fails, the date moves and never the gate (`docs/MARKETING.md` 6)

## Done when
- [ ] B has set up production alone and has released version two
- [ ] Every line of RELEASE_CHECKLIST 1 to 6 is ticked, and every open one in 7 to 11 has a name and a date
- [ ] All seven cards were solved within the time, and the table "Rehearsed" says so
- [ ] For each question of B there is a changed sentence or a task
