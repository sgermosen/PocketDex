---
id: T-299
title: Bring an owner who has only our documents from the first clone to the first families
phase: 2
tier: sonnet
size: M
area: ops
status: done
needs: []
files: [README.md, infra/setup.sh, infra/deploy.sh, infra/production.env.example, infra/test.sh, infra/test-production.sh (new), infra/compose.base.yml, infra/compose.staging.yml, .github/workflows/containers.yml, infra/README.md, docs/DEPLOYMENT.md, docs/store/REVIEW_NOTES.md, docs/store/README.md, tools/release/play-upload.mjs, tools/release/ios-rights.sh (new), tools/test/ios-rights.test.ts (new), tools/release/ready.mjs (new), tools/test/ready.test.ts (new), tools/test/first-start.test.ts, tools/test/play-upload.test.ts, .github/workflows/release.yml, apps/mobile/eas.json, tasks/T-119-settle-what-only-the-owner-can-settle.md, .env.example]
verify: node tools/tasks.mjs check && npx vitest run --project tools play-upload documents first-start ios-rights ready
parts: []
---

## Goal
On 30 December 2026 somebody played the owner: a fresh clone, no question allowed, only our documents, from the first `npm ci` to the first families with a test version. Most of it works. These are the places where this person stopped, guessed, or believed that
something was ready although it was not. An owner who stumbles here loses days, and most of these places are seen only at the very end, with families waiting.

## Read first
- `docs/DEPLOYMENT.md` from the first line to the last, as if you knew nothing. `infra/README.md`. T-160, T-119 (step 4), T-118, T-116

## Steps
**A. Repaired on 30 December, see *Where it stands***
1. `infra/setup.sh production` says "nothing, you can start it" while letters would come from `hello@example.com`, no alarm is set (`CHECK_PING_URL`), everybody can open the sign-in page of the console (`ADMIN_NETWORKS`) and the image is not the one that GitHub has published (`SERVER_IMAGE`). It has to name all four.
2. `infra/deploy.sh` looks for the image on the machine first and never asks the registry again: an image that was built there by accident, without models, stays for ever. Always fetch a name with a slash, use the local copy only when that fails, and say so.
3. `tools/release/play-upload.mjs` sends `completed`. Developers report that Google refuses this until the app has been published for the first time ("Only releases with status draft may be created on draft app"). When this answer comes: send the same release once more as `draft` and say where a person presses the button.
4. `README.md`: how to get into the console on the own computer (it wants an account, and `create-admin` fails while the game runs); ffmpeg; `npm ci` before `npx playwright install chromium`; Windows only inside of WSL; never `npm audit fix --force`.
5. `docs/store/REVIEW_NOTES.md` promises seven products to the testers, but `cloud_rides_5` is off at the launch: six, and all six together cost 24.94.
6. `apps/mobile/eas.json` begins with build number 1. Builds from GitHub are above 1,000 already (`run_number` of `release.yml`), and a store takes only a higher one.

