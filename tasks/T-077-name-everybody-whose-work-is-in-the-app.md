---
id: T-077
title: Name everybody whose work is in the app
phase: 1
tier: haiku
size: S
area: tools
status: taken
since: 2026-12-29 23:58
by: 2026-12-29-a
needs: []
files: [tools/licences.mjs, tools/test/licences.test.ts (new), apps/mobile/assets/licences.data (new), apps/mobile/src/services/licences.ts (new), docs/THIRD_PARTY.md, .gitattributes]
verify: npx vitest run --project tools licences && npm run licences -- --check && npm run typecheck
parts: []
---

## Goal
MIT, BSD and Apache allow us to use free software if its notice travels along with the app. Today only `docs/THIRD_PARTY.md` has a list, for everything together, without a single notice. The screen `credits` (T-073) needs the notices of what is really inside the app, small
enough to be carried along (gap G6 in `docs/COMPLIANCE.md`).

## Read first
- `tools/licences.mjs` (74 lines, all of it). CI runs it with `--check` (`.github/workflows/ci.yml`).
- `apps/mobile/src/stage/files/bytes.ts`, `bytes.native.ts`: `readBytes(source)`. `apps/mobile/metro.config.js`: files ending in `.data` are assets of the app.

## What is there already
- `package-lock.json` has every package with `dependencies`, `license`, `dev`, `optional`, `link`. `node_modules` is there after `npm ci`.
- Measured on 29 December 2026: from `apps/mobile/package.json` 182 packages can be reached when the ones that only build the app are left out. Their licence texts together are 200 KB, but without the lines of the owners only 24 different ones remain, 40 KB. 14 packages have no licence file; their `package.json` names the licence.
- Fonts: `node_modules/@expo-google-fonts/baloo-2/LICENSE_FONT` and `.../nunito/LICENSE_FONT` (SIL Open Font License).

## Steps
1. In `tools/licences.mjs`, exported and tested with a small lock file made by hand: `reachable(lock, from)`: all packages that can be reached through `dependencies` from `apps/mobile`, found the way Node finds them (the nearest `node_modules` upwards), following `link` into `packages/*` (our own, not listed themselves).
   Leave out what only builds the app, a list of patterns at the top with one comment: `@expo/cli`, `@expo/metro*`, `metro*`, `@babel/*` except `@babel/runtime`, `babel-*`, `@react-native/babel*`, `@react-native/codegen`, `@react-native/community-cli-plugin`, `@react-native/dev-middleware`, `@react-native/gradle-plugin`, `hermes-compiler`,
   `hermes-parser`, `hermes-estree`, `react-devtools-core`, `@expo/config*`, `@types/*`. A package too many does no harm, one too few does.
2. `notice(text)` → `{ owners: string[], text: string }`: `owners` are the lines with *Copyright (c)*, *Copyright 20..*, *©*, trimmed; `text` is the rest with single spaces, so that equal licences become one. Lines that only speak about "the above copyright notice" belong to the text.
3. Write `apps/mobile/assets/licences.data`, UTF-8 JSON with sorted keys and one part per line: `{ "texts": ["..."], "parts": [{ "name": "zustand", "licence": "MIT", "owners": ["Copyright (c) 2019 ..."], "text": 3 }] }`, sorted by name, no versions. No licence file: the standard text of the licence that `license` names, and the name of the package as owner. First the
   fonts, with `LICENSE_FONT`.
4. **Native parts** that npm does not know, a list by hand with name, licence and address, from `node_modules/react-native/third-party-podspecs` and the build files: Boost, DoubleConversion, fast_float, fmt, Folly, glog, Hermes, Yoga, AndroidX, Kotlin, OkHttp, Okio, SoLoader, Skia, SQLite, the 3D engine of `@reactvision/react-viro`, Google Play Services for AR. Look up each licence in the
   source, do not write it from memory. The native builds (T-096) give the exact list on the iPhone: `ios/Pods/Target Support Files/Pods-*/Pods-*-acknowledgements.plist`; write into *Where it stands* if you could not compare it.
5. Head of `docs/THIRD_PARTY.md`: add *"Names and places of towns: GeoNames (https://www.geonames.org), CC BY 4.0."* (T-076). `--check` also compares the new file.
6. `apps/mobile/src/services/licences.ts`: `readLicences(): Promise<Licences>` = `readBytes(require('../../assets/licences.data') as number)`, `new TextDecoder()`, `JSON.parse`; types `Licences { texts: string[]; parts: LicencePart[] }`. Not part of `Services`, not remembered: the page is opened once a year.
7. `.gitattributes`: `apps/mobile/assets/*.data text eol=lf linguist-generated`.

## Easy to get wrong
- The result must be the same on every machine: skip `optional` packages, whose files are only there on some systems, and never depend on the order of a folder.
- A name in a notice belongs to the licence and stays exactly as it is. The rule "no names of people" of `AGENTS.md` means people of this project.
- `(MIT OR CC0-1.0)`: we choose MIT, the text in the file counts. `MIT AND OFL-1.1` (fonts): both texts.
- Do not read `node_modules/.package-lock.json`: only the lock file of the repository is reviewed.
- The file must not end up in the JavaScript bundle. Only `readBytes(require(...))` touches it.

## Done when
- [ ] `apps/mobile/assets/licences.data` is smaller than 120 KB, has more than 150 parts, and each one has an owner and a text.
- [ ] After `npm ci` on another machine `npm run licences -- --check` says nothing.
- [ ] A new dependency without a licence file still gets an entry, and one with a forbidden licence still fails as before.

## Where it stands
**Works:** nothing in the repository yet. The research is done for the most part: which native parts are inside, and where their licences are.
**Missing:** everything under *Steps*. Next step: `reachable` and `notice` in `tools/licences.mjs` with `tools/test/licences.test.ts`.

What the research found, 30 December 2026 (sources: `raw.githubusercontent.com` can be reached from here, Maven of Google cannot):

- **The list of the pods on the iPhone is known** from the log of the build of 24 December: DoubleConversion, RCT-Folly, SocketRocket, ViroKit, Yoga, boost, fast_float, fmt, glog, hermes-engine, OpenIAP (Swift package) and,
  inside of `expo-image`, SDWebImage with its AVIF, SVG and WebP coders, libavif, libdav1d. ZXingObjC is not in the app: `barcodeScannerEnabled` is false.
- **What is really in the bundle** (`expo export:embed` for Android and iPhone with source maps, 30 December 2026): 70 packages, the same on both phones. The lock file reaches 68 of them with the patterns of step 1. Missing were `@expo/cli`
  (its `metro-require/require.js` is the function `require` of every bundle) and `@react-native/js-polyfills`. **Decision:** both are listed, without what they depend on. `metro-runtime` and `@expo/metro-runtime` are not inside.
- **The podspec of DoubleConversion says MIT, its source says BSD-3-Clause.** So the licence is taken from the source, never from a podspec.
- **The 3D engine carries others along** (names of functions in `libviro_renderer.so`, sources in `ReactVision/virocore`): Bullet, FreeType, Protocol Buffers, Poly2Tri, tinygltf, tinyobjloader, stb_image, JSON for Modern C++,
  GLM, GIFLIB, the Google VR SDK, the OpenXR loader and the ARCore SDK.
