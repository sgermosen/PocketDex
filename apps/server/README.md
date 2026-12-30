# The game server

One Node process: accounts of families, the state of every player, the family store, map packs, downloads and the API of the
operations console. Everything important runs through the rules in `packages/core`; the server never decides a result itself.

```bash
npm run dev -w @game/server       # http://localhost:8787, embedded database in .data/, nothing to configure
npm run cli -w @game/server       # keys, migrate, reconcile, create-admin <email>, second-letter <email>, consent-proof <email>, maps, quiet, seed-demo
npx vitest run --project server   # tests; add a word to run only matching files
npm run build -w @game/server     # dist/main.js and dist/cli.js with everything inside
node infra/smoke.mjs http://localhost:8787 --register   # a whole visit against a running server
```

Settings are environment variables or lines in `/.env`; [.env.example](../../.env.example) explains all of them.

## Where things are

| Folder | What |
|---|---|
| `src/main.ts`, `src/app.ts` | The process; `buildApp(config, deps)` puts everything together and is what tests start |
| `src/config.ts` | Reads the settings. In staging and production it refuses to start and lists the reasons |
| `src/http/` | Route helper, signatures, limits, privacy guard, errors, log |
| `src/routes/` | One file per area: which routes, who may call them, what a body looks like |
| `src/services/` | What happens. `services/index.ts` puts them together |
| `src/db/` | `query`, `tx`, `listen`, `notify` for PostgreSQL and the embedded PGlite; `migrations/` |
| `src/jobs/` | Background work |
| `src/integrity`, `store`, `atlas`, `mail` | Doors to Apple, Google, maps and mail behind the interfaces in `src/adapters.ts` |
| `src/cli/` | One file per command |

## Add a route

A route exists in `ApiRoutes` (`packages/core/src/routes.ts`) first. The compiler then checks path, body, query and reply.
An area is one file in `src/routes/` and one line in `AREAS` in `src/routes/index.ts`:

```ts
export const friendRoutes: Area = ({ router, services: { gifts } }) => {
  router.route('POST /v1/gifts', {
    access: 'proof',                                          // public | player | adult | proof | a function of your own
    body: z.strictObject({ to: id, emote: z.enum(EMOTES), item: z.string().max(80).optional() }),
    limits: [{ by: 'family', max: 60, windowS: 3_600 }],      // by session, family, device or network
    async handler({ session, body }) {
      await gifts.send(session, body);
      return { ok: true };
    },
  });
};
```

Before the handler runs, the helper has checked in this order: general limits, session, signature, nonce, role, limits of the
route, the privacy guard, the schemas and, for all `PROOF_ROUTES`, the integrity proof.

- **Say no** with `throw refuse('notFound')`; `refuseGame(error, message)` passes on a no of the rules. Codes: `API_ERROR_CODES` in core.
- **Another family's id answers `notFound`**, never "forbidden": nobody learns that it exists.
- Use `z.strictObject`, and a maximum for every text, list and number. Without a `params` schema `:id` must be a UUID.
- **Whatever can be guessed**, such as a code or a password, runs inside `attempts.guess([[key, { max, windowS }]], attempt)`: wrong
  guesses are counted in the database for all processes, and a hundred at the same moment count as a hundred. A new password forgives
  the guesses at the old one (`clearEverywhere`): whoever has just read our letter does not wait for them.
- **The console** brings its own session: `access: services.staff.guard`, and `session` is `{ id, staffId, email, role }`. Which role a route
  needs stands only in `ADMIN_ACCESS` in core; `test/console/access.test.ts` tries every new route with every role by itself.
  Any `access` may be such a function: `(signed, network, route) => Promise<{ id, ... }>`. Beside it limits count by `session` (this `id`) or by
  `network`; one that would count nothing is refused when the server starts.
- `reply` is there for headers and streams; return it when you have sent something yourself.

## Change a player

`services.players` is the only place that writes a player. State, revision, ledger and the numbers of the day always change together:

```ts
await base.db.tx(async (t) => {
  const rows = await players.lock(t, [from, to]);             // always in the same order: nobody waits in a circle
  players.give(rows.get(to)!, { type: 'sys.grant', grants, reason: 'gift' });   // throws when the rules say no
  await players.save(t, rows.get(to)!, { tell: true });       // tell: the phones of this player ask for the new state
});
```

- **Order of locks**: family (`families.lock`), then players, then everything else. `tx` tries again after a deadlock, so its function
  must change nothing outside the database. Mails and similar things go into `t.afterCommit(() => ...)`.
