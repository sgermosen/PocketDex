---
id: T-299
title: Bring an owner who has only our documents from the first clone to the first families
phase: 2
tier: sonnet
size: M
area: ops
status: taken
since: 2026-12-30 13:39
by: 2026-12-30-a
needs: []
files: [README.md, infra/setup.sh, infra/deploy.sh, infra/production.env.example, infra/compose.production.yml, infra/test.sh, infra/README.md, docs/DEPLOYMENT.md, docs/store/REVIEW_NOTES.md, docs/store/README.md, tools/release/play-upload.mjs, tools/test/play-upload.test.ts, .github/workflows/release.yml, apps/mobile/eas.json]
verify: node tools/tasks.mjs check && npx vitest run --project tools play-upload documents
parts: []
---

## Goal
On 30 December 2026 somebody played the owner: a fresh clone, no question allowed, only our documents, from the first `npm ci` to the first families with a test version. Most of it works. These are the places where this person stopped, guessed, or believed that
something was ready although it was not. An owner who stumbles here loses days, and most of these places are seen only at the very end, with families waiting.

## Read first
- `docs/DEPLOYMENT.md` from the first line to the last, as if you knew nothing. `infra/README.md`. T-160, T-119 (step 4), T-118, T-116

## Steps
**A. In files that are free: being repaired now, together with what three small models stumbled over**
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
14. GitHub asks for the "yes" more than once: at once for the key of the models, and again after about an hour, when the charter was played, for the apps. Not seen by anybody yet: look at it in the first real *send*.
15. A table "What it costs a month": two rented machines, one for the copies, domain, mail, alarm, the machine for the maps (days, twice a year), and once: lawyer, insurance. With the day on which somebody looked the numbers up, or "ask for an offer".
16. A table "What ends, and when" after "Keys" in `infra/README.md`: Apple's membership, the paid apps agreement, builds in TestFlight, the token for the registry, the domain, the target API of Google, the restore drill, the list of eclipses (2030).
17. `infra/README.md`, "Commands for every day": what to do when a family asks to be deleted. No command: open `/link/leave`, type the address of its account, the parent decides in the letter (`docs/legal/SAFETY_CONCEPT.md` has the whole answer).
18. `infra/README.md`, copies on a second machine: nobody says how the user `copy` and its key come to be. `restrict,command="rrsync -ro …"` in `authorized_keys`, and "look on the next day whether there are files". Somebody has to try it once.
19. `infra/test.sh` plays the life of a staging server only. `setup.sh production`, `compose.production.yml`, `check.sh` and `deploy.sh` have never run on GitHub: play them too, with a second name of the same image and with a broken one, and look that the old one answers.
20. Small ones: both passwords of the Android key are the same one; `keytool` needs a JDK; `jq` belongs into 2.2 step 2; one name for the place of `GOOGLE_CERT_SHA256`; `BUILD_NUMBER` in way B (see 6); `docs/store/README.md` 5: all products but `cloud_rides_5`.

## Easy to get wrong
- Four of these sentences come from reports of other developers or from memory, because nobody has an account yet: 3, 10, 14, and the days in 16. Look for the page of Apple, Google or GitHub that says it, and put the link beside it. What no page says stays "reported, not tried"
- The owner reads this once and under pressure. A tool that says what is missing is worth more than a further sentence. Nothing is said twice

## Done when
- [ ] Somebody who did not write it follows `docs/DEPLOYMENT.md` on a fresh clone, up to the first place that needs a real account, and stops nowhere
- [ ] `infra/test.sh` starts production, changes the version and comes back from a broken one, green on GitHub
- [ ] Every sentence about a store or GitHub in 3, 10, 14 and 16 has its source beside it, or says that nobody has tried it

## Where it stands
Since 13:40 UTC on 30 December part A is in work. Part B begins when T-099, T-106, T-112 and T-298 have let go of their files.
