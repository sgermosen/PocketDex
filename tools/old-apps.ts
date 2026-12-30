/**
 * `npm run old-apps`: what every version of the app that people have says to our server, so that the server goes on understanding it.
 *   (nothing)   which versions are written down, and which files may go
 *   --freeze    write down what the app of today says. Its number stands in apps/mobile/package.json. Do it for every version that people get
 *   --frozen    red when this version was not written down, or says something else by now
 * The test that asks the server about each of them: apps/server/test/old-apps/old-apps.test.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { DAY, isOlder } from '@game/core';
import { FROZEN, frozenApps } from '../apps/server/test/old-apps/frozen.ts';
import type { OldApp } from '../apps/server/test/old-apps/today.ts';
import { appOfToday } from '../apps/server/test/old-apps/today.ts';

export interface Answer {
  ok: boolean;
  lines: string[];
}
const yes = (...lines: string[]): Answer => ({ ok: true, lines });
const no = (...lines: string[]): Answer => ({ ok: false, lines });

/** So long the server understands a version after the next one is there. */
const UNDERSTOOD_DAYS = 90;
const NUMBER = '"version" in apps/mobile/package.json';

const saysTheSame = (a: OldApp, b: OldApp): boolean => isDeepStrictEqual({ ...a, frozen: '' }, { ...b, frozen: '' });
const changed = ({ app }: OldApp): Answer =>
  no(
    `${app} is written down already, and the app of today says something else.`,
    `Do people have ${app}? Then raise ${NUMBER}. Does nobody have it yet? Then delete apps/server/test/old-apps/${app}.json and write it down again.`,
  );

export function freeze(app: OldApp, folder = FROZEN): Answer {
  if (!/^\d+\.\d+\.\d+$/.test(app.app)) return no(`${app.app} is no number like 1.2.0: ${NUMBER}`);
  const apps = frozenApps(folder);
  const kept = apps.find((one) => one.app === app.app);
  if (kept) return saysTheSame(kept, app) ? yes(`${app.app} was written down on ${kept.frozen}.`) : changed(app);
  const last = apps.at(-1);
  if (last && isOlder(app.app, last.app)) return no(`People have ${last.app} already. Raise ${NUMBER} above it.`);
  writeFileSync(join(folder, `${app.app}.json`), `${JSON.stringify(app, null, 2)}\n`);
  return yes(`${app.app} is written down. Commit apps/server/test/old-apps/${app.app}.json together with the release.`);
}

export function isFrozen(app: OldApp, folder = FROZEN): Answer {
  const kept = frozenApps(folder).find((one) => one.app === app.app);
  if (!kept) return no(`Nobody has written down yet what ${app.app} says: npm run old-apps -- --freeze`);
  return saysTheSame(kept, app) ? yes(`${app.app} is written down.`) : changed(app);
}

export function list(now: number, folder = FROZEN): Answer {
  const apps = frozenApps(folder);
  const mayGo = (i: number): boolean =>
    i + 1 < apps.length && now - Date.parse(apps[i + 1]!.frozen) > UNDERSTOOD_DAYS * DAY;
  if (!apps.length) return yes('No version is written down yet, so the server may still change as it likes.');
  return yes(
    ...apps.map(
      ({ app, frozen }, i) =>
        `${app}  ${frozen}${mayGo(i) ? `  may go: ${UNDERSTOOD_DAYS} days have passed since ${apps[i + 1]!.app}. First raise "too old" above ${app} in the console, Live, Versions` : ''}`,
    ),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version } = JSON.parse(readFileSync(new URL('../apps/mobile/package.json', import.meta.url), 'utf8')) as {
    version: string;
  };
  const now = Date.now();
  const { ok, lines } = process.argv.includes('--freeze')
    ? freeze(appOfToday(version, now))
    : process.argv.includes('--frozen')
      ? isFrozen(appOfToday(version, now))
      : list(now);
  for (const line of lines) console.log(line);
  process.exit(ok ? 0 : 1);
}
