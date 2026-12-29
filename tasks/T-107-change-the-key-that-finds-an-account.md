---
id: T-107
title: Change the key that finds an account, without locking anybody out
phase: 2
tier: sonnet
size: M
area: server
status: open
needs: [T-084]
files: [apps/server/src/lib/crypto.ts, apps/server/src/config.ts, apps/server/src/services/index.ts, apps/server/src/services/accounts.ts, apps/server/src/services/staff.ts, apps/server/src/services/staff-door.ts, apps/server/src/services/support.ts (new), apps/server/src/jobs/keys.ts, apps/server/src/jobs/index.ts, apps/server/src/db/migrations/024_lookup.sql (new), apps/server/src/cli/find-again.ts (new), apps/server/src/cli/index.ts, apps/server/src/cli/seed-demo.ts, apps/server/test/lib.test.ts, apps/server/test/config.test.ts, apps/server/test/jobs.test.ts, apps/server/test/accounts/new-key.test.ts (new), .env.example, infra/README.md]
verify: npx vitest run --project server accounts/ console/ jobs lib config cli
parts: []
---

## Goal
We never store an address in a readable form. An account is found by a hash that is made with the secret `LOOKUP_KEY`. This is the only secret of the server that nobody can change today: `.env.example` says "It can never be changed", `infra/README.md` says "Nobody can log in until somebody writes a repair tool.
There is none yet". Whoever has a copy of the database and this key can test whether a certain mother plays with us. After a leak, or after the file was lost, we need a way that does not lock out every family.

## Read first
- `apps/server/src/lib/crypto.ts`: `parseKeyRing`, `Vault`, `Lookup`. `apps/server/src/config.ts`: every line with `LOOKUP_KEY` and `keys.lookup`
- `apps/server/src/services/accounts.ts`: all calls of `lookup.hash`. `apps/server/src/jobs/keys.ts`: `sealAgain`, the example for this task
- "a new data key" in `apps/server/test/jobs.test.ts`. `infra/README.md`, section "Keys"

## What is there already
- `Lookup.hash(kind, value)`: HMAC-SHA256, base64url. It is used in two ways:

  | For ever | For minutes, up to a day |
  |---|---|
  | `accounts.email_hash` (UNIQUE), `staff.email_hash`, proofs of a yes (T-106), `staff.recovery` (codes of colleagues, `recoveryHash` in `staff-door.ts`) | `pair_codes.code_hash` (10 minutes), keys in `attempts`: `login:`, `mail:`, `age:`, `staff:`, `friend:` |
- **The address itself is there, encrypted:** `accounts.email_enc` with the context `email:<player id>`; the console accounts have one, too. So the hash of an address can be made again, also when the old key is lost. **Not the recovery codes:** they are random, and only their owner has them
- `LOOKUP_KEY` is one value in base64 without a name (`parseKeyRing(`lookup:${…}`)`). `DATA_KEYS` and `PASSWORD_PEPPERS` are lists `id:base64,id:base64`, newest first, so that two servers with different versions can run side by side
- `startWorld({ db: world.db, env: { LOOKUP_KEY: … } })` starts a second server on the same database: that is how this change is tested
- `withServer(config, …)` and `withDb` for commands, one file each, one entry in `COMMANDS`

## Steps
1. **A list instead of one key.** Every part is `id:base64`; a part without `:` gets the id `lookup`, so all existing files stay valid. `config.keys.lookup` becomes a `KeyRing`. The checks for a missing or weak key hold for each part.
2. **`Lookup`** gets the ring: `hash(kind, value)` = with the newest key, for everything that is written; `hashes(kind, value): string[]` = with every key, newest first, for everything that is searched; `newestId`.
3. **Search with all keys.** `email_hash = ANY($1)`: log-in, forgotten password, "somebody registers a known address", `seed-demo.ts`, the console (its log-in, `add`, the search in `support.ts`). Pairing codes: the same with `code_hash`. A recovery code fits when its hash with any of the keys is in `staff.recovery`. Counters in `attempts` use only the newest hash: they begin again at zero once, which is
   harmless.
   **Register:** the unique index cannot see an old hash. Before the insert, in the same transaction: `pg_advisory_xact_lock(hashtext($1))` with the newest hash, then `SELECT 1 … = ANY(hashes)` → `emailTaken`. `ON CONFLICT DO NOTHING` stays as it is.
4. **`024_lookup.sql`**: `accounts.email_hash_by TEXT` and `staff.email_hash_by TEXT` (the id of the key; NULL = from before), written together with every new hash. Not a number below 020: a new database takes the files in the order of their numbers, and the table `staff` comes with `020_staff.sql`.
5. **`findAgain(base, limit)`** in `jobs/keys.ts`: rows with `email_hash_by IS DISTINCT FROM newestId`, open the address, write the new hash and the id, only when `email_enc` is still the same. A unique violation means that somebody has two accounts with one address: leave the row, count it, name only the id of the player in the log.
   Result: `"120 addresses hashed with the new key, 0 left"`. A job `look-up key` every hour, 500 rows like its neighbour.
6. **`game find-again`**: the same without a limit, for the day on which the key was lost: families cannot log in until it is through. Prints the number, ends with 1 when rows are left.
7. **Documents.** `infra/README.md`, table "Keys": the two sentences about `lookup_key` go. After "A new key for the data": *A new key for finding accounts*, the same three steps with `lookup_key`, and *The key is lost*: new key, `deploy.sh`, `game find-again`, everybody who is logged in stays logged in. In both cases: when the old key is gone, the recovery codes of our colleagues are gone, too; each links the authenticator app again and gets new ones. `.env.example`: same form as `DATA_KEYS`.
   Old keys stay in the vault for three years, because the proofs of T-106 can only be found with the key of their time.
8. **Tests** (`new-key.test.ts`): three servers one after the other on one database: `old`, `new,old`, `new`. In each: log in, wrong password, forgotten password, register with a known address (`emailTaken`), a pairing code that was made one server before. Two servers at the same time with `old,new` and `new,old`. `findAgain` twice; an address that was changed in between;
   lost key: only `new`, nobody can log in, `find-again`, everybody can. The same for a colleague of the console, with a recovery code that was made two servers before (refused by the third). `lib.test.ts`: the old form of the setting, a list, two equal ids.

## Easy to get wrong
- Order of the change with two servers: first **both** know the new key as second one, then it moves to the front, then the old one goes. With "newest first" from the start, the older server could not find an account that the newer one has just created
- Never compare hashes in JavaScript with `===` in a loop over all accounts: the database does the search, so the time of the answer says nothing
- The answer for an unknown address and a wrong password stays the same, also in its duration: one query with `ANY`, not one query per key
- The migration must not rewrite the table: two columns that may be NULL
- No address in a log, a result of a job or an error
- `Lookup` is also used by T-080 or later for other kinds: `grep -rn "lookup\." apps/server/src` and look at every line

## Done when
- [ ] The test with three servers is green, on both databases (`TEST_DATABASE_URL`, see the README of the server)
- [ ] `infra/README.md` has no secret left that cannot be changed
- [ ] The three steps were played once on staging, and an existing test family can still log in
- [ ] A second agent has read `accounts.ts` and looked for a way to register the same address twice during the change
- [ ] `npm run check` is green
