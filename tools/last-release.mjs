/**
 * Fetches the finished models of the last published version into build/published, on GitHub before a real release makes its own:
 *   node tools/last-release.mjs
 * A phone knows a file by the hash of its bytes, and another machine never draws the same bytes again. The factory takes over from that
 * folder whatever is still made from the same recipe, so no family loads a creature twice that has not changed. GitHub's cache forgets
 * after a week. The image of the server is the only copy that stays.
 * Needs Docker, GITHUB_REPOSITORY, and GH_TOKEN as long as the image is private. The first version of all finds nothing, and may.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitIn } from './git.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
/** Where infra/docker/server.Dockerfile puts them, and where packages/creature-factory looks for them. */
export const INSIDE = '/app/build/assets';
export const HERE = join(ROOT, 'build/published');

const numbers = (tag) => /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag)?.slice(1).map(Number);
const newer = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * Versions whose files phones may have, the newest first. Never one above our own: a repair of 1.2 goes on from 1.2, also when 1.3 is out.
 * Our own number is among them, because the apps are built after the server and shall bring exactly its files along.
 */
export function versions(tags, own = '') {
  const most = numbers(own);
  return tags
    .filter((tag) => numbers(tag) && !(most && newer(numbers(tag), most) > 0))
    .sort((a, b) => newer(numbers(b), numbers(a)))
    .map((tag) => tag.slice(1));
}

const docker = (args, input) =>
  execFileSync('docker', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const reason = (error) => (String(error.stderr ?? '').trim() || error.message).split('\n').at(-1);

/** Copies the folder out of an image without starting it. Returns why that was not possible, or nothing. */
function copyFrom(image, folder) {
  let container;
  try {
    container = docker(['create', '--quiet', image]);
    docker(['cp', `${container}:${INSIDE}`, folder]);
  } catch (error) {
    return reason(error);
  } finally {
    if (container) docker(['rm', container]);
  }
  return existsSync(join(folder, 'index.json')) ? undefined : 'there are no models in it';
}

/** The version whose files lie in `folder` now, or nothing. */
export function fetchPublished({ image, tags, own, folder = HERE, say = console.log }) {
  const known = versions(tags, own);
  if (!known.length) say('No version was published before this one: all models are made here.');
  for (const version of known) {
    rmSync(folder, { recursive: true, force: true });
    const problem = copyFrom(`${image}:${version}`, folder);
    if (!problem) {
      say(`The models of ${version} are here. Whatever has not changed since then stays as it is.`);
      return version;
    }
    say(`${image}:${version}: ${problem}`);
  }
  rmSync(folder, { recursive: true, force: true });
  if (known.length)
    say(
      '::warning title=Every family will load all models again::No published image could be read, so the files of this version are new ones',
    );
  return undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_ACTOR = 'github', GH_TOKEN } = process.env;
  if (!GITHUB_REPOSITORY) throw new Error('GITHUB_REPOSITORY is missing: this belongs into a workflow, see assets.yml');
  if (GH_TOKEN)
    try {
      docker(['login', 'ghcr.io', '--username', GITHUB_ACTOR, '--password-stdin'], GH_TOKEN);
    } catch (error) {
      console.log(`ghcr.io does not know us, only a public image can be read: ${reason(error)}`);
    }
  // actions/checkout brings only the one commit along
  const tags = gitIn(ROOT)('ls-remote', '--tags', '--refs', 'origin', 'v*')
    .split('\n')
    .map((line) => line.split('refs/tags/')[1] ?? '');
  fetchPublished({ image: `ghcr.io/${GITHUB_REPOSITORY.toLowerCase()}/server`, tags, own: GITHUB_REF_NAME });
}
