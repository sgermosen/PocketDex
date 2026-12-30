---
id: T-101
title: Put the signed models into the server image, and notice when they are missing
phase: 2
tier: sonnet
size: M
area: ops
status: taken
since: 2026-12-30 00:08
by: 2026-12-29-a
needs: [T-019]
files: [.github/workflows/containers.yml, .github/workflows/assets.yml, infra/packs.mjs (new), infra/smoke.mjs, infra/check.sh, tools/test/packs.test.ts (new), tools/test/packs-alarm.test.ts (new), apps/mobile/src/services/assets/service.ts, apps/mobile/test/asset-packs.test.ts, packages/creature-factory/README.md, apps/admin/src/pages/assets/texts.ts, docs/DEPLOYMENT.md, infra/README.md]
verify: npx vitest run --project tools packs && node --check infra/smoke.mjs && sh -n infra/check.sh
parts: []
---

## Goal
The app brings the first globe along. The other seven and all festivals are packs that our server hands out. **Today no published server has a single one:** the workflow that publishes the image builds it without models, and
every check calls an empty shelf "well". A family that wakes its second globe in production would stand among eggs. After this task a version cannot be published without its models, and a server without them raises an alarm.

## Read first
- `.github/workflows/containers.yml`, job `publish`. `.github/workflows/assets.yml` (the last step uploads `asset-packs`)
- `infra/docker/server.Dockerfile`: `ASSET_PUBLIC_KEY`, and `COPY --from=build /app/build/assets build/assets`
- `apps/server/src/services/assets.ts` (comment at the top, `EMPTY`). `infra/smoke.mjs`: the check "list of models and pictures"
- `docs/DEPLOYMENT.md` 3.5, 3.6 and 6.2. `infra/README.md`, "New version, and the way back"

## What is there already
- The Dockerfile takes `build/assets` along when it is there (`.dockerignore` lets it through), the server reads it from `ASSETS_DIR` (default `build/assets`, so `/app/build/assets`). **Only the files are missing, not a mechanism**
- `assets.yml` has the input `environment`. With `stores` it signs with the secret `ASSET_SIGNING_KEY` and uploads `build/assets` as `asset-packs` (about 140 MB). Without the secret a key is made up for this one run
- `build/assets/index.json` has `key` (public half, 32 bytes in base64), `manifest.json` = `{ payload, signature, keyId }`, `payload` = JSON of `AssetManifest { version, createdAt, packs: [{ id, bytes, files: [{ path, sha256, bytes }] }] }`.
  Today 19 packs: `core` with the first globe, seven globes, eleven festivals. The twelfth festival has no model yet (T-092)
- How to check an Ed25519 signature without a library: `CONTAINER`, `createPublicKey` and `verify` in `tools/bundle-assets.mjs`
- `ASSET_PUBLIC_KEY` is a variable of the repository, so `publish` can read it. `release.yml` proves already that the app was built with the same key
- An empty shelf answers `keyId: 'none'` and `packs: []` with status 200. `smoke.mjs` then prints "0 packs, 0 files" and ends with 0; `check.sh` never asks

## Steps
1. **`infra/packs.mjs`**, pure and without a library, because `smoke.mjs` has to run with nothing but Node:
   ```js
   /** What is wrong with the list of packs of a server. Empty = fine. `key`: ASSET_PUBLIC_KEY, 32 bytes in base64. */
   export function packProblems(signed, key) // → string[]
   ```
   Sentences for: no packs at all ("the server has no models: families only see the first globe"), not signed, signed with another key (name `keyId`), a payload that cannot be read. `tools/test/packs.test.ts` makes a key pair with
   `generateKeyPairSync('ed25519')` and shows each of the four, one changed letter in the payload, and a good list.
2. **`smoke.mjs --packs KEY`**: the check "list of models and pictures" fails with these sentences. Without the option everything stays as it is, because staging and the rehearsal have no models. In the head of the file: one more example line.
3. **`containers.yml`**
   - new job `assets`: `if: startsWith(github.ref, 'refs/tags/v')`, `uses: ./.github/workflows/assets.yml`, `with: { environment: stores }`, `secrets: inherit`
   - `publish`: `needs: [rehearse, assets]`. After the checkout: Node from `.nvmrc`, `actions/download-artifact` (same pinned version as in `release.yml`) with `name: asset-packs`, `path: build/assets`; then
     `[ "$(jq -r .key build/assets/index.json)" = "$KEY" ]` with the same sentence as `release.yml` when it is not
   - **Try it before it is public:** first `docker/build-push-action` with `load: true`, `platforms: linux/amd64`, `tags: mirabrilla-server` and the same `build-args`, then `docker compose -f infra/compose.test.yml up --detach --no-build --wait`,
     `node infra/smoke.mjs http://localhost:8787 --register --packs "$KEY"`, `down`. Only then the step that pushes; it takes the layers from the cache
