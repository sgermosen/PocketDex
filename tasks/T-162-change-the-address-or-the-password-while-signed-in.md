---
id: T-162
title: Let a grown-up change the address or the password while signed in
phase: 2
tier: sonnet
size: M
area: server
status: open
needs: [T-072, T-079, T-080, T-107]
files: [packages/core/src/api.ts, packages/core/src/routes.ts, apps/server/src/db/migrations/025_address.sql (new), apps/server/src/routes/auth.ts, apps/server/src/services/accounts.ts, apps/server/src/mail/templates.ts, apps/server/src/mail/texts.ts, apps/server/test/accounts/changes.test.ts (new), apps/server/README.md, apps/mobile/src/state/session/store.ts, apps/mobile/src/features/account/*, packages/i18n/src/en/account.ts, packages/i18n/src/es/account.ts, e2e/account.spec.ts (new), docs/legal/DATA_MAP.md]
verify: npx vitest run --project server accounts/ && npx vitest run --project mobile session && npm run e2e -- account
parts: []
---

## Goal
A family gets a new address, or a password was seen by somebody. Today a new password works only through *New password* and a letter, and a new address does not work at all: whoever loses the old one loses the account. The privacy notice promises that data can be corrected (section 7), and the address is part of it.

## Read first
- `apps/server/src/services/accounts.ts`: `needPassword`, `newLink`, `reset`, `tellOwner`; `sessions.revokeAll`; `attempts` with `LIMITS`
- `apps/server/src/db/migrations/001_accounts.sql`: `accounts`, `email_tokens` (`purpose` allows only `verify` and `reset`)
- `tasks/T-107-*.md`: how an address is looked up after it, and `tasks/T-072-*.md`, step 7 *Manage*: where the buttons go

## Steps
1. **Password.** `POST /v1/auth/password { password, next }`, grown-ups only. `needPassword`, the same rules as at the registration, all **other** sessions end, this one stays. A letter to the address: *"The password of your family account was changed. It was not you? Then choose a new one here."* with a `reset` link.
2. **Address.** `POST /v1/auth/email { password, email }`: `needPassword`, then a letter to the **new** address with a link (24 hours, purpose `change`, the new address sealed in the row), and a letter **without** a link to the old one: *"Somebody wants to change the address of your family account. It was not you? Choose a new password."*
   Nothing changes before the link is opened. Opening it sets the address, its lookup value and `verified_at`, deletes all other links of the account, and tells the family by a notice.
   When the new address has an account already, the answer is the same as always, and `tellOwner` writes to that address. The app says: *"We have written to the new address."*
3. **Migration 025**: `purpose` allows `change`, a column for the sealed new address that is empty for all other purposes. A foundation number (001 to 009) would run before 010 on a new database, and all of them are given away.
4. **Not here: a new friend code.** One route makes it, for a grown-up and for a child of the family: [T-145](T-145-give-a-friend-a-new-code-and-let-a-no-stay-a-no.md), step 1. Both tasks had planned it until 30 December.
5. **App**, on the page *Manage*: two rows *Address* and *Password* below *What we have*, each with a page of its own like `Leave`.
6. Tests: a wrong password counts like at the log in; the link of another account; a second change before the first link was opened (only the last one works); both letters in both languages; a child as the caller is refused; the old address finds nothing any more, *New password* with it stays silent.

## Easy to get wrong
- The order protects against somebody who holds an unlocked phone: password first, letter to the old address **before** anything changes.
- Never answer differently for an address that we know.
- After T-107 the lookup value of an address depends on the key of that day: use `base.lookup` like the registration does, never a hash of your own.
- The new address is personal data as well: sealed in the row, gone when the link has run out (the same job that deletes old links), named in `DATA_MAP`.

## Done when
- [ ] A family changes address and password, and signs in with both on another phone
- [ ] Each step of a thief with an unlocked phone ends at the password, and the owner gets a letter
- [ ] `apps/server/README.md` ("What the app has to know") names both routes
