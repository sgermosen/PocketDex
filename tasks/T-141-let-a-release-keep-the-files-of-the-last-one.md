---
id: T-141
title: Let a release keep the finished files of the last one, because no machine draws the same bytes twice
phase: 2
tier: sonnet
size: S
area: ops
status: done
needs: []
files: [.github/workflows/assets.yml, .github/workflows/containers.yml, .github/workflows/release.yml, tools/last-release.mjs (new), tools/test/last-release.test.ts (new), packages/creature-factory/src/node/output.ts, packages/creature-factory/src/node/build.ts, packages/creature-factory/src/node/paths.ts, packages/creature-factory/src/node/report.ts, packages/creature-factory/test/output.test.ts (new), packages/creature-factory/README.md, infra/README.md]
verify: npx vitest run --project tools last-release && npx vitest run --project creature-factory output packs
parts: []
---

## Goal
A phone knows every model and every picture by the hash of its bytes. T-221 has measured that two computers do not make the same bytes from the same recipe: 10 of 74 models and all 74 portraits were different. Today a release takes finished models from GitHub's cache. That cache forgets after a
week and does not know the one of another tag, so sooner or later everything is built again on another machine, and then:
- every family loads the pictures and models of all its later globes once more, over its mobile connection, although nobody has changed anything
- after a way back to an older version of the server the phones refuse its list, because it is older **and** has another version (`infra/README.md`, "Way back")

## Read first
- `packages/creature-factory/README.md`, "Cache, packs and signature"; `readIndex` in `src/node/output.ts`: a file whose size is right is taken over, and `key` decides whether it is still the right one
- `.github/workflows/assets.yml` (cache, `asset-packs`), `containers.yml` (puts the packs into the image), `infra/README.md`

## Steps
1. **Keep them.** When a tag is published, the folder `build/assets` (150 MB) lies inside of the image of the server. That is the only copy that never goes away, so take it from there: `docker create` the newest image of the repository, `docker cp` the folder out of it, `docker rm`.
   Its place in the image is in `infra/docker/server.Dockerfile`. Check that `index.json` is in the image; if only the packs are, put it in
2. **Use them** in `assets.yml`, before `npm run assets`, only for a real release (`inputs.environment != ''`) and only for what the cache did not bring. No image yet, or no permission to read it: say so in the log and build from nothing, a first release must work
3. The list itself is always written anew and signed (the step that removes `manifest.json` stays)
4. `tools/last-assets.mjs` decides which file of the old folder may stay: the same name, the same `key`, and its hash is what `index.json` says. A damaged file is built again. Test that with three small invented files
5. Say in the log how many files were taken over and how many were built. A release in which nothing has changed must end with the same `packs <version>` as the one before

## Easy to get wrong
- `key` contains the program of the factory: after a change of the factory every model is built again, and that is right
- The rehearsal (`[rehearse-release]`) has no right to read secrets or images of others. It must stay green without them
- Never take files from a branch or a pull request of somebody else: only from an image that this repository has published for a tag

## Done when
- [x] A run without changes since the last tag builds no model and has the same version of the list
- [x] The README of the factory and `infra/README.md` say where the files come from

## Where it stands
**Built** (30 December, 05:00 UTC), a little differently from the steps above, for two reasons:
- **The factory decides, not a script beside it** (`keep` in `packages/creature-factory/src/node/output.ts`). Only the factory knows the `key` that a model has to have now. A script could only compare two old lists with each other, and would leave the wrong file lying when the cache knows a
  newer recipe than the version that is being repaired
- **The published file wins over the one of the cache, also when the cache has one.** The cache may come from another machine, and phones know the published one
`tools/last-release.mjs` finds the image: the newest version that is not above our own, so a repair of 1.2 goes on from 1.2 although 1.3 is out. Our own version counts as well: the apps are built after the server, and bring exactly its files along. The folder is `build/published`.
**Rehearsed** in a second copy of the repository, with the finished files as the published version and a cache in which 916 of 1,280 files had other bytes: nothing changed gives `0 built, 456 unchanged (456 from the published version)` and the same `packs` version with a newer time, in 9
seconds. With two changed recipes: 2 built, 454 taken over.
**Added:** `node infra/smoke.mjs … --replaces …` says how many files are new for the phones, and how many megabytes.
**Tried with a real Docker** (30 December, 05:18 UTC, run 52683342480 on GitHub): the real image of the server was built, put into a registry of its own, thrown away here, and `fetchPublished` took the models out of it again. 1,280 files in 4 seconds, not one byte is different. A version whose image
is missing is passed over with one line (`1.1.0: not found`), and the next older one is taken. The trial was a file for one time and is gone.
**Only the first real tag can show** that the run on GitHub may read the image of our own repository (`packages: read` stands in `assets.yml`, `containers.yml` and `release.yml`). If it may not, the log says so as a warning, and all models are made anew, as before.