4. **`check.sh`**, after `/healthz`: `curl … "$url/v1/assets/manifest"` must not contain `"keyId":"none"`, in production only: `problem "the server has no models: the image was built without them"`.
5. **Documents.**
   - `docs/DEPLOYMENT.md` 6.2: the workflow asks for your "yes", because it signs the models with the key of `stores`. If the environment only allows chosen branches, add the tags `v*` there. 6.3: the smoke test with `--packs` and the key.
     3.6: the comment in `assets.yml` points here, so say in one sentence that the packs travel inside the image
   - `infra/README.md`, "way back": **an older version also brings the older list of packs, and every phone that has seen the newer one refuses it** (`NEWEST` in `apps/mobile/src/services/assets/service.ts`; that is on purpose, nobody shall
     bring old files back). Phones keep what they have, new globes wait. So after a way back the repaired version should follow within days. New row in "Alarms" and in "When something is wrong" ("Eggs instead of creatures")
6. Try it: push a tag `v0.0.1-packs` on a copy of the repository or ask the owner for it. Write the number of the run into your page of the journal, and delete the package version afterwards.

## Easy to get wrong
- **Decided: the packs travel inside the image**, not in a volume and not from another host. One version is one thing to publish, to sign and to bring back; the Dockerfile was made for it. A CDN stays the fourth step of "More players"
- The job `rehearse` stays without models: it runs on every push, and one hour of models would make it useless
- Path filters do not hold for tags, so `publish` also runs when only a recipe has changed. Good: a repaired model needs a new image
- `secrets: inherit` gives the key only to the job with the environment. Never print `index.json` or the environment
- While a new version starts, one server has the new list and the other one the old files. The app gets a 404, ends the round and tries again later: no code needed
- Until T-019 is done, `npm run assets` ends with an error and so does this workflow. That is right: never add `|| true`. Creatures that are not drawn yet (T-090 to T-092) do not stop it; `release.yml` refuses an app without them

## Done when
- [x] The test shows all kinds of bad lists, and `node infra/smoke.mjs http://localhost:8787 --packs …` fails against `npm run dev:server` with an empty `ASSETS_DIR`
- [ ] A run for a tag is green, and `docker run --rm --entrypoint ls IMAGE build/assets` shows `manifest.json`, `creatures` and `props`
- [x] `docs/DEPLOYMENT.md` and `infra/README.md` say where the packs come from and what happens on the way back
- [ ] `npm run check` is green

## Where it stands
**Attacked by somebody else on 30 December, still in work.** Found and repaired so far, each with a test:
- *The smoke test said "All well" for an image that had lost all models of things, all stickers or all pictures in the Mist* (shown with the real 19 packs): it only asked for the biggest file of a pack, and that is always a creature. No phone finishes
  a pack when one file is missing. Now it asks for the biggest file of each kind in each pack: 65 requests.
- *A repair of the server locked phones out of the next models.* v1.3.0 waits on staging with new models, v1.2.1 is made after it and goes to production first: since each release has a younger list, every phone then refused v1.3.0, and all tools said "All well". Now the age
  that a phone remembers does not rise when the files are the same (`service.ts`), and `smoke.mjs --replaces https://play.example.com` fails on staging when a version was overtaken.
- *Two lists passed the gate that no phone takes*: a hash inside of a list, a strange letter in the signature.
- *The smoke test waited five minutes at every question* when a server takes the call and says nothing. Now 20 seconds.

**Next step:** the documents (the machine has no Node; first the server, then the app; the two places about staging that contradict each other after a merge), then `npm run check`.

**Works:** `infra/packs.mjs`, `smoke.mjs --packs KEY` and the alarm in `check.sh`, with `tools/test/packs.test.ts` (each kind of bad list, compared with what a phone says) and `tools/test/packs-alarm.test.ts` (both scripts against a pretend server).
Tried with two real servers and PostgreSQL, one with the 19 packs of this machine and one without.

`containers.yml` is written: `actionlint` 1.7.12 finds nothing, and the shell parts were run here with a right, a wrong and a missing key. `.dockerignore` lets all 985 files through (compared by a small script).

A phone takes an older list when its version is the one that it knows (`service.ts`, two tests in `asset-packs.test.ts`), so most ways back disturb nobody.

Both documents are written: `docs/DEPLOYMENT.md` 1.1, 2.3, 3.5, 3.6, ways B and C, 6.2, 6.3 and 7; `infra/README.md` "New version, and the way back", "Keys", "Alarms", "More players", "When something is wrong".

Seen on this machine: `npm run dev:server` with an empty `ASSETS_DIR` fails with `--packs` and passes without; the built server, with the folders of the image and all 19 packs at the default place, passes with `--packs`; 26 mistakes put into a copy
on purpose (gate, smoke test, alarm, both workflows, app) are all noticed by the tests. Green on 30 December: all 266 tests of the project `tools`, those of the packs in the app and in the console, the linter on every file of this task, the types of
`tools`, `apps/mobile` and `apps/admin`. `npm run check` as a whole was not run: twenty others were in the middle of their files.