- Inside `tx` only `t` may be used; `db.query` throws there.
- `apply()` returns the result of a command, `give()` throws. Commands of phones only arrive through `services.sync`.
- Whatever enters or leaves a player is booked by itself. `npm run cli -w @game/server -- reconcile` proves it.
- Whatever somebody did for the quest of the family reaches the others by itself, after the commit (`services.familyNews`).

## Tell phones and other processes

`await notices.send(t, { topic: 'trade', players: [id] })` leaves with the commit and reaches every process; `notices.on(listener)`
hears it. `{ ended: { session } }` means that open lines of this session have to be closed. A notice says only *that* something changed.

`services.live` holds the live configuration. `live.content` is the content with all changes, `live.contentIn('es')` the same with the texts
of a language, `live.save(config, by, also?)` asks `checkLive` of `@game/content`, the check that the console shows, gives it the next version and tells everybody.
`also(t, version)` belongs to the same transaction, for example the line in the log. Never import `@game/content` directly for a decision.

## The open line

`/v1/ws` (`src/routes/line.ts`) is one WebSocket per phone. What is said on it: `ClientMessage` and `ServerMessage` in core; who hears what stands
as a table in [T-052](../../tasks/T-052-the-family-cheer-off-on-up-to-four-phones.md).

| File in `src/services/` | What |
|---|---|
| `line.ts`, `lines.ts` | Signing in, limits, silence, notices, the end. Knows nothing about tables |
| `line-messages.ts` | What a phone may say. A new message needs a schema here, and the compiler says so |
| `parties.ts`, `party-table.ts` | Tables: seats, codes, who may sit together. `inTurn(table, work)`: one after the other for each table |
| `cheer-offs.ts` | The Cheer-Off of a table, and writing down that it was won |

- **Another area tells phones something** with a notice, see above. Never write to a line yourself: the phone may have its line in another process.
  Without a line nothing is lost, because a phone hears `notify state` after every sign-in and its screens load again.
- **A new topic** needs one name in `ServerMessage` and nothing else. One for everybody goes out spread over half a minute.
- **Who may sit together** is asked for every two families when somebody sits down, and again after every notice `friend` and `family`.
- **After every `await` a table may look different**, so whatever changes one runs through `inTurn`. Never wait there for a second table. Where a player
  sits is only in `tableOf`: whoever goes over to another table is there at once, and the old one takes the chair away when its next turn begins.
- **Won** is written in one transaction. If the database is away, again every second for a minute. If its answer got lost after the commit, the server asks
  PostgreSQL what became of the transaction (`pg_xact_status`), so nobody is thanked twice.
- **Time** is only compared in `lines.tick()`, which a timer calls every second. The log knows how many lines and tables there are, and nothing else.

A test opens lines with `test/live-line/support.ts`. They need a real port, because `inject` cannot open them:

```ts
const world = await startLineWorld();                         // a world that listens; world.url
const [mum, kid] = [await call(world, parent), await call(world, child)];   // signed in
const code = await sitDown(mum, kid);                         // both at one table
kid.say({ t: 'emote', id: 'hug' });
expect(await mum.next('emote')).toMatchObject({ id: 'hug' }); // the next message of this kind
await pass(world, 3 * MINUTE);                                // moves the clock and calls lines.tick()
await kid.answered(world);                                    // everything said before has been answered
```

`ROUNDS=1000 SEED=7 npx vitest run --project server live-line/storm` lets nine phones press whatever they like at the same moment while
the database answers slowly. `attacks.test.ts` has what somebody else tried; `holdQuestions` there stops the server exactly between two steps.

## Database

- Migrations are `src/db/migrations/NNN_name.sql`: **001-009** foundation, **010-019** friends, gifts, trades, co-op, **020-029** console.
  They run by themselves at the start, all or none. One that was released is never edited; the server notices it.
  A new database takes them in the order of their numbers: one that changes a table needs a higher number than the one that makes it. 001 to 009 are all given away in `tasks/`.
- Times are epoch milliseconds (`BIGINT`) that come from `base.clock`, days are `'YYYY-MM-DD'`, JSON goes in through `json(value)`.
- `ON DELETE CASCADE` to `players` or `families` for everything personal: leaving deletes the row of the family and nothing else.
- What may name a person is sealed with `base.vault` and found through `base.lookup`.

## A new area must not forget

