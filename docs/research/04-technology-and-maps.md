# 04 · Technology and maps (as of 2026-12-24)

**[T]** tested this session on Node 22.24 · **[P]** read inside the npm package · **[S]** search snippet only (vendor sites are blocked here; re-read before launch) · (unverified) = memory.

## 1. Versions that work together

Strict install, typecheck, tests, PWA build, Fastify with WebSocket, PGlite and a WebGL page in Playwright all pass [T].

| Area | Exact versions |
|---|---|
| Language | typescript 7.1.2; @types/node 22.19.1 |
| Client | vite 8.4.6; @vitejs/plugin-react 6.4.0; react, react-dom 19.3.1 (@types/react 19.3.4, @types/react-dom 19.3.0); three, @types/three 0.188.0; vite-plugin-pwa 2.0.0 (needs workbox-build, workbox-window 7.4.1) |
| Server | fastify 5.12.10; @fastify/static 11.0.0, websocket 11.3.8, cors 11.4.3, helmet 13.2.1, rate-limit 11.3.1; ws 8.23.4; zod 4.6.7; pg 8.23.1; @electric-sql/pglite 0.6.4 |
| Mobile | @capacitor/core, cli, android, ios 8.7.2; geolocation 8.2.7; haptics 8.0.3; preferences 8.0.2; local-notifications 8.3.2; app 8.1.3; status-bar 8.0.5; splash-screen 8.0.3; @capacitor-community/keep-awake 8.0.1 |
| Tooling | vitest 5.1.2; @playwright/test, playwright 1.63.0; esbuild 0.28.2; tsx 4.23.16; @biomejs/biome 2.6.12 |
| Fonts (OFL) | @fontsource/baloo-2, fredoka, nunito 5.3.1 |
| Works, not needed | better-sqlite3 13.2.0; eslint 10.17.0, typescript-eslint 8.77.0, prettier 3.10.3 |

DO:

- **Install Capacitor from `latest-8`, never `latest`.** CLI 9.2.1 needs Node ≥24 [P]. v8 maintenance ends 2027-05-30 [S]: upgrade before then.
- **Keep Biome.** typescript-eslint caps TypeScript below 6.1 [P], so ESLint would need typescript 6.0.3 [T].
- **Pin Playwright 1.63.0**, the only one of ten releases checked (1.61.1–1.66.1) that maps to Chromium build 1243 [P]. Never run `playwright install`.
- **Run PostgreSQL 19 in production**: PGlite 0.6.4 is PostgreSQL 19.0 [T].
- Import `latin-700.css`, not `700.css`, or Devanagari fonts ship too [P].
- Use Node 24 for production images: Node 22 ends 2027-04-30 [S].

## 2. Native GPS app

| | Capacitor 8.7.2 [P] | Capacitor 9.2.1 [P] | Stores require now [S] |
|---|---|---|---|
| Android min/compile/target | 24/36/36 | 26/37/37 | target 36, since 2026-08-31 |
| iOS minimum, Xcode [S] | 15.0, 26 | 16.0, 27 | Xcode 26 and iOS 26 SDK, since 2026-04-28 |

**Launch blockers**

- Google Play: apps that *solely* target children may not request location permission [S]. **DO** declare a mixed audience (children and adults) with a parent-owned account.
- Google Play: from 2027-01-27, apps using `ACCESS_FINE_LOCATION` need a Console declaration [S]. **DO** file it as a persistent core feature: live walking on a map.

**Background location.** A location foreground service needs its own permission, a start while the app is visible, and a Play declaration; geofencing is no longer an approved use [S]. **DO** ship v1 foreground-only, with keep-awake on the map. Later options: @capacitor-community/background-geolocation 1.3.2 (MIT), @capgo/background-geolocation 8.6.5 (MPL-2.0).

**Geolocation plugin traps [P]**

- Android `interval` defaults to `timeout` (10 s) and `minimumUpdateInterval` to 5 s. **DO** pass 1000 for both, plus `enableHighAccuracy: true`.
- iOS needs `NSLocationWhenInUseUsageDescription` *and* `NSLocationAlwaysAndWhenInUseUsageDescription`, even foreground-only. **DO** add both, plus `NSMotionUsageDescription` for steps.
- Approximate permission gives about 2 km accuracy. **DO** detect it and ask the parent for precise location.

