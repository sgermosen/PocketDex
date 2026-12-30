/** docs/legal/RELEASE_CHECKLIST.md says "checked by every build". Here the workflows are asked whether that is true. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const folder = fileURLToPath(new URL('../../.github/workflows/', import.meta.url));

/** Makes a package that somebody could install. */
const BUILDS = /gradlew .*:app:(?:bundle|assemble)Release\b|xcodebuild -workspace/;
const READS = /native-privacy\.mjs"? --(?:apk|app)=/;
/** Hands it to somebody: to the page of the run, from which a person may carry it into a store, or to the store itself. */
const LEAVES = /actions\/upload-artifact@|^name: Send to /;
/** A step like this goes on, or is left out, although something before it was red. */
const ANYWAY = /^ {8}(?:if|continue-on-error): .*$|^if: .*$/m;

/** The steps of every job, as text and in their order. */
const jobsIn = (workflow: string): Array<{ job: string; steps: string[] }> =>
  [...(workflow.split(/^jobs:\n/m)[1] ?? '').matchAll(/^ {2}([\w-]+):\n((?:(?: {4}.*)?\n)*)/gm)].map(
    ([, job = '', lines = '']) => ({ job, steps: lines.split(/^ {6}- /m).slice(1) }),
  );

/** Every job that builds an app and does not read it, or reads it too late. */
function unread(workflow: string): string[] {
  return jobsIn(workflow).flatMap(({ job, steps }) => {
    const built = steps.findIndex((step) => BUILDS.test(step));
    if (built < 0) return [];
    const read = steps.findIndex((step, i) => i > built && READS.test(step) && !ANYWAY.test(step));
    if (read < 0) return [`${job} builds an app and does not read it`];
    return steps.slice(0, read).some((step, i) => i > built && LEAVES.test(step)) ? [`${job} hands it out unread`] : [];
  });
}

describe('every workflow', () => {
  const read = (file: string): string => readFileSync(join(folder, file), 'utf8');
  const files = readdirSync(folder).filter((file) => file.endsWith('.yml'));

  it('reads the app that it has built before it hands it to anybody', () => {
    const builders = files.filter((file) => jobsIn(read(file)).some(({ steps }) => steps.some((s) => BUILDS.test(s))));
    expect(builders).toEqual(['native.yml', 'release.yml']);
    for (const file of builders) expect(unread(read(file)), file).toEqual([]);
  });

  it('is found out when it does not, when it is too late, and when a red answer would change nothing', () => {
    const release = read('release.yml');
    const step = / {6}- name: What the finished app asks for[^\n]*\n(?: {8}.*\n)+/g;
    expect(release.match(step)).toHaveLength(2);
    expect(unread(release.replace(step, ''))).toEqual([
      'android builds an app and does not read it',
      'ios builds an app and does not read it',
    ]);
    const [first = ''] = release.match(step)!;
    const late = release.replace(first, '').replace(/( {6}- if: always\(\)\n)/, `${first}$1`);
    expect(unread(late)).toEqual(['android hands it out unread']);
    for (const switched of ["if: inputs.mode == 'send'", 'continue-on-error: true'])
      expect(unread(release.replace(first, first.replace('\n', `\n        ${switched}\n`)))).toHaveLength(1);
  });

  it('sends nothing to a store after a red step', () => {
    const builders = jobsIn(read('release.yml')).filter(({ steps }) => steps.some((step) => BUILDS.test(step)));
    const leaving = builders.flatMap(({ steps }) => steps).filter((step) => LEAVES.test(step));
    expect(leaving.length).toBeGreaterThanOrEqual(3);
    for (const step of leaving) expect(step).not.toMatch(/always\(\)|cancelled\(\)|failure\(\)/);
  });
});
