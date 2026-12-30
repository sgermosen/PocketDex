---
id: T-101
title: Put the signed models into the server image, and notice when they are missing
phase: 2
tier: sonnet
size: M
area: ops
status: done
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
6. Try it: push a tag `v0.0.1-packs` on a copy of the repository or ask the owner for it. Write the number of the run into your page of the journal, and delete the package version afterwards. **Moved to
   [T-220](T-220-publish-a-trial-version-and-look-into-it.md)**: only the owner can do it.

## Easy to get wrong
- **Decided: the packs travel inside the image**, not in a volume and not from another host. One version is one thing to publish, to sign and to bring back; the Dockerfile was made for it. A CDN stays the fourth step of "More players"
- The job `rehearse` stays without models: it runs on every push, and one hour of models would make it useless
- Path filters do not hold for tags, so `publish` also runs when only a recipe has changed. Good: a repaired model needs a new image
- `secrets: inherit` gives the key only to the job with the environment. Never print `index.json` or the environment
- While a new version starts, one server has the new list and the other one the old files. The app gets a 404, ends the round and tries again later: no code needed
- Until T-019 is done, `npm run assets` ends with an error and so does this workflow. That is right: never add `|| true`. Creatures that are not drawn yet (T-090 to T-092) do not stop it; `release.yml` refuses an app without them

## Done when
- [x] The test shows all kinds of bad lists, and `node infra/smoke.mjs http://localhost:8787 --packs …` fails against `npm run dev:server` with an empty `ASSETS_DIR`
- [ ] A run for a tag is green, and `docker run --rm --entrypoint ls IMAGE build/assets` shows `manifest.json`, `creatures` and `props`. **Only the owner can push a tag and say "yes" to the key:
      [T-220](T-220-publish-a-trial-version-and-look-into-it.md) takes this over**
- [x] `docs/DEPLOYMENT.md` and `infra/README.md` say where the packs come from and what happens on the way back
- [x] `npm run check` is green, on 30 December at 2:02 except for one file of T-083, which is still in work: `apps/server/test/live-line/cheer-offs.test.ts` counts attempts while the machine is busy. Alone it was green, and so were all steps after it

## Where it stands
*Looked at by 2026-12-29-a*: another agent that had not seen how it was built tried to break it. What it found is repaired, see below. One box is open, and only the owner can tick it: T-220.

**What is there.** `infra/packs.mjs` says whether phones will take the models of a server. GitHub asks it before a version is published (`containers.yml`, job `publish`), people ask it with `infra/smoke.mjs ADDRESS --packs KEY`. At night
`infra/check.sh` notices a production server without models. Documents: `docs/DEPLOYMENT.md` 1.1, 2.3, 3.5, 3.6, ways B and C, 6.2, 6.3, 7; `infra/README.md` from "New version, and the way back" to "When something is wrong".

**Seen.** The real server with the 19 packs of this machine, without models, with a damaged list, with a list of another key, without the models of things: smoke test and alarm say what is true. 956 damaged lists compared between the gate and the code of a phone: no
difference any more. 26 mistakes made on purpose in scripts, workflows and app: the tests notice each one. **Not seen:** the job `publish` itself, there is no Docker here and only the owner may push a tag (T-220).

**Found by the second pair of eyes, and repaired, each with a test**
- *The smoke test said "All well" for an image without any model of a thing, any sticker or any picture in the Mist.* It asked for the biggest file of each pack, and that is always a creature. A phone finishes a pack only when every file is there, so
  all families would have stood among eggs. Now it asks for the biggest file of each kind in each pack: 65 requests.
- *A repair of the server could lock phones out of the next models.* v1.3.0 waits on staging with new models, v1.2.1 is made after it and goes to production first. Each release has a younger list, so every phone then refused v1.3.0, and all tools said
  "All well". Now the age that a phone remembers does not rise while the files stay the same (`service.ts`). For the rest, families that came in between or a repair of a model, `smoke.mjs --replaces https://play.example.com` fails on staging and
  says what to do: a new number. The price: a phone that has slept through a version which we took back would still take it later. These are files that we have signed, and only our own server hands them out.
- *Two lists passed the gate that no phone takes*: a hash inside of a list, a strange letter in the signature.
- *The smoke test waited five minutes with every question* for a server that takes the call and says nothing. Now 20 seconds.
- *The documents* let people start `smoke.mjs` on the machine, which has no Node; did not say "first the server, then the app"; and copied a folder to the CDN that is only inside the image. In DEPLOYMENT 2.2 the copying of the models was a remark
  inside a block that everybody pastes as a whole: staging was then built without them, and nothing complained.

**Decided**
- *A list with nothing but the pack `core` counts as empty.* The app brings `core` along, so such a server gives families as little as an empty one.
- *An empty key fails*, in the smoke test and in `publish`: a variable that nobody has set must not switch the check off. Without key and models "nothing" was equal to "nothing", and the step said yes.
- *65 files, not all 983*: four runs within a minute would reach our own limit of 3,000 requests per network. List and files are made in one go, so only something with a rule behind it can be lost: a folder, an ending, a size.
- *The gate knows which names, kinds and sizes of files a phone takes*, and `packs.test.ts` asks the code of the app each time. One file of a new kind, and every phone refuses the whole list; apps that are out already keep the rule of their day.
- *A real release throws the cached list away before it builds* (`assets.yml`). A look that is changed, released and taken back would otherwise get the list of the first day with its old time, and every phone that has seen the version between would refuse it.
- *A phone takes an older list when its version is the one that it knows* (`service.ts`). The version is made from the files, so nothing old can come back with it, and most ways back disturb nobody. Tried: built twice from nothing on this machine, a creature and a
  prop have the same bytes. Whether two machines agree as well, nobody has seen yet: [T-221](T-221-find-out-whether-two-machines-draw-the-same-bytes.md).
- *`smoke.mjs` shows version and time of the list.* After a way back that answers the only question that counts: are these the same models as before?
- *The arguments of the image are made once* and used for the one that is tried and for the one that is published. The registry is opened only after the trial, and the page of the run ends with the two commands for production, with the key in them.
- *`node tools/bundle-assets.mjs` stands in DEPLOYMENT 1.1, and the ways B and C ask for `ASSET_SIGNING_KEY`.* Nobody runs the first by itself, so an app from the old steps had no model and no key; an app from way B or C trusted only the key of that laptop.
- *`check.sh` says nothing about models when the list does not arrive at all.* `/healthz` has complained already then, or somebody has closed the path on purpose (`CLOSED_PATHS`).
- *`build/assets/audio` and `cosmetics` travel along*, although the app brings them itself. A filter would be one more thing that can lose files.
- *The console no longer asks an operator to upload packs* (`apps/admin/src/pages/assets/texts.ts`). There is no upload: whoever sees "No packs yet" has to start a version that GitHub has published.

**Next:** the owner, with [T-220](T-220-publish-a-trial-version-and-look-into-it.md). Nothing else is missing.
