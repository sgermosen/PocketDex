---
id: T-143
title: Ask an owner for the password before the team changes
phase: 2
tier: sonnet
size: M
area: admin
status: taken
since: 2026-12-30 15:47
by: 2026-12-29-a
needs: [T-084, T-085, T-086]
files: [packages/core/src/routes.ts, apps/server/src/services/staff.ts, apps/server/src/routes/console-team.ts, apps/server/test/support/staff.ts, apps/server/test/console/support.ts, apps/server/test/console/team.test.ts, apps/server/test/console/attacks.test.ts, apps/server/test/console/guesses.test.ts, apps/server/test/console/audit.test.ts, apps/admin/src/pages/staff/add-dialog.tsx, apps/admin/src/pages/staff/edit-dialog.tsx, apps/admin/src/pages/staff/own-password.tsx (new), apps/admin/src/pages/staff/texts.ts, apps/admin/test/fake/handlers.ts, apps/admin/test/fake-server.test.ts, apps/admin/test/walk/flows-basics.cjs, docs/SECURITY.md]
verify: npx vitest run --project server console/ && npx vitest run --project admin
parts: []
---

## Goal
Somebody sits down at a computer that an owner has left open. For at most eight hours this person can do what the owner may, and every step stands in the log. But two requests are enough for a way in that stays: invite somebody as an owner, or give another owner a new one-time password, unlink the app, and sign in as this person. Then one thief is
two people, and the rule "a large gift needs a second person" (T-085) is worth nothing. Linking another app asks for the password since 30 December, for the same reason. The team needs the same.
This is about thieves. An owner of bad will can always invite a second account of their own; only the log shows that, so somebody else should read it from time to time.

## Read first
- `apps/server/src/services/staff.ts`: `linkApp`, `checkPassword`, `lockTeam`, `invite`, `change`. "a stolen session" in `apps/server/test/console/attacks.test.ts`
- `apps/admin/src/pages/sign-in/link-app.tsx`: how a page asks for the password and tells a wrong one from everything else
- `apps/admin/src/pages/staff/edit-dialog.tsx`: five ways to change somebody, three of them with a `ConfirmDialog` (it takes `children`)

## What is there already
- `checkPassword(staffId, typed)`: the slow check, six wrong guesses in 15 minutes together with those of "My account", the answer `credentials`. It returns the row, so the transaction can ask whether this password is still the right one
- `lockTeam(t, by)`: locks the owners, asks whether the person is one of them and still signed in. The third question belongs here

## Steps
1. **Contract:** `password: string` in the body of `POST /admin/api/staff` and `PATCH /admin/api/staff/:id`. Not optional: a page that forgets it has to fail in a test and not in front of a person.
2. **Server:** `invite` and `change` call `checkPassword(by.staffId, password)` before anything else. `lockTeam` reads `id, password_hash` of the owners and refuses with `credentials` when the hash of the person is not the one that was checked. `add` on the command line stays as it is.
3. **Console:** `own-password.tsx`, one `PasswordField` *Your own password* with the hint *So that nobody can change the team while you are away from your computer.* It stands in the dialog for adding, beside the button that saves a role or switches somebody on again, and in the three questions. The button of each stays off while it is empty. The password
   is forgotten when the dialog closes, and after every no.
4. **Pretend server** and its test learn it. The walk `team` types it.
5. **Tests:** both routes without a password (400), with a wrong one and with the one of somebody else (`credentials`, and nothing has changed), with the right one; a password that was right until a moment ago; six wrong ones over all four places together. A stolen session cannot make a second owner.
6. **SECURITY.md**, row *Admin console*: "another app only with the password" becomes "another app and every change of the team only with the password".

## Easy to get wrong
- **The password must not reach the log.** `change` writes the whole body into `audit` today. Take the password out before anything else sees the body, and let `audit.test.ts` look for it in every table and in `world.log`
- `credentials` is a 401, like a session that has ended. The page must not send the person to the log-in for a typing mistake: `failure.code` tells them apart
- The order of the noes: `credentials` comes before `notFound`, `emailTaken` and `conflict`. Otherwise a stolen session could still find out who has an account
- A password manager wants to fill in the first password that it sees: `autoComplete="current-password"`, and `off` for the address of the new colleague, as it is today

## Done when
- [ ] With nothing but the session of an owner nobody can be invited, changed, switched off or on: seen in a test for each of the five changes
- [ ] The password is in no line of `audit`, in no table and not in the log of the server
- [ ] The dialogs have been looked at in light and dark, also with a wrong password
- [ ] Somebody else has tried to change the team without the password

## Where it stands
Not begun. It was only reserved, and given back on 30 December when the owner paused the work.

**Seen from outside** (2026-12-29-a, 30 December): the limits of a route of the console count each **session** and each network (`by` in `apps/server/src/http/route.ts`), never the person. Whoever signs in twice may try twice as often. When this task asks for the password, let its limit count by the member of the staff.