| | |
|---|---|
| Export | `services.exporter.exporters.set('friends', (db, playerId) => ...)`: a family may see all that we store. A new column of an older table: `services/export.ts`, compared by `test/accounts/export.test.ts` |
| Sealed columns | Their name ends with `_enc`, and `services.sealedColumns.push({ table, id, column, context })`: otherwise a new `DATA_KEYS` entry never reaches them. `test/jobs.test.ts` finds one that was forgotten |
| Background work | `services.jobs.add({ name, everyMs, run })`; only one process runs it. It can be cut off at any time. What `run` returns or throws stands on the health page of the console, for every role: no address, no name. There a job is late when it should have run more than 15 minutes ago and nobody is doing it, and one whose run was cut off is red until a run comes to its end |
| Numbers for the team | `services.numbers` (`AdminNumbers`): sums over everybody, never about one family. They come from `metrics_days`, which the job `metrics` writes every ten minutes for the last days, and `old metrics` once a day for older ones. What has been counted once stays when a family leaves; only money that was paid back goes down. How families walk in the weeks after they have begun stands in `metrics_weeks`: all that began in the same week are one group, with one row for each of the first twelve weeks. A new number that says what people did, and not only how many they are, goes through `teller()` there, a share through `ratio()`: both say `null` with fewer than `BALANCE.limits.smallGroup` families, and the page then says *Too few families to say*. A share leaves the server in whole percents, because all its digits would tell how many outings it is about. `COUNTED_ROLES` says whose days are added up |
| Who decides | What belongs to somebody else in the family, or to all of them, needs a grown-up with a confirmed address: `families.needVerified`, also for a no. A child that goes, or that a link in a letter speaks of, needs `families.needSay` as well: during a pause another grown-up decides, or our support |
| Letters | `outbox.add(t, mail)` in the transaction of the change. One that an account can cause again and again asks `accounts.mayWrite` first: the address may be a stranger's. One that anybody can ask for who only knows an address goes through `writeTo` in `accounts.ts`: it looks behind the answer, and an address that nobody has confirmed gets at most four of them a day, so that its owner can always ask for a new first letter. A day in a letter is the one where its reader lives: `day(at)` in `services/letters.ts`, `mailDay` in `src/mail` |
| Links in letters | `accounts.link(t, purpose, playerId, lifetime)` makes one, `accounts.holderOf(db, purpose, token)` says whose it is. The page behind it is in `routes/links.ts`: opening it changes nothing, because mail filters open every link, only a button does. `test/support/page.ts` plays it without a browser, `e2e/letters.spec.ts` in one |
| Yes of a grown-up | `approvals.desks.set('trade', { describe, lock, decide })`, then in one transaction `approvals.hold(t, familyId)`, `players.lock`, `approvals.ask(t, { kid, kind, subject })`. The list, the number in `GET /v1/me` and the mail come by themselves |
| Console accounts | `services.staff`. What remembers a colleague keeps the id, never the address: `addressesOf` in `services/staff-table.ts` puts it in while somebody reads |
| What a colleague does | `services.audit.write(t, { staff: session.staffId }, 'player.suspend', playerId, { reason })` in the transaction of the change: an error takes both back. Ids only. The words for a new action go into `ACTIONS` in `apps/admin/src/lib/audit.ts` |
| Suspicion | `signal(t, playerId, rule, detail, now)`; rules and points in `services/signals.ts`. It never blocks anybody |

## Decided for everything between families

These decisions are younger than some documents and task texts. They count.

