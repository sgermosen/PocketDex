/** Scratch, for a few minutes: the pictures for the stores on a machine of GitHub. `-g "play ·"` = one shape. T-113 deletes this file. */
import { spawn } from 'node:child_process';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './support/game.ts';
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

test('missing model', async ({ game }) => {
  test.setTimeout(200_000);
  await game.page.route(/soxolo.*\.glb/, (route) => route.abort());
  await game.open({ at: '2026-05-30T17:30' });
  await game.do(async (g) => {
    g.sandbox(true);
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('soxolo') }, mode: 'steps' });
  });
  await game.at('encounter');
  await game.reopen({ stage: true });
  const there = await game.do((g) => g.stage(90_000, 0.5));
  console.log('THERE', there, await game.do((g) => g.awaited()), game.trouble);
  await game.page.screenshot({ path: join(root, '.shots/try-store-pictures/missing.png') });
});