**B. In files that others hold: after T-099, T-106, T-112 and T-298**
7. `docs/DEPLOYMENT.md`, "Start these today", first box: the default branch (T-160). Until it is changed a clone brings the demo of 2020, and no workflow has the button *Run workflow*. In 2.2 and 2.5: `git clone --branch <the shared branch>`.
8. `infra/compose.production.yml`: take `build` away from both servers (`build: !reset null`), so that a registry that says "denied" stops the start instead of building an image without models on the machine of the families. In 6.3 before `up`: `docker pull ghcr.io/OWNER/REPO/server:1.0.0   # denied? 6.2, step 2`.
9. A new section "4a. The first families": production runs (6), the legal texts are approved, *send* with track `alpha` also for eight families (`STRICT` in `release.yml` is off only for `internal`, and that track is meant for the own team), TestFlight with people from outside, Google's closed test, links to T-119 D and T-004. T-119 step 4 says "internal track": correct it.
10. 3.2, line 8: the key for uploads probably needs the role **Admin**. The job lets Apple make the certificate with this key, and developers report that *App Manager* is refused with "Cloud signing permission error". The role of a key cannot be changed afterwards. The same words in the header of `release.yml`.
11. Section 5 wants a purchase on a real phone against staging, but no app that the document describes can do that: the build for the test track talks to production, and the app of 2.3 only pretends to pay. Say which one: set the repository variable `API_URL` to staging, *send* to `internal`, buy, set it back, send again. In `staging.env` the providers and both key files.
12. Before every *send*: `npm run content:check -- --freeze`, then commit and push `packages/content/released-ids.json`. Without it the job ends red. Let the rehearsal look at it too, as a warning.
13. Before the first *send*: `version` in `apps/mobile/package.json` (1.0.0). After a version is in the store Apple takes only a higher number (T-118 builds more). In "New version" of `infra/README.md` too.
14. GitHub asks for the "yes" more than once: at once for the key of the models, and again after about an hour, when the charter was played, for the apps. One yes releases every job that waits at that moment. A job waits at most 30 days. Not seen by anybody yet: look at it in the first real *send*.
15. A table "What it costs a month": two rented machines, one for the copies, domain, mail, alarm, the machine for the maps (days, twice a year), and once: lawyer, insurance. With the day on which somebody looked the numbers up, or "ask for an offer".
16. A table "What ends, and when" after "Keys" in `infra/README.md`: Apple's membership, the paid apps agreement, builds in TestFlight, the token for the registry, the domain, the target API of Google, the restore drill, the list of eclipses (2030).
17. `infra/README.md`, "Commands for every day": what to do when a family asks to be deleted. No command: open `/link/leave`, type the address of its account, the parent decides in the letter (`docs/legal/SAFETY_CONCEPT.md` has the whole answer).
18. `infra/README.md`, copies on a second machine: nobody says how the user `copy` and its key come to be. `restrict,command="rrsync -ro …"` in `authorized_keys`, and "look on the next day whether there are files". Somebody has to try it once.
19. `infra/test.sh` plays the life of a staging server only. `setup.sh production`, `compose.production.yml`, `check.sh` and `deploy.sh` have never run on GitHub: play them too, with a second name of the same image and with a broken one, and look that the old one answers.
20. `release.yml` archives the iPhone app with automatic signing on a machine that is new every time. Developers report three stumbling blocks there: it asks for a *development* profile and fails when the team has no registered device, it makes a new development certificate in every run, and somebody at Apple
   wrote that the key of the API works for exporting only, not for archiving. The way that others took: archive with `CODE_SIGNING_ALLOWED=NO` (the rehearsal does exactly this and is green), and sign only in `-exportArchive`. Then the entitlements have to be added again before the export:
   look into the finished app for all of them (`codesign -d --entitlements`), because an app without them loses the check against forged devices and says nothing. No account, no proof: build it so that both ways are one variable apart, and say in the header which one was tried.
21. Small ones: both passwords of the Android key are the same one; `keytool` needs a JDK; `jq` belongs into 2.2 step 2; one name for the place of `GOOGLE_CERT_SHA256`; `BUILD_NUMBER` in way B (see 6); `docs/store/README.md` 5: all products but `cloud_rides_5`.

## Easy to get wrong
- What no page of Apple, Google or GitHub says is written as "reported, not tried", with its link. The section *What the pages say* has all that was found
- The owner reads this once and under pressure. A tool that says what is missing is worth more than a further sentence. Nothing is said twice

## Done when
- [x] Somebody who did not write it follows `docs/DEPLOYMENT.md` on a fresh clone, up to the first place that needs a real account, and stops nowhere
- [x] `infra/test.sh` starts production, changes the version and comes back from a broken one, green on GitHub
- [x] Every sentence about a store or GitHub in 3, 10, 14, 16 and 20 has its source beside it, or says that nobody has tried it

## Where it stands
Part A is done since 30 December, 13:55 UTC. `tools/test/first-start.test.ts` plays `setup.sh production` and `deploy.sh` with stand-ins for Docker, `play-upload.test.ts` a Google that takes only drafts, `promises.test.ts` counts the products in the notes for the testers.
In `eas.json` the number is a sentence now: whoever forgets to replace it is stopped by `app.config.ts` before the build. Part B, 20 loses the place of `GOOGLE_CERT_SHA256` in `production.env.example`; the same words still stand in `.env.example`.

