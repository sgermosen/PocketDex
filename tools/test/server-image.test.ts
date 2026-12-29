/** `docker build` sees only what .dockerignore lets through. A package that is forgotten there breaks the image, but nothing on this computer. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file: string) => readFileSync(join(root, file), 'utf8');

const ours = new Map(
  ['apps', 'packages']
    .flatMap((parent) => readdirSync(join(root, parent)).map((name) => `${parent}/${name}`))
    .map((folder) => {
      const { name, dependencies = {} } = JSON.parse(read(`${folder}/package.json`));
      return [name as string, { folder, needs: Object.keys(dependencies).filter((x) => x.startsWith('@game/')) }];
    }),
);
/** The server and the console with every package of our own that they use, directly or through another one. */
function inside(name: string, seen = new Set<string>()): Set<string> {
  const part = ours.get(name);
  if (!part || seen.has(part.folder)) return seen;
  seen.add(part.folder);
  for (const other of part.needs) inside(other, seen);
  return seen;
}
const needed = [...new Set([...inside('@game/server'), ...inside('@game/admin')])];

it('the image of the server is built from every package that it uses', () => {
  const allowed = read('.dockerignore').split('\n');
  expect(needed.filter((folder) => !allowed.includes(`!${folder}`))).toEqual([]);
});

it('GitHub rehearses the image when one of these packages changes', () => {
  const workflow = read('.github/workflows/containers.yml');
  expect(needed.filter((folder) => !workflow.includes(`- ${folder}/**`))).toEqual([]);
});