**Steps.** @capgo/capacitor-pedometer 8.0.58 (MPL-2.0) reads history on iOS; on Android it counts from start and loses the baseline if the process dies [P]. **DO** wrap it in a `StepSource` interface; backlog a small own plugin that stores the raw counter. Skip HealthKit/Health Connect: too many permissions.

**WebView rendering.** iOS runs near 60 fps, 30 in Low Power Mode, and can lose the WebGL context after backgrounding, sometimes silently [S]. **DO** use delta time, support 30 fps, cap pixel ratio at 2, rebuild on `webglcontextrestored`, and stay on WebGL2.

## 3. Maps

**Verdict: right architecture, wrong source.** Server-side caching works, but public Overpass cannot feed production:

- The OSM wiki says commercial apps breach the main server's policy "in pretty much all cases" [S].
- Regular use should stay near 100 queries and 10 MB a day across all your users [S].
- Since April 2026 it answers 406 to missing or default User-Agents; ignoring 406 leads to IP bans. Mirrors were failing in December [S].

Measured on OSM samples from 2017–2019 [T] (roads, green, water; 2.5 m simplification, 1 m integers, delta-coded). **DO** cap a world at 300 KB gzip, because today's data is denser:

| Disc | Compact raw JSON | To phone, gzip |
|---|---|---|
| Montevideo centre, 2 km | 640 KB | 10 KB |
| Astana left bank, 2 km | 1.2 MB | 32 KB |
| Helsinki centre, 775 m only | 1.1 MB | 19 KB (≈130 KB scaled to 2 km) |

**Volume.** Cache by z13 tile. A world touches 4.3 cells on average at 40° latitude, 9 at most [T]. 1,000 scattered families need about 4,300 fetches once, then 24 a day (180-day refresh). At about 1 MB each, the public guideline covers two new families a day.

DO:

1. Define `MapProvider`: `synthetic` (default for dev, CI and any missing cell), `overpass` (URL required, no public default), `pmtiles`.
2. In production, run your own Overpass container (`wiktorn/overpass-api`, init mode) on a Geofabrik country extract. It keeps the `access` tags safe spawning needs. Size the disk first.
3. Use Protomaps PMTiles (planet ≈120 GB [S]) for drawing only: its documented roads fields lack `access` [S]. Node decoded 25 local tiles in 40 ms [T].
4. Configure the client:
   - Operator-set User-Agent, `GameServer/1.0 (+https://contact-page)`; never faked or rotated.
   - One request at a time, 5 s apart; `[out:json][timeout:60]`; bbox south, west, north, east (unverified), padded 100 m.
   - Retry only 429/502/503/504, after 30 s, 2 min, 10 min with jitter. On 403/406 stop everything and alert the admin.
   - One lock per cell; if a refresh fails, keep serving the old copy.
5. Request whole cells only, so no third party sees a family's position; the phone talks only to our server.
6. Never call `tile.openstreetmap.org` from the game.

**ODbL**

- Games may credit on a splash screen, in the game view, credits or menu [S]. **DO** show "© OpenStreetMap contributors" on the map, linked to full credits.
- On request you must offer the derived database or the means to recreate it [S]. **DO** expose cells under ODbL and keep the import code public.
- Share-alike does not reach feature types with no OSM data [S]. **DO** keep spawns in separate tables, and get a legal check.

## 4. Browser APIs

Phones manage about 4.9 m under open sky, worse near buildings [S]. Simulated [T]: 30 minutes standing still summed to 3.6–10 km raw but 4–180 m filtered; a true 1,980 m walk measured 1,893–1,957 m, a car ride 0 m.

**DO**, in shared core code: drop fixes worse than 35 m; smooth with a Kalman filter; count distance only after moving max(12 m, accuracy); ignore segments above 2.8 m/s. Web accuracy is a 95% radius [S], native 68% [P]: multiply native by 1.6.

| API | Fact [S] | DO |
|---|---|---|
| Wake Lock | Installed iOS PWAs need iOS 18.4+ | Feature-detect; use keep-awake natively |
| Motion | iOS needs `requestPermission()` from a tap, over HTTPS | Keep tilt optional |
| Web Audio | iOS starts suspended and may become `interrupted` | Resume on `touchend`/`click`; respect the silent switch |
| Vibration | Unsupported on iOS through 27.2 | Use @capacitor/haptics; never as the only feedback |
| iOS PWA | No install prompt; location is asked again each cold launch | Show parents the "Add to Home Screen" steps; save on the server |

## 5. Payments