| | |
|---|---|
| Family quest | There is no weekly quest any more. It waits until the jar is full: `familyQuest(content, number)` says which one, `familyNews(members, content)` what is news for whom. `services.familyNews` asks and writes it down. `players.save` calls it by itself when somebody did something for the jar, in a sync, a Cheer-Off or a trade. Whoever lets somebody into a family or out of it says so: `t.afterCommit(() => familyNews.look(familyId))`, never inside of that transaction, because two phones would wait for each other. The next one comes in a later week, never in the same one or in the one before (somebody may be on the other side of the Earth). Whoever comes from an old game leaves the own quest behind, only a full jar is handed over. `GET /v1/family/quest` says how full the jar is and names nobody |
| Who may meet | Families with a friendship between them: `services.familiesMayMeet(a, b)`. Two players: lock both, then ask `friends.related(t, a, b)` again. What has to stop with a friendship goes into `friends.ending` |
| Unseen | A request that waits for the grown-ups over there is not there for anybody here. It must not show in an order, a number, a limit, a day or an error either. `test/friends/attacks.test.ts` lets two children do the same at random, only one of them is asked in secret, and compares everything that both get |
| Names | Words that a child typed never reach another family. A trade shows `offeredCreature(creature)`, a Cheer-Off team carries only species. One test for each |
| How long | Gifts: 90 days after they were opened. Trades: 90 days after the end. Approvals: 90 days after the answer. Friends: until somebody ends it, and then 90 days in `ended_friendships`, only for support; a yes that waits for the others: 90 days, on each side for itself. Shared rooms: only in memory. Add the tables to `jobs/cleaning.ts`: [DATA_MAP](../../docs/legal/DATA_MAP.md), part E, is a promise |
| A few a day | Counted in the own table, by `dayOf(guard, now)` of `services/guard.ts`: gifts and trades. Not in `player_days`: that book has a page only for days on which somebody has played, and gifts and trades also reach people who have not |
| Again and again | A no stays a no for a while. The same person can be asked to be friends `friendAsksPerWeek` times in a week (`slowDown`), and for a trade `tradeAsksPerDay` times in 24 hours, whatever became of it (`notReady`, like everything that is not possible with somebody right now) |
| At what time | Another family learns the day of something, never the time: `noonOf(at)` of `lib/clock.ts`. That also holds for what only follows from it. A question to the own grown-ups is as old as the last nod, and that may be the one of the other child. `test/trades/attacks.test.ts` looks for that minute in everything that a family is told |
| What was shown | Nobody moves who looks different from what the others have agreed to. A trade keeps the picture, `stillAsShown` in core compares it with the living one, and a `uid` alone is not enough: after a Glow-Up it is somebody else. A difference is no attack, because phones play offline |
| Support | `services.support` gives, decides, pauses and refunds; nobody else writes `players.suspended`, and no job may ever do it. How to pause stands in `services/pauses.ts`, for one player or for the whole family, with the letters, and with `takenOver` also without password, sessions and codes, for a grown-up together with the phones of the children. Whatever a colleague changes calls `needStillIn` behind its locks, because the door has checked the session before the request waited there. A new area that shows somebody to another family has to ask for `suspended`, and never says so. A pause stops everything except the routes with `whileSuspended`: an open line ends, codes and new requests of this player are not there for others, and nothing can be bought for this player, given by friends or traded. It leaves what is needed to go: logging in, the export, the deletion, and the sessions for it. Friends stay friends, what was paid still arrives, and so does what support gives. What is large says `needsSecondPerson` in core, together with everything that the team has given alone within 24 hours. Whatever a phone has typed never gets to the team in its own words: the `detail` of a `signal` is ours |
| Pressure | No countdown in a lobby, no "last chance", no message that a friend is waiting for a child. A grown-up may get a mail about an approval, at most one a day |

## Tests

`test/support/world.ts` starts the real app with a database in memory, a clock that you move and pretend stores:

```ts
const world = await startWorld({ env: { INTEGRITY_MODE: 'monitor' } });
const parent = await world.parent();              // a phone with a registered grown-up
const kid = await world.kid(parent);
await kid.ok('POST /v1/player/sync', { body: { rev, commands: kid.queue([{ type: 'tick', activeMs: 0 }]) } });
const answer = await kid.call('GET /v1/shop/orders');   // answer.status, answer.error
await parent.call('GET /v1/me', { nonce: 'used-before' });   // everything about a request can be forged
const mia = await colleague(world, 'support');               // test/support/staff.ts: signed in to the console, with an authenticator app
await mia.phone.ok('GET /admin/api/players');
```

`FAMILIES=200 npx vitest run --project server same-result` plays more random families and compares the server with the phone after every sync.

The same tests run on a real PostgreSQL, each file in a database of its own. GitHub does that after every push:

```bash
docker compose -f infra/compose.test.yml up -d --wait db
TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server --maxWorkers=2
```

The database in memory has one connection, so two people never really meet there. A test that is red only on the real one has found two
requests that meet: run whatever two people can press at the same moment on both. When the job is red, its last step shows who waited for
whom in a circle.

Without docker an installed PostgreSQL 16 does it too. Some cloud containers of agents bring one, switched off. As root:

```bash
pg_lsclusters                     # says: 16 main 5432 down
pg_ctlcluster 16 main start
runuser -u postgres -- psql -c "ALTER ROLE postgres PASSWORD 'test'"
TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:5432/postgres npx vitest run --project server --maxWorkers=2
```

