---
id: T-220
title: Publish a trial version of the server and look into it
phase: 2
tier: human
size: S
area: ops
status: open
needs: [T-101]
files: [docs/DEPLOYMENT.md]
verify: docker run --rm --entrypoint ls ghcr.io/OWNER/REPO/server:0.0.1-packs build/assets
parts: []
---

## Goal
The workflow that publishes the server together with its models is written and was checked line by line, as far as that goes without Docker (T-101). It has never run: only a tag starts it, and only the owner may push one and say
"yes" to the key that signs the models. This is half an hour, most of it waiting. Better on a quiet day now than on the evening of the first release.

## Steps
1. Once, if it is not there yet ([3.5](../docs/DEPLOYMENT.md#35-keys-that-you-make-yourself), [3.6](../docs/DEPLOYMENT.md#36-everything-else)): make the key pair. Environment `stores` with yourself as _required reviewer_ and the
   secret `ASSET_SIGNING_KEY`; repository variable `ASSET_PUBLIC_KEY`. If the environment only allows chosen branches, add the tags `v*`.
2. A tag on the shared branch, **not** on `master`:
   ```bash
   git fetch origin && git tag v0.0.1-packs origin/claude/hopeful-lamport-b1xenn && git push origin v0.0.1-packs
   ```
3. _Actions → Containers_ → the run of `v0.0.1-packs` → _Review deployments_ → `stores` → _Approve and deploy_. These have to become green: _Build and rehearse_ (Intel and ARM), _Models and sounds_ (7.5 minutes on 30 December,
   run 52640766194), _Publish_. When the two keys are not a pair, _Publish_ ends red at its first step and nothing is published.
4. Look inside. The package is private at first, so `docker login ghcr.io` comes before; the exact name stands on the page of the run:
   ```bash
   docker run --rm --entrypoint ls ghcr.io/OWNER/REPO/server:0.0.1-packs build/assets      # audio, cosmetics, creatures, index.json, manifest.json, props
   ```
5. Write the number of the run into the journal. Is something red? The page of the step says why; an agent repairs it, then the same with `v0.0.2-packs`.
   The step `npm run assets` in the job _Models and sounds_ ends with `packs` and the version of the list. An agent builds the models of the same commit on another machine and compares: is it the same version? Then a release
   without a changed model costs no family a download, and a way back disturbs nobody. If not, that is a new task.
6. Take it away again: _Package settings → Delete this package_ (there is nothing else in it), and `git push origin --delete v0.0.1-packs && git tag -d v0.0.1-packs`. So the repository can still get its new name before the first
   real version (T-119).

## Easy to get wrong
- Say "yes" only to a run that you have started yourself: it gives the key of the models to whatever stands in that commit
- The package keeps the old name of the repository when it is not deleted, and the name is public

## Done when
- [ ] The run for the tag is green, and the folder in the image has `manifest.json`, `creatures` and `props`
- [ ] Package and tag are gone again
