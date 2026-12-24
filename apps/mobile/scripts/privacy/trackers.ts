/**
 * Packages that watch people, show advertising or report crashes to a company. The game has none of them, ever
 * (docs/SECURITY.md). The list is not complete, but it contains what tutorials and assistants like to suggest.
 */
const TRACKERS = [
  /^@(sentry|bugsnag|datadog|newrelic|amplitude|segment|react-native-firebase|braze|intercom|logrocket|smartlook|appsflyer|rudderstack|snowplow|statsig|pushwoosh|aptabase|heap|embrace-io|raygun|rollbar|vexo|openiap|airship|klaviyo|iterable|superwall|qonversion|adapty)\//,
  /^@microsoft\/(react-native-)?clarity/,
  /^expo-(insights|observe|app-metrics|tracking-transparency|ads-|analytics|firebase-|facebook|branch|segment|amplitude|superwall)/,
  /^react-native-(appsflyer|adjust|branch|fbsdk|admob|google-mobile-ads|onesignal|smartlook|clarity|flurry|moengage|unity-ads|applovin|iron-source|instabug|code-push|firebase|purchases|ux-?cam|adapty|qonversion)/,
  /(^|[-/])(analytics|telemetry|crashlytics|crashreporter|sentry|newrelic|raygun4\w*|rollbar|adjust|appsflyer|mixpanel|posthog|matomo|countly|clevertap|instabug|singular|kochava|bugfender|fullstory|uxcam|admob|vungle|adcolony|chartboost|tapjoy|applovin|ironsource|leanplum|adapty)([-/]|$)/,
];

export const isTracker = (name: string): boolean => TRACKERS.some((pattern) => pattern.test(name));

interface LockedPackage {
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  link?: boolean;
  resolved?: string;
}
export interface Lock {
  packages: Record<string, LockedPackage>;
}

/** All packages that npm installs for one workspace, with everything that they bring along. Values are their folders. */
export function packagesOf(lock: Lock, workspace: string): Map<string, string> {
  const found = new Map<string, string>();
  const seen = new Set<string>();
  /** Like Node: the nearest node_modules on the way up. */
  function locate(from: string, name: string): string | null {
    for (let folder = from; ; folder = folder.includes('/') ? folder.slice(0, folder.lastIndexOf('/')) : '') {
      const path = `${folder}${folder ? '/' : ''}node_modules/${name}`;
      if (lock.packages[path]) return path;
      if (!folder) return null;
    }
  }
  function visit(path: string): void {
    if (seen.has(path)) return;
    seen.add(path);
    const entry = lock.packages[path];
    if (!entry) return;
    // our own packages are links to their folder
    if (entry.link && entry.resolved) return visit(entry.resolved);
    for (const name of Object.keys({
      ...entry.peerDependencies,
      ...entry.optionalDependencies,
      ...entry.dependencies,
    })) {
      const place = locate(path, name);
      if (!place) continue;
      found.set(
        name,
        lock.packages[place]?.resolved && lock.packages[place]?.link ? lock.packages[place].resolved : place,
      );
      visit(place);
    }
  }
  visit(workspace);
  return found;
}
