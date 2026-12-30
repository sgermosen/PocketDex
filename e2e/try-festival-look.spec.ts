/** Scratch: how the prints move. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from './support/game.ts';

const folder = join(import.meta.dirname, '..', '.shots', 'zz-festival-look');
const ALL = [
  'home-lights',
  'lantern-friends',
  'color-day',
  'seed-and-spark',
  'together-days',
  'long-light',
  'moon-journey',
  'ice-pop-parade',
  'first-day-brave',
  'harvest-thanks',
  'kind-masks',
  'kindness-week',
];
for (const part of [0, 1, 2])
  test(`film ${part}`, async ({ game }) => {
    test.setTimeout(150_000);
    mkdirSync(folder, { recursive: true });
    await game.open({ age: 'kid' });
    for (const [i, id] of ALL.entries()) {
      if (i % 3 !== part) continue;
      await game.do((g, festival) => g.festival(festival), id);
      await game.do((g, festival) => g.run({ type: 'flag', key: `seen:festival:${festival}`, value: Number(g.state().player.day.dayKey.slice(0, 4)) }), id);
      await game.do((g) => g.nav.push('festival'));
      await game.settled(900);
      for (let n = 0; n < 6; n++) {
        await game.page.screenshot({ path: join(folder, `film-${id}-${n}.png`), clip: { x: 40, y: 180, width: 310, height: 400 } });
        await game.page.waitForTimeout(230);
      }
      await game.do((g) => g.nav.back());
    }
  });