**Missing:** step 6. Nobody has seen the job `publish` run yet: there is no Docker here, and only the owner may push a tag.

**Next step:** the review by somebody else, then the owner:

**Step 6, about half an hour, most of it waiting**
1. Once, if it is not there yet ([3.5](../docs/DEPLOYMENT.md#35-keys-that-you-make-yourself), [3.6](../docs/DEPLOYMENT.md#36-everything-else)): make the key pair. Environment `stores` with yourself as _required reviewer_ and the secret `ASSET_SIGNING_KEY`; repository
   variable `ASSET_PUBLIC_KEY`. If the environment only allows chosen branches, add the tags `v*`.
2. A tag on the shared branch, **not** on `master`:
   ```bash
   git fetch origin && git tag v0.0.1-packs origin/claude/hopeful-lamport-b1xenn && git push origin v0.0.1-packs
   ```
3. _Actions → Containers_ → the run of `v0.0.1-packs` → _Review deployments_ → `stores` → _Approve and deploy_. These have to become green: _Build and rehearse_ (Intel and ARM), _Models and sounds_ (7.5 minutes on 30 December, run 52640766194), _Publish_.
   When the two keys are not a pair, _Publish_ ends red at its first step and nothing is published.
4. Look inside. The package is private at first, so `docker login ghcr.io` comes before; the exact name stands on the page of the run:
   ```bash
   docker run --rm --entrypoint ls ghcr.io/OWNER/REPO/server:0.0.1-packs build/assets      # audio, creatures, index.json, manifest.json, props
   ```
5. Tick the second box and write the number of the run into the journal.
6. Take it away again: _Package settings → Delete this package_ (there is nothing else in it), and `git push origin --delete v0.0.1-packs && git tag -d v0.0.1-packs`. So the repository can still get its new name before the first real version (T-119).

**Decisions**
- *A list with nothing but the pack `core` counts as empty.* The app brings `core` along, so such a server gives families as little as an empty one.
- *`--packs ''` fails.* The workflow and people take the key from a variable. When the variable is missing, the check must not be left out quietly.
- *With `--packs`, the smoke test also asks for the biggest file of each kind in every pack.* The file that it loaded until now is always a picture, so an image that has lost all models would have passed. Asking for all 983 files was tried and is too much: four runs within a
  minute reach our own limit of 3,000 requests per network. List and files are made in one go, so only something systematic can be lost (a pattern in `.dockerignore`, a wrong folder), and 65 requests find that.
- *`packs.test.ts` asks the app as well* (`openManifest`): whatever a phone refuses must be refused here.
- *The key check in `publish` also asks whether the variable is there at all.* Without it and without models, "nothing" was equal to "nothing" and the step said yes.
- *The build arguments are made once* (`steps.name.outputs.arguments`) and used for the image that is tried and for the one that is published, so nobody can change only one of them.
- *A real release throws the cached list away before it builds* (`assets.yml`). Played through with the real code: a look is changed, released, and taken back later; the cache then returns the list of the first day with its old time, and every phone that has seen
  the version between refuses it, while the server looks well. Now each release has a younger list than all before it.
- *`packProblems` also knows which names, kinds and sizes of files a phone takes* (the same patterns as `manifest.ts` of the app, compared by a test). One file of a new kind, and every phone refuses the whole list: exactly what has to be found before a version is published.
- *A phone takes an older list when its version is the one that it knows* (`service.ts`, not in the steps). The version is made from the files, so nothing old can come back with it. Since every release has a younger list, each way back would otherwise be refused, although
  most versions do not change a single model. Tried: a creature and a prop, built twice from nothing on this machine, have the same bytes (models and pictures) and the same version, only the time is another one.
- *`smoke.mjs` shows the version of the list.* After a way back it answers the only question that counts: are these the same models as before?
- *`docs/DEPLOYMENT.md` 1.1 has one more command, `node tools/bundle-assets.mjs`*, and the ways B and C ask for `ASSET_SIGNING_KEY`. Nobody runs the first one by itself, so an app from the old steps had no model and no key; and an app from way B or C would have
  trusted only the key of that laptop: eggs on production until the next version from the store.
- *"More players", step 4, said to copy `build/assets` to a CDN.* The app asks for `<address>/<sha256>` (`assemble.ts`), so the files need these names there.
- *The registry is opened only after the trial*, and the page of the run ends with the two commands for production, with the key in them: nobody has to look for it at night.
- *`check.sh` says nothing about models when the list does not arrive at all.* `/healthz` has complained already then, or somebody has closed the path on purpose (`CLOSED_PATHS`).
- *`build/assets/audio` (at most 14 MB) travels along*, although the app brings its sounds itself. A filter would be one more thing that can lose files.
- *The console no longer asks an operator to upload packs* (`apps/admin/src/pages/assets/texts.ts`, four sentences). There is no upload: whoever sees "No packs yet" there has to start a version that GitHub has published.
