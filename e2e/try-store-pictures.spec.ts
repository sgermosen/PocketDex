/** Scratch, for a few minutes: the pictures for the stores on a machine of GitHub. `-g "play ·"` = one shape. T-113 deletes this file. */
import { spawn } from 'node:child_process';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './support/game.ts';
import { noFileMissing } from './store/shoot.ts';
import { root } from './support/ports.mjs';

const WAYS = {
  iphone: ['--project=iphone'],
  ipad: ['--project=ipad'],
  play: ['--project=play'],
  folds: ['--project=fold-square', '--project=fold-book', '--project=fold-closed', '--project=rest'],
  globes: ['--project=iphone', '--project=ipad', '--project=fold-square', '-g', '2 ·'],
  fires: ['--project=iphone', '--project=ipad', '--project=fold-closed', '-g', '3 ·'],
};
for (const [name, args] of Object.entries(WAYS))
  test(`${name} · store`, async () => {
    test.setTimeout(55 * 60_000);
    const status = await new Promise((done) => {
      const child = spawn('npm', ['run', '-s', 'store:pictures', '--', ...args], {
        cwd: root,
        stdio: 'inherit',
        env: { ...process.env, E2E_PORT: '32100' },
      });
      child.on('close', done);
    });
    cpSync(join(root, '.data/store'), join(root, '.shots/store'), { recursive: true });
    expect(status).toBe(0);
  });

// everybody in the bus sees a number of files: a model that does not come has to stop its picture
test('lost model · store', async ({ game }) => {
  noFileMissing(game);
  await game.page.route(/soxolo.*\.glb/, (route) => route.abort());
  await game.open({ at: '2026-05-30T17:30', stage: true });
  await game.do((g) => g.scene({ kind: 'showcase', creature: { key: 'x', speciesId: 'soxolo' } } as never));
  await game.do((g) => g.stage(60_000, 0.5));
  console.log('TROUBLE', game.trouble);
  expect(game.trouble.join()).toContain('soxolo');
  game.trouble.length = 0;
});
