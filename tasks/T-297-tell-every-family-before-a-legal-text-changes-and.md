---
id: T-297
title: Tell every family before a legal text changes, and ask again when a yes is too old
phase: 3
tier: opus
size: M
area: server
status: open
needs: [T-106]
files: [apps/server/src/cli/letter-to-all.ts (new), apps/server/src/cli/index.ts, apps/server/src/services/consents.ts, apps/server/src/services/consent-versions.ts, apps/server/src/mail/texts.ts, apps/server/src/mail/templates.ts, apps/server/test/cli.test.ts, apps/server/test/accounts/consent.test.ts, apps/mobile/src/features/account/*, packages/i18n/src/en/account.ts, packages/i18n/src/es/account.ts, infra/README.md, docs/legal/DATA_MAP.md, docs/legal/README.md]
verify: npx vitest run --project server accounts/ cli && npx vitest run --project mobile account && npm run e2e -- account
parts: []
---

## Goal
Privacy notice (section 11) and terms (section 10) promise: *we tell you in the app and by email at least 30 days before*, and *if we want to store more about your child or use it for something new, we ask you again*. Nothing can do either of these today.
It is not needed for the launch. It is needed before the first change after it, and then it is too late to build it calmly.

## Read first
- `docs/legal/{en,es}/privacy-notice.md` section 11, `terms-of-use.md` section 10, `docs/legal/README.md` (how a text gets a new version)
- `apps/server/src/services/consent-versions.ts`, `services/consents.ts`, `cli/second-letter.ts`, `cli/command.ts`: the pattern for a command. The outbox (`jobs/`) sends slowly and tries again
- What T-106 has built: the new yes on `/link/consent`

## Steps
1. **`game letter-to-all <name of the text> [--dry-run] [--to <address>]`.** The text is a file of the repository in every language (`apps/server/src/mail/…`, reviewed like code): nobody types a letter to ten thousand families into a terminal. `--dry-run` says how many letters in which language and shows the first one; `--to` sends one to the operator.
   Without either it asks the operator to type the number of letters. Every confirmed grown-up gets one, in their own language, through the outbox, at a pace that the mail provider allows. **Twice is once:** the name of the text and the account are the key, so a command that was cut off goes on where it stopped
2. **The app says it, too:** a quiet line in the grown-ups' room, with the day and a link to the new text, until somebody has opened it. Never for a child, never over the game
3. **A yes that is too old.** `CONSENT_VERSIONS` gets a mark for a version that needs a new yes (a new purpose, more data), and none when only words became clearer. When the yes for a child is older than the last marked version, the grown-up is asked in the letter and in the grown-ups' room, on the page of T-106. **No answer changes nothing that was allowed before:**
   only what is new stays off for this child. Nobody is threatened, and no child is locked out because a parent has not read a letter
4. Rows in DATA_MAP for what is stored (who got which letter, until when), a paragraph in `infra/README.md` for the operator: in which order (text, dry run, own address, all, thirty days, new version)

## Easy to get wrong
- An address that nobody has confirmed gets nothing: it may belong to a stranger
- Whoever has asked to be deleted gets the letter as well, as long as the account can still come back
- Two servers run the outbox: the lease of `jobs/runner.ts` decides who sends
- The log never holds an address, and never the number of a family

## Done when
- [ ] A thousand invented families with two languages get one letter each, also when the command is stopped in the middle and started again
- [ ] A child whose yes is older than a marked version plays on, and the new thing stays off until somebody says yes
- [ ] The page in the grown-ups' room was looked at in both languages, also with letters of 2.0

## Where it stands
Nobody has begun. Found on 30 December 2026 by the look at everything that protects a child.
