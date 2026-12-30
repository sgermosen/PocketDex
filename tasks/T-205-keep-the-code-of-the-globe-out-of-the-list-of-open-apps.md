---
id: T-205
title: Keep the code of the globe out of the list of open apps and out of screenshots
phase: 2
tier: sonnet
size: S
area: app
status: open
needs: [T-071]
files: [apps/mobile/package.json, package-lock.json, apps/mobile/app.config.ts, apps/mobile/privacy-rules.json, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/device.ts, apps/mobile/src/services/pretend/device.ts, apps/mobile/src/nav/hooks.ts, apps/mobile/src/features/place-globe/CopyGlobe.tsx, docs/legal/SAFETY_CONCEPT.md]
verify: npm run typecheck -- mobile && node apps/mobile/scripts/check-privacy.mjs && npm run e2e -- place-globe
parts: []
---

## Goal
The code on the page *For another phone* contains the place of the globe, so it says where a family lives. It covers itself as soon as the app is not in front any more (`ShowCode` in `CopyGlobe.tsx`). **On Android that is too late for the picture in the list of open apps:** the phone takes it in
the moment in which somebody leaves the app, before a single line of ours has run. The code then stays there, large enough to be scanned, until the app is opened again. Nothing stops a screenshot either; next to the code it only says *"take no photo of it"*.
