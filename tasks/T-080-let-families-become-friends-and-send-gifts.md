---
id: T-080
title: Let families become friends and send little gifts, after their grown-ups said yes
phase: 1
tier: opus
size: L
area: server
status: done
needs: []
files: [apps/server/src/db/migrations/010_friends.sql (new), apps/server/src/db/migrations/011_gifts.sql (new), apps/server/src/services/approvals.ts (new), apps/server/src/services/approval-texts.ts (new), apps/server/src/services/friends.ts (new), apps/server/src/services/friends-table.ts (new), apps/server/src/services/gifts.ts (new), apps/server/src/services/index.ts, apps/server/src/routes/friends.ts (new), apps/server/src/routes/index.ts, apps/server/src/jobs/cleaning.ts, packages/core/src/api.ts, packages/core/src/routes.ts, packages/core/src/balance.ts, apps/server/test/friends/* (new), apps/server/test/accounts/leaving.test.ts, apps/server/README.md, docs/legal/DATA_MAP.md, docs/legal/SAFETY_CONCEPT.md, docs/SECURITY.md, docs/GAME_DESIGN.md]
verify: npx vitest run --project server friends/ leaving jobs && npx vitest run --project core routes
parts: [routes/GET /v1/friends, routes/POST /v1/friends, routes/POST /v1/friends/:id/accept, routes/DELETE /v1/friends/:id, routes/GET /v1/gifts, routes/POST /v1/gifts, routes/POST /v1/gifts/:id/open, routes/GET /v1/approvals, routes/POST /v1/approvals/:id]
---

## Goal
Two families who know each other connect two players, and a grown-up on **both** sides says yes. After that the two can send each other a picture message with a treat. No chat, no search, no strangers. The questions to
grown-ups are built here so that trades (T-081) only add a second kind. The screens are T-062 and T-063; T-083 asks this area who may sit at one table.

## Read first
- `apps/server/README.md`: "Add a route", "Change a player", "A new area must not forget", "Decided for everything between families"
- `packages/core/src/api.ts`: `FriendInfo`, `GiftInfo`, `ApprovalInfo`, `EMOTES`. `packages/core/src/routes.ts`: from `GET /v1/friends` to `POST /v1/approvals/:id`, and `PROOF_ROUTES`
- `apps/server/src/services/families.ts` (`changeSafety`: family first, then players) and `services/accounts.ts` (`pair`: a code inside `attempts.guess`): the two patterns that you need
- `docs/legal/DATA_MAP.md` part E and `docs/legal/RELEASE_CHECKLIST.md` 6.1 to 6.4: promises that this task has to keep

## What is there already
- `players.friend_code`: eight signs of `lib/codes.ts`, unique, never expires, shown by `GET /v1/me`. `cleanCode(typed)`, the schemas `typedCode` and `uuid` in `routes/schemas.ts`
- `players.lock(t, ids)` (always by id), `lockOne`, `give(row, command)` (throws what the rules refuse), `save(t, row, { tell: true })`, `load(id)` → `PlayerResponse`. `families.lock(t, id)`, `isVerified(db, playerId)`, `needVerified`
- `sys.grant { grants, reason }` counts `stats.gifts` when the reason begins with `gift`. `sys.revoke { grants, reason }` never refuses and takes only what is there, so look into `row.state.bag` first
- `approvalMail(who, { nickname, kind })` in `src/mail/index.ts`: finished in English and Spanish, fits without a link. `mailLanguage(locale)` in `mail/texts.ts`. `outbox.add(t, mail)`. `accounts.account(t, playerId)` → `{ email, locale }`
- `http/errors.ts`: `refuse('notFound')`, `parentOnly()`, `refuseGame('dailyCap', 'English sentence for developers')`. Below only the code is named
- Seams: `services.pendingApprovals` (the number in `GET /v1/me`), `services.exporter.exporters`, notices with the topics `friend`, `gift`, `approval`
- `BALANCE.limits.giftsPerDay` (5) exists and nobody enforces it. `approvals.kind` may be `purchase` in the contract; nothing makes one, and this task does not either

## Steps
1. **Contract.** `ApprovalInfo` gets `other?: { playerId: string; nickname: string; avatar: AvatarLook }` (who the child would like to be with) and `trade?: { give: OfferedCreature; get: OfferedCreature }` (filled by T-081). `GET` and `DELETE` of
   friends get `query: { player?: string }`: a grown-up looks at, or ends, a friendship **of the own child**; saying no later must be as easy as the yes was. An optional query changes nothing for callers without options.
   `BALANCE.limits`: `friendsMax: 60`, `friendRequestsOpen: 5`, `friendAsksPerWeek: 3`, each with a comment.
2. **`010_friends.sql`**
   - `friendships(id UUID PK, a_id, b_id UUID → players CASCADE, a_said_at, a_ok_at BIGINT, a_ok_by UUID → players SET NULL, b_said_at, b_ok_at, b_ok_by, created_at BIGINT, since BIGINT, UNIQUE (a_id, b_id), CHECK (a_id < b_id))`,
     index on `b_id`. `said` = this player wants it, `ok` = a grown-up of this side agrees, `since` = all four are there. Sort the two ids as text in the code: it is the order of PostgreSQL
   - `approvals(id UUID PK, family_id → families CASCADE, kid_id → players CASCADE, kind TEXT CHECK ('friend','trade','purchase'), subject UUID, created_at, answered_at, answer BOOLEAN, answered_by → players SET NULL, UNIQUE (kind, subject, family_id))`,
     index on `family_id` where `answered_at IS NULL`. `ALTER TABLE accounts ADD COLUMN asked_on DATE`: the last day on which this grown-up got a mail about a question
   - **`011_gifts.sql`**: `gifts(id UUID PK, from_id, to_id → players CASCADE, emote TEXT, grants JSONB, day DATE, created_at, opened_at, UNIQUE (from_id, to_id, day))`, index on `to_id` where `opened_at IS NULL`
3. **Locks**, the same everywhere: whoever changes something *between two players* first holds both with `players.lock(t, [a, b])`, then reads the friendship again. So nothing can slip through while a friendship ends. If a row in `approvals`
   will be written, `families.lock(t, familyId)` comes before the players: the foreign key locks the family anyway, and in the wrong order two requests wait for each other. The grown-up who answers is locked together with the two players.
4. **`Approvals`** (a field of `Services`): `desks: Map<ApprovalKind, Desk>` with `describe(db, question, language)` → `{ title, detail, other, trade? } | null`, `lock(t, question)` (the players, then the row behind `subject`) and `decide(t, question, yes, by)`.
   - `ask(t, { kid, kind, subject })`: insert, `ON CONFLICT DO NOTHING`, notice `approval` to the family, mail to every grown-up with a confirmed address **whose `asked_on` is not today** (`UPDATE accounts ... RETURNING player_id` inside `t`)
   - `drop(t, kind, subject)`: removes open questions that have become pointless, notice `approval`. Answered ones stay for 90 days
   - `services.pendingApprovals`: as many as `GET /v1/approvals` would show, 0 for a child. A question whose subject is gone (`describe` gives null) counts nowhere
   - `GET /v1/approvals`, access `adult`: the open ones of the own family, oldest first. `title` is the invented name of the other one, `detail` one sentence from `approval-texts.ts` in the language of this grown-up (`en`, `es`)
   - `POST /v1/approvals/:id { approve }`, access `adult` (the proof is checked by the helper): another family or unknown → `notFound`; a yes needs `families.needVerified`; `desk.lock`, then the row `FOR UPDATE`: gone meanwhile → `notFound`,
     the same answer again → ok, the other answer → `conflict`; write the answer, `desk.decide`, notice `approval` to the family
5. **`Friends`** (a field of `Services`). What somebody sees: all four → `friend`; I have not said yes → `incoming`, but **only when the other side is complete**, before that I see nothing; my side has no `ok` → `waitingParent`; otherwise `outgoing`.
   - `GET /v1/friends[?player=]`, access `player`: first the family (`family: true`, `friend`), then friendships by `created_at`. `player` is the own id or, for a grown-up, a child of the own family; a child with another id → `parentOnly()`, else `notFound`
   - `POST /v1/friends { code }`, access `player`, limit 30 an hour by session. In this order: a grown-up needs a confirmed address (`needVerified`: somebody who only says that they are grown up gets no friends); the own code → `invalid`;
     `attempts.guess` with `friend:<playerId>` 10 an hour and `friend:net:<network>` 60 an hour, unknown or paused player → `refuse('code')`; somebody of the family → that entry, nothing is stored; no row for the pair yet →
     `attempts.take('friend:ask:<me>:<other>', { max: friendAsksPerWeek, windowS: 7 days })` → `slowDown`. Transaction: `friendsMax` → `refuseGame('lifetimeCap')`, `friendRequestsOpen` → `refuseGame('busy')`, then `say`. Reply: my view
   - `say(t, row, me)`: sets `said`; a grown-up is his own `ok`, for a child `approvals.ask`. When everything is there: `since`. Notice `friend` to me, and to the other one only when something changed that he can see.
     Asking somebody who asks me, seen or not, is a yes to the same row. Saying it twice changes nothing
   - `POST /v1/friends/:id/accept`, access `player`, limit 60 an hour by session, `:id` = `playerId` of the other one: nothing visible to accept → `notFound`; the confirmed address and `friendsMax` as above; `say`
   - `DELETE /v1/friends/:id[?player=]`, access `player`, the same limit: decline, take back and end are the same: the row goes, `approvals.drop`, `ending` hooks, notice `friend` to both. No permission, no reason, no message; nothing there → also `{ ok: true }`
   - the desk `friend`: yes sets `ok` of the child's side, no removes the row like DELETE
   - for others: `related(db, a, b): Promise<'family' | 'friend' | null>`; `ending: Array<(t, a, b) => Promise<void>>`, called with both players locked; and `services.familiesMayMeet = (familyA, familyB) => Promise<boolean>`: the same family, or at least
     one friendship with `since` between them. Add the field with the default `async (a, b) => a === b` if T-083 has not done it
6. **`Gifts`**
   - `POST /v1/gifts { to, emote, item? }`, access `proof`, `z.strictObject`, `z.enum(EMOTES)`, limit 60 an hour by family. To oneself → `invalid`; `item` must be of kind `treat` in `live.content.itemById` → `invalid`. Transaction with both locked:
     `related` is null or nobody there → `notFound`; the receiver is paused → `refuseGame('notReady')`, without saying why; `day` = `dayKey` of the sender; already one to this person today, or `giftsPerDay` in all → `refuseGame('dailyCap')`;
     the treat is not in the bag → `refuseGame('notEnoughItems')`; `sys.revoke` with the reason `gift`, `save(tell)`, row, notice `gift` to the receiver only
   - `GET /v1/gifts`, access `player`: the unopened ones, oldest first, at most 100. `createdAt` is noon (UTC) of `day`: at what time another child plays is nobody's business
   - `POST /v1/gifts/:id/open`, access `player`: lock myself, then the gift `FOR UPDATE`; not to me → `notFound`; not opened yet → `opened_at`, `sys.grant` with the reason `gift` (also for an empty list: it counts); opened already → nothing happens.
     Reply `players.load(session.playerId)` after the transaction
   - an `ending` hook removes the unopened gifts of both directions: after the end nothing arrives, also nothing that was on its way
7. `routes/friends.ts` with one `Area` for all nine routes, one line in `AREAS`; the services in `createServices`.
8. **Cleaning** (`removeOld`): opened gifts 90 days after `opened_at`; answered questions 90 days after `answered_at`; requests without `since` 90 days after `created_at`, in silence; open questions whose subject is gone. **Export** per player: `friends` (invented
   name, since when, which grown-up of the own family said yes), `gifts`, `questions`. Deleting a player takes everything along by the foreign keys.
9. **Tests** in `test/friends/`: `support.ts` (`hand(world, phone, grants)` through `players.give`, `befriend(world, a, b)`), `friends`, `approvals`, `gifts`. Besides the way of a happy friendship: every status from both sides; both ask at the same moment; two grown-ups answer
   yes and no at the same moment; every call twice; a foreign question, gift and child; a child at the approvals; limits with `RATE_LIMIT_SCALE: '1'`; no mail for an address that was not confirmed and only one a day; a gift is opened twenty times at the same moment and gives
   once; opening while the friendship ends; the last treat goes to two people at the same moment; removing a child leaves no row (`leaving.test.ts`); 90 days. **Names:** a Brumigo called "Zebra123" and a family "Quagga456" never appear in a reply to the other family.
10. **Documents:** the README table gets "Who may meet: families with a friendship between them"; DATA_MAP part E and the two rows of section 6 ("Built", counters live up to 7 days); SECURITY 2.6: what makes a gift harmless when it comes twice is the row per
    pair and day; GAME_DESIGN 11: one a day per friend and five in all; SAFETY_CONCEPT 3: "Look for a child in the game" and "Write to a child" are *Built*.

## Easy to get wrong
- **The database in memory has one connection, so there everything happens one after the other.** The tests with "at the same moment" prove something only on a real PostgreSQL: `docker compose -f infra/compose.test.yml up -d --wait db`,
  then `TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server friends/ --maxWorkers=2`. Run it once before you say done: until T-089 is done, nobody else does. Without docker: T-089, step 4
- A child never learns that somebody said no, and never that somebody waits for it. A friendship that ends is simply not in the list any more
- `limits` of a route throw before `attempts.guess` counts; `attempts` uses the database outside of `tx`, so call it before the transaction
- `exporter.exporters.clear()` in `leaving.test.ts` would remove your three: let that test delete only its own
- Never write the name of a family, a pet name or an address into a reply, a mail or the log. The mail names the own child only
- Do not send a mail when a grown-up answers, accepts or ends something

## Done when
- [x] Release checklist 6.1, 6.2 and 6.4 are played by tests for friends and gifts
- [x] The tests are green on the embedded database and on a real PostgreSQL
- [x] A second agent has read the locks and the order of the checks
- [x] `GET /v1/me` counts open questions, and the export shows friends, gifts and questions
- [x] `npm run check` is green, except for unfinished pages of others (named below), and the documents of step 10 say what the code does

## Where it stands
**There:** all ten steps. Nine routes for friends, gifts and questions, their cleaning, their part of the export and of a deletion. On 30 December the `verify` command was green in memory and on a real PostgreSQL (104 tests, there with `ROUNDS=300` for `friends/storm`), and once
the whole server (980 tests) and the whole core (452).
**Looked at by 2026-12-29-a** (30 December, not the builder). What was tried and what held: all nine routes for nobody, a wrong or foreign key, a forged signature, a changed body, a request from ten minutes ago or sent twice, strangers, the friend and its grown-up, and
people who are removed, deleted, paused or logged out · 300 requests of rubbish, none became an error of the server · about 40,000 steps at random on PostgreSQL, up to 20 at the same moment, with cleaning, pauses, deletions and logins in between: no half friendship, no treat twice or
lost, and no two requests of this area waited for each other in a circle · midnight in eight time zones and the last millisecond of every limit · what stays here when a family has left (a keyed hash for up to 7 days, a counter with a random number for an hour). Four holes were open, they are closed: see below.
**What the tests hold:** in a copy, a guard was taken away 93 times, one at a time, the four repairs among them, and a test turned red. Seven of them needed sharper tests first. Only `access: 'proof'` for gifts has no effect, because the frame demands the proof for all `PROOF_ROUTES` anyway.
**The big check** (30 December, 05:12 UTC, its six parts one after the other): lint, looks, content and tasks are green, and 5,288 of 5,291 tests. Red are only unfinished pages of others, who were writing them at that moment: `e2e/place-globe.spec.ts` (T-071, also for the types),
`features/festival` (T-053) and `features/wardrobe` (T-045). Nothing of them touches friends, gifts or questions.

**Found by the second pair of eyes** (own attacks in `test/friends/attacks.test.ts`, and two scripts that play at random):
- **The order of a list told a secret.** `around` sorted by `created_at`, the moment in which the *first* of the two had asked. Whoever asked C and then B, and saw B before C, knew that B had asked before, although B's grown-ups had not agreed. Lists go by `seenSince` now: since my own yes, or since the other side agrees.
- **A question could disappear the night after it was asked.** The 90 days counted from `created_at` as well: had the other child asked 89 days ago without anybody noticing, my request, the mail to my grown-ups and their question lived for one day. Now every side has 90 days of its own, from its last yes (`forgetOldContacts`). Counting
  from the last yes of *anybody* would be shorter, but then the day would tell a stranger that the child has said yes and only its grown-ups are missing.
- **Whoever has five open requests could not scan the code of a friend who asks already** (`busy`), while the button *Yes* worked. A yes with the code counts like a yes with the button now (`asking: isNew` in `ask`). A request that nobody here can see is still a new one, so the refusal tells nothing.
- **A grown-up whose account is deleted while a "no" is on its way** ran into the foreign key and got an error of the server (`internal`). Now the question is not there for them any more (`answer` in `approvals.ts` looks for the grown-up after `desk.lock`, which holds this row until the end).

**Decisions** (each with its reason):
- `level` in `FriendInfo` is 0 until the friendship exists: the privacy notice promises the level to *friends* only. Name and figure are needed before, so that both see whom they mean.
- A request that waits for the grown-ups of the other side is invisible in every way: no entry, no notice, `accept` says `notFound`, `DELETE` leaves it alone. Who is told `friend` is decided by comparing what each side saw before and after.
- Requests of a player whom the support team has paused rest as well: no entry, no question to a grown-up. They come back when the pause is over.
- `friendsMax` counts every request in which this player has said yes, finished or not. Counting only finished ones would let 64 through, and every other way of counting would tell somebody that a stranger waits.
- A full list or five open requests cost no ask of the week, otherwise three tries with a full list would lock out a real friend for a week.
- The counter "who asked whom" holds a keyed hash of the pair, not the two ids: it has no foreign key and would outlive a deleted child by up to a week.
- The question to the grown-up does not say whether the other one plays as a child or as a grown-up: anybody can lie about it, so it would give false safety, and the privacy notice promises that nothing more than name, figure and level is shown.
- Emergency switch: at the front door like for gifts (docs/DEPLOYMENT.md section 8), so no flag in the live configuration. For new friends of children close `/v1/approvals`, not `/v1/friends`: with the second one nobody could end a friendship while something is wrong.
- The list is cut at 120, and requests that nobody here can see yet are cut first (`around`): otherwise a crowd of unfinished ones hides a real friend for 90 days.
- The day of a gift never goes back (`dayOf` in `gifts.ts`): otherwise whoever changes the time zone gets five more.
- What nobody has opened is never cleaned up: rest must not cost anything. It goes with the friendship or the account.
- `GET /v1/approvals` shows at most 100 at once: every question is looked up by itself, also for `GET /v1/me`.
- The export says on which *day* a friendship began and a gift came, and never when the other child opened something: at what time another child plays is nobody's business.
- **The family is held with `FOR KEY SHARE` (`approvals.hold`), not with `families.lock`.** The storm found circles: `players.load` holds a player and fetches the seeds of a new day, and that insert needs the row of the family, which `families.lock` keeps for itself. The foreign key of a question needs no more than `KEY SHARE`. With it 3,000 requests had no circle, before it was one every second. The cure for everybody would be `FOR NO KEY UPDATE` in `families.ts` (T-067 has that file).
- A request to the same person only stays counted when it is new (`attempts.guess` in `ask`): otherwise a finger that taps twice at the same moment uses two of three. The first look (`attempt(false)`) may never begin a request: otherwise whoever takes back and asks at the same moment gets new ones that nobody counts. And a request of the other side that I cannot see counts like none: with one ask more than usual I could count it out.
- Not in the list of files above, but changed by one line each: `services/export.ts` (`iso` for everybody), `docs/DEPLOYMENT.md` (switch for friends), `docs/COMPLIANCE.md` (G4).

**Seen elsewhere, not repaired here:**
- Circles in the database that others make (`families.lock` with the seeds of a new day, `farewell.ts` with logins), and a restored backup that brings an ended friendship back: T-222.
- A friend code never changes, and a no is not for ever: whoever has the code of a child may ask again three times in every week. Now a task of its own: T-145.
- When a player is deleted, the phones of the friends hear nothing and see it with the next `GET /v1/friends`.
- An id of more than 100 letters gets the answer 414 of the frame instead of ours (`apps/server/src/app.ts` has no `frameworkErrors`). It stands before all our checks and does no harm.
- For the owner: should the question to the grown-up say whether a child or a grown-up asks? Today it does not (reason above).
