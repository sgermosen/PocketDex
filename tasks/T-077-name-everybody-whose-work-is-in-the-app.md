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
files: [tools/licences.mjs, tools/licences/by-hand.json (new), tools/licences/texts/ (new), tools/licences/notices/ (new), tools/test/licences.test.ts (new), apps/mobile/assets/licences.data (new), apps/mobile/src/services/licences.ts (new), apps/mobile/test/licences.test.ts (new), docs/THIRD_PARTY.md, .gitattributes]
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
**Works (30 December 2026):** `npm run licences` writes `docs/THIRD_PARTY.md` and `apps/mobile/assets/licences.data` (117 KB, 320 parts, 48 texts), `--check` compares both. `readLicences()` gives them to the app. Tests: `tools/test/licences.test.ts`, `apps/mobile/test/licences.test.ts`. A fresh `npm ci` for a Mac gave exactly the same two files.
**Missing:** the types of the whole repository, one last look at everything. Next step: the `verify` command.

**Decisions and their reasons**

- **Two packages are inside although they look like tools:** `@expo/cli` (its `metro-require/require.js` is the function `require` of every bundle) and `@react-native/js-polyfills`. Found with source maps of both phones: 70 packages are in the bundle, the lock file reaches 68 of them with the patterns of step 1.
  `@reactvision/viro-web-renderer` is a tool on a phone, but it draws the browser version that we show to people (`npm run playable`). The three stand in `ALSO_INSIDE`, without what they depend on.
- **What libraries carry along** stands in `tools/licences/by-hand.json`, under the package that brings it. The tool complains when that package has left the app, and when a package brings a list of third parties that nobody has looked at. The document shows the list in a second table.
- **Each notice of a native part is the one from its source** (`tools/licences/notices/`), because the words of BSD differ from project to project. Whoever uses the general words of MIT, ISC, Apache or zlib only has its owners in the list. A podspec or a page of Maven is not a source: for DoubleConversion and JSR-305 they name another licence than the source.
- **Code that was copied into a library is named too**, under the library that has it: for example the curves of `bezier-easing` in React Native, or the authors of ZXing in the reader of QR codes. Found in the comments of all sources in the bundles and in the native folders, and in the READMEs. Whoever is only thanked for an idea or a formula is not in the list (WebKit, three.js).
- **`tools/licences/texts/` has the text of every licence that we allow**, so a new dependency without a licence file always gets one. Without an owner in its notice we name the author of its `package.json`, then whoever stands at the top of its code, then the package.
- **FreeType, the Independent JPEG Group, Adobe's DNG SDK and PerformanceBezier only get the sentence that they ask for** and the way to the rest: more than 15 KB less, and a finished program needs no more.
- **WTFPL has a plain sentence instead of its own words**, because children play this game. Nothing in the app has this licence today, and a test looks for swearing in every text.
- **The libraries of Google that are not open source** (shop, messages, location, "genuine app", AR) are named with the address of their terms. The notices that they carry along are 123 KB (ARCore for Android), 672 KB (ARCore for the iPhone) and 300 KB long (Google VR SDK), so we only link to them.
- **Paragraphs stay** in the texts: somebody reads them on a phone. Two texts are the same when only the heading, line breaks or quotation marks differ.
- **A forbidden licence stops the tool before it writes**, and every version of a package is looked at: `lru-cache` has two licences, which the old tool did not show. `GPL-3.0 AND (MIT OR ISC)` is refused now, the old tool chose ISC.

**Compared with the finished apps** (run 52645278484 of `native.yml`, commit `95a3202`): all 130 pods of the iPhone, the Swift package OpenIAP and the six frameworks inside the prebuilt modules of Expo are in the list. All modules of the Android build are in it too; what they bring along comes from their build files and from Maven Central, because the APK cannot be
downloaded in the container. `ZXingObjC` and ML Kit are not in the apps: the switch for barcodes in `app.config.ts` leaves them out. Whoever turns it on puts them into `tools/licences/by-hand.json`.