**Part B, 30 December, 14:35 UTC: everything is built that could be built without two files of T-106** (`infra/README.md`, `.env.example`). What belongs into them (steps 13, 16, 17, 18, 19 and 21, one line or table each) is ready to paste in [T-319](T-319-tell-the-running-of-the-servers-what-the-way.md), which waits for T-106.
- **Step 8** needed no paste: the server's `build` moved from `compose.base.yml` to `compose.staging.yml`, so production has nothing to build. `build: !reset null` in `x-server` does nothing in Compose 2.40 (tried).
- **Step 19:** `infra/test-production.sh`, called by `infra/test.sh`: `setup.sh` names what is missing, a version that does not exist stops the start, first start, `check.sh` misses models and maps, a new version, one that cannot change the database, one that does not start. Meanwhile somebody asks all the time.
  Green on Intel and ARM: [run of 14:28 UTC](https://github.com/sgermosen/PocketDex/actions/runs/52770154100).
- **Step 20:** `release.yml` archives without a signature and signs on the way out (`IOS_SIGNING` = `archive` is the old way). `tools/release/ios-rights.sh` gives the archive its entitlements back and looks for them again in the finished `.ipa` before anything is uploaded. The rehearsal does both halves that need no account.
  **Not seen on a Mac yet:** look at the step *The archive remembers …* in the next rehearsal.
- **Steps 7, 9 to 15, 21** are in `docs/DEPLOYMENT.md`, `docs/store/README.md`, `release.yml` and T-119. The first families are 6.5 and not 4a: they need production, and an owner reads from above to below. Prices of machines, mail and alarm: *ask for an offer*, because none of these pages opened here.
- **Step 18** was tried on 30 December with a real `sshd`: the line of today in `infra/README.md` does **not** work with `rrsync`, whose paths begin at its own folder.

**Looked at by 2026-12-30-a** (somebody who had not built it, 30 December, 14:36 UTC). Played the owner on a fresh clone: 1.1 with all models, the server of 1.3, 2.1 with stand-ins for Docker, 3.5, `brand.json` with own names (2,591 tests stay green), version 1.0.0, frozen ids, the legal forms. Read the rest with a finger on every line. Repaired:
- **Where one stopped:** 1.1 did not install the browser that draws the models; 1.2 met the port of 1.1; a folder in `/srv` belongs to `root`; `production.env` was asked for long before it exists; no command brought the key files to the machine; a password with `@` in `smtp_url`; the whole line `ASSET_SIGNING_KEY=…` instead of the key; an
  address at home that changes. A second person who says "yes", what a public package means, and the page for a bad version on a Saturday evening are new. GitHub's own pages could be read this time (its public source), so they are linked. The hints from T-173 (grey apps, the charter in ways B and C) are in.
- **`release.yml`:** a line break behind a password was found after an hour or two ("keystore password was incorrect", tried). `tools/release/ready.mjs` names it in the first minute, with everything else that is missing or cannot be right. A waiting *send* was thrown out by the next push: it has a group of its own now.
- **`setup.sh`, `deploy.sh`:** a name with capital letters (this project has some) passed as "you can start it"; "APPLE_..." names each empty line now; the private key of the backups on the server is noticed; a full disk stops before any server is touched and says so. Each with a test.
- **`infra/test-production.sh`** proved less than it said: a server that did not answer was left out of the comparison, "nothing is built here" was also green for any other mistake, and so was "the broken version is stopped". It switches a server off at its end now and wants to be told.
  [Run of 14:56 UTC](https://github.com/sgermosen/PocketDex/actions/runs/52775139841), log read on Intel and ARM: 51 to 81 questions during each update, none without an answer.

**Still open, and where:** the two files of T-106 are [T-319](T-319-tell-the-running-of-the-servers-what-the-way.md). Nobody has an account, so signing for Apple, the first upload to Google and the "yes" of GitHub are unseen. `ios-rights.sh` has not run on a Mac: the next rehearsal shows it (T-173).

## What the pages say
Looked up on 30 December 2026. *Page* was read. *Excerpt* is an official page that only a search engine showed us (`support.google.com`, `developers.google.com`): open it once before you repeat it. *Reported* is said by developers.

| For step | What is true | Source |
|---|---|---|
| 3 | On every track but `internal` Google takes only drafts until a person has rolled out the first release there by hand. `internal` takes finished ones since about 14 May 2026 | Reported: [caper](https://github.com/joswayski/caper/pull/535), [ShipLean](https://github.com/ShipLean/ShipLean/pull/120), [fastlane](https://github.com/fastlane/fastlane/pull/29999) |
| 3 | The very first bundle may have to be uploaded by hand | Excerpt: [edits](https://developers.google.com/android-publisher/edits). Reported the other way round in July 2026: [expo](https://github.com/expo/expo/pull/47681) |
| 10 | Only the Account Holder and an Admin may sign with the certificate that Apple keeps. It has to be a *team* key, and its role cannot be changed later: revoke it and make a new one | Page: [roles](https://developer.apple.com/documentation/appstoreconnectapi/userrole), [keys](https://developer.apple.com/documentation/appstoreconnectapi/creating-api-keys-for-app-store-connect-api), [changing](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api) |
| 10 | A key with *App Manager* ends with "Cloud signing permission error" | Reported: [2026](https://github.com/keodaniel/tifftok/pull/32), [at Apple](https://developer.apple.com/forums/thread/698117) |
| 14 | A waiting job fails after 30 days, a whole run may last 35. Required reviewers on a free plan exist only in a public repository. Only a job that names the environment gets its secrets | Page: [limits](https://docs.github.com/en/actions/reference/limits), [environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) |
| 14 | One yes releases all jobs that wait at that moment, a later one asks again | Reported: [measured on 27 December 2026](https://github.com/wyrd-company/intentional-release/blob/main/docs/assumptions/environment-approval-holds-a-job-until-reviewed.yml), [discussion](https://github.com/orgs/community/discussions/174381) |
| 9, 16 | TestFlight: a build lasts 90 days. Up to 10,000 people from outside, after a group, a description, an address for answers, contact data and a look by Apple. The first build gets the full look | Page: [overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview), [from outside](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers) |
| 9 | Google: a *personal* account from after 13 November 2023 needs 12 testers for 14 days without a break before it may publish. Organisations are not named in the rule, one user reports the opposite | Excerpt: [the rule](https://support.google.com/googleplay/android-developer/answer/14151465) |
| 16 | Apple's membership renews by itself only when *Auto-renew* is on, and only in about 30 countries. When it ends nobody can load the app any more; installed ones go on. The agreement for paid apps has to be accepted again after a gap and after every new version of it | Page: [renewal](https://developer.apple.com/support/renewal/), [agreements](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements) |
| 16 | Google: API 36 since 31 August 2026 (we build for 36), API 37 from August 2027 | Page: [target API](https://developer.android.com/google/play/requirements/target-sdk), [2027](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards) |
| 15 | Google's share: the 15 % are not automatic, an *Account Group* has to be made and its terms accepted. Since 30 June 2026 in the EEA, the UK and the US 10 % on the first million a year, and 5 % more when Google takes the payment | Excerpt: [15 %](https://support.google.com/googleplay/android-developer/answer/10632485). Page: [2026](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play) |
| 20 | Archiving with automatic signing on a new machine | Reported: [no device](https://github.com/apohor/rivolt/pull/781), [new certificates](https://github.com/nasa9084/kanaria/pull/4), [an engineer of Apple, 2024](https://developer.apple.com/forums/thread/763225), [the way out](https://github.com/sarbloc/ardaas-app/pull/145) |
| 15, 20 | Read by the builder of part B: [fee at Apple](https://developer.apple.com/support/enrollment/), [fees at Google](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play), [versions only go up](https://developer.apple.com/library/archive/technotes/tn2420/_index.html) (page of 2017). Three projects sign the archive ad hoc and look into the `.ipa`, none shows an upload that worked: [1](https://github.com/marmot-protocol/whitenoise-ios/pull/1453), [2](https://github.com/Nicolapps/let-it-go/pull/5), [3](https://github.com/alexberardi/jarvis-node-mobile/pull/225) | As it says |
| Dates | 27 January 2027: the form for the precise location. April 2027: new games need three pictures from a foldable device. August 2027: games have to fit large screens, "Tier 3" | Page: [location](https://developer.android.com/distribute/play-policies), [foldables](https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play) |

**Seen from outside** (2026-12-29-a, T-173, 14:30 UTC), because you have both files in your hands:
- **`release.yml`, step 20:** whatever job sends to a store keeps `texts` and `charter` under `needs`, and gets no `always()` and no `!cancelled()` in its `if`: with one of these words it starts although the charter is red. `charter.test.ts` notices the first and not yet the second; the patch for it stands at the end of T-173. Your change of 14:27 keeps both, we have looked.
- **`docs/DEPLOYMENT.md`, 4, ways B and C** never ask for the charter. Only way A plays its browser tests, and `npm run check` is asked for before the *first* build only. First line of both blocks: `npm test && npm run e2e -- encounter globe outing store   # docs/ENGAGEMENT.md is a release gate. GitHub asks before every send, here nobody does`
- **The same section, way A, after step 4,** for the evening on which it happens: *"**_Google Play_ and _App Store_ are grey, and nothing was sent:** a test of the charter is red. Open _Store texts and charter_ or the red part of _Charter in a browser_, the end of its log names the test. The release waits until that is repaired; _Re-run failed jobs_ helps only when the machine was at fault."*