**Stripe, web only.** Header: `Stripe-Signature: t=<unix seconds>,v1=<64 hex>[,v1=…][,v0=…]`. This code agrees with stripe 23.4.0 [T]:

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';
export function verifyStripe(rawBody: Buffer, header: string, whsec: string, now = Date.now() / 1000): boolean {
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1] ?? '';
  if (!/^\d+$/.test(t) || Math.abs(now - Number(t)) > 300) return false;
  const mac = createHmac('sha256', whsec).update(`${t}.`).update(rawBody).digest();
  return parts.some(([k, v = '']) => {
    const sig = Buffer.from(k === 'v1' ? v : '', 'hex');
    return sig.length === mac.length && timingSafeEqual(sig, mac);
  });
}
```

DO:

- Key = the whole `whsec_…` string; body = untouched bytes, via a scoped Fastify JSON parser with `parseAs: 'buffer'` [T].
- Create sessions with a form-encoded `POST https://api.stripe.com/v1/checkout/sessions`, an `Idempotency-Key`, and a pinned `Stripe-Version: 2026-12-16.endive` [P].
- Grant currency only on `checkout.session.completed` with `payment_status=paid`, or `checkout.session.async_payment_succeeded`, with a unique index on session id.

**Native apps.** Digital goods need Apple IAP or Google Play Billing; web purchases work in the iOS app if also sold there as IAP [S]. US link-outs exist, but Google charges fees since 2026-10-01, and EU Kids Category apps cannot offer website purchases [S]. **DO** hide Stripe in native builds; use store billing only, behind a parental gate, into one server ledger. Plugin: capacitor-plugin-cdv-purchase 13.20.1 (MIT, Billing 9.0.0, Capacitor 6–8) [P].

## Sources

- npm registry; map samples: @mapbox/mvt-fixtures, pyrosm
- Capacitor: [support policy](https://capacitorjs.com/docs/main/reference/support-policy), [v8 guide](https://capacitorjs.com/docs/updating/8-0), [v9 guide](https://capacitorjs.com/docs/updating/9-0)
- Google Play: [target API](https://support.google.com/googleplay/android-developer/answer/11926878), [Families](https://support.google.com/googleplay/android-developer/answer/9893335), [location scope](https://support.google.com/googleplay/android-developer/answer/17033915), [2027 deadline](https://support.google.com/googleplay/android-developer/thread/479832550), [foreground services](https://support.google.com/googleplay/android-developer/answer/13392821), [geofencing](https://support.google.com/googleplay/android-developer/answer/16926792), [payments](https://support.google.com/googleplay/android-developer/answer/10281818), [US programmes](https://support.google.com/googleplay/android-developer/answer/15582165)
- Apple: [SDK minimum](https://developer.apple.com/news/upcoming-requirements/?id=04282026a), [review guidelines](https://developer.apple.com/app-store/review/guidelines/), [EU payments](https://developer.apple.com/support/payment-options-on-the-app-store-in-the-eu/)
- Overpass: [wiki](https://wiki.openstreetmap.org/wiki/Overpass_API), [406 issue](https://github.com/drolbr/Overpass-API/issues/791), [mirror failures](https://github.com/chealt/ev-maps/issues/578), [Docker image](https://github.com/wiktorn/Overpass-API)
- OSM: [tile policy](https://operations.osmfoundation.org/policies/tiles/), [attribution](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines), [legal FAQ](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ), [horizontal layers](https://osmfoundation.org/wiki/License/Community_Guidelines/Horizontal_Map_Layers_-_Guideline)
- Protomaps: [downloads](https://docs.protomaps.com/basemaps/downloads), [layers](https://docs.protomaps.com/basemaps/layers)
- Browser: [Wake Lock](https://caniuse.com/wake-lock), [vibrate](https://caniuse.com/mdn-api_navigator_vibrate), [motion permission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static), [accuracy](https://developer.mozilla.org/en-US/docs/Web/API/GeolocationCoordinates/accuracy), [30 fps](https://bugs.webkit.org/show_bug.cgi?id=215745), [WebGL loss](https://bugs.webkit.org/show_bug.cgi?id=261331), [GPS accuracy](https://www.gps.gov/systems/gps/performance/accuracy/)
- Stripe: [webhooks](https://docs.stripe.com/webhooks), [fulfilment](https://docs.stripe.com/checkout/fulfillment)
- Runtimes: [Node releases](https://nodejs.org/en/about/releases/), [PostgreSQL 19](https://www.postgresql.org/about/press/presskit19/)