Two requests in one `Promise.all` do not meet yet: the first is often done before the second one has a connection, and a forgotten lock is
found once in thirty runs. `whileChanging` in `test/support/waiting.ts` starts something while the change of somebody else is written, but not
yet committed, and `atOnce` in `test/trades/at-once.ts` keeps several requests at one door until all of them are there. The door opens when
PostgreSQL says that they wait: with a sleep instead, a slow machine turns the test into one that proves nothing. `watchCircles` counts
transactions that had to begin again because two of them waited for each other.

Some things come after the answer: letters, what a family hears of a new child, the line in the log about a wrong password. On a slow machine
they come in the middle of the next step, and the test is red by luck. `await world.settled()` waits for all of that; put it before whatever
compares or empties something. News for the phones travels on a connection of its own: `noticesOf` in `test/friends/support.ts` waits for it,
and `quiet` in `test/live-line/support.ts` for both, before phones open their lines.

## Downloads

`ASSETS_DIR` holds what `npm run assets` has made. The server only hands it out and has no key to sign anything.

| File | Content |
|---|---|
| `manifest.json` | the signed list of all files (`SignedManifest`): the app checks the Ed25519 signature |
| `<path>` or `files/<sha256>` | the files of the list |

Files are served at `/v1/assets/files/<sha256>` to everybody, also to guests, and may be kept for ever: they are no secret, and without a
token nobody knows who loads what. One network (shortened address) gets 20,000 files in an hour, about 140 globes. A new list is noticed
without a restart. Without a folder the list is empty and the app plays with what is built in.

## What the app has to know

- **Queue first**: send what waits on the phone before asking for `GET /v1/player`, in parts of at most 500 commands, oldest first.
- A gift takes its treat from the bag that the server knows: queue first, and then `GET /v1/player`, because the reply brings no `state`.
- A `state` in the reply of a sync replaces the one on the phone; commands that were made meanwhile are played again on top of it.
- Commands from the future are refused, and commands older than seven days when they may have arrived before: the server remembers for eight days which
  ones it has. A family that comes back after weeks without network brings only new ones, however old they are. The time that counts is in the `Date`
  header of every reply.
- A phone whose clock was ahead sends the true time in `at` and beside it, in `shownAt`, what its clock showed. `shownAt` says only who stood there; everything that is
  counted or given once a day follows `at`, and so does the guard. An honest clock sends no `shownAt`.
- `purchases` and `monthlyCapCents` belong to the family and change only through `PUT /v1/family/players/:id/safety`. A higher limit
  counts after 24 hours; the reply shows what counts now, and `nextCap` in `GET /v1/me` what waits.
- A grown-up may correct the name, the figure and the age group of a child: `PATCH /v1/family/players/:id`, only with what has changed. The rules
  of the new age come along, and nothing gets looser by itself. The phone of the child hears it with its next sync.
- An order that nobody has paid counts for this limit for an hour. `DELETE /v1/shop/orders/:id` gives it back at once: call it when the
  payment sheet was closed, never while the store still decides. A late receipt is honoured all the same.
- An order that waits for cash or for the yes of somebody else counts for three days: `POST /v1/shop/orders/:id/waits`, as soon as the store says so.
  Google gives up a payment in cash after three days, Apple a question to the family after one.
  For so long `GET /v1/shop/orders` says `waits: true` to every grown-up of the family, whatever the status. Ask it right before each payment.
- An order is delivered and finished by whatever comes first, the receipt of the phone or Google's own message, and the job `orders` repeats
  what fails. So the phone may hear from Google that its purchase is finished already: once our server says `granted`, that is no error.
  After `receiptUsed` never finish the purchase: somebody may have paid twice, and Google gives only the money of an unfinished one back.
- An address that nobody confirms is forgotten 14 days after the last letter, and the family with it when nobody else is there. Then this phone
  hears `session` (401), like after a logout from afar and after a child was deleted. The server never says which of them it was. The game stays
  on the phone: a grown-up ties it to an account again, or lets it play on without one (`playOn()`), and after that no request leaves it.
- While a player is paused, everything answers `suspended` except the account itself: `GET /v1/me` says it in a field, and export, deletion
  and logout work.
- `clock`, `replay` and `integrity` are worth one more try with a fresh signature. For `slowDown` and `busy` wait `retryAfter` seconds. After a
  `busy` of `POST /v1/device/attest` the same challenge may be sent again: Apple or Google did not answer us. Should the answer be `challenge`
  then, ask for a new one.
