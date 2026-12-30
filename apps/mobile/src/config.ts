/**
 * Build-time settings. Expo replaces every process.env.EXPO_PUBLIC_* with its value while bundling, so each name has to
 * be written out in full here. Everything in this file is public: anybody can read it in the installed app.
 */

import brand from '../../../brand.json';

/** true only in the automated test harness (headless browser, emulator smoke test): sensors, store and proofs are simulated. */
export const HARNESS = process.env.EXPO_PUBLIC_HARNESS === '1';

const text = (value: string | undefined, fallback: string): string => value?.trim() || fallback;
const withoutSlash = (url: string): string => url.replace(/\/+$/, '');

/** Development builds talk to 'npm run dev'. An Android emulator reaches the computer at http://10.0.2.2:8787. */
const LOCAL_SERVER = 'http://localhost:8787';
/** The harness only writes down which page somebody wanted to open. */
const storePage = (url: string): string => text(url, HARNESS ? 'https://example.com/the-app-store' : '');
const apiUrl = withoutSlash(text(process.env.EXPO_PUBLIC_API_URL, LOCAL_SERVER));

export const config = {
  apiUrl,
  /** ws:// or wss:// of the same server. */
  realtimeUrl: `${apiUrl.replace(/^http/, 'ws')}/v1/ws`,
  /**
   * Asset packs may come from another host (a CDN), where every file is called like its SHA-256. Empty = our own server.
   * The signature of the list is checked, whoever delivers the files.
   */
  assetsUrl: withoutSlash(text(process.env.EXPO_PUBLIC_ASSETS_URL, '')),
  /**
   * store = App Attest and Play Integrity. dev = a proof that only a development server accepts.
   * Simulators and emulators have no real proof.
   */
  integrity:
    text(process.env.EXPO_PUBLIC_INTEGRITY, HARNESS || __DEV__ ? 'dev' : 'store') === 'store' ? 'store' : 'dev',
  /** Number of the Google Cloud project that is linked in the Play Console. Not a secret. */
  googleCloudProject: text(process.env.EXPO_PUBLIC_GOOGLE_CLOUD_PROJECT, ''),
  /** native = App Store or Google Play. sandbox = our own question instead of a payment; no production server accepts it. */
  store:
    text(process.env.EXPO_PUBLIC_STORE, HARNESS || __DEV__ ? 'sandbox' : 'native') === 'native' ? 'native' : 'sandbox',
  /**
   * Where a grown-up finds the newer version, for each kind of phone. Out of brand.json. Empty = the game has no page in that store yet, and no
   * button leads there. An app that is out keeps what was written there on the day of its release.
   */
  storePages: { ios: storePage(brand.ios.storeUrl), android: storePage(brand.android.storeUrl), web: storePage('') },
} as const;
