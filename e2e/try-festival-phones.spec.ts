/** Scratch: every poster of the year laid out as phones do it, with three sizes of letters and in both languages. */
import { expect, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

const ALL = ['home-lights', 'lantern-friends', 'color-day', 'seed-and-spark', 'together-days', 'long-light', 'moon-journey', 'ice-pop-parade', 'first-day-brave', 'harvest-thanks', 'kind-masks', 'kindness-week'];
for (const letters of [1, 1.3, 2])
  for (const half of [0, 1])
    test(`posters on phones, letters ${letters}, half ${half}`, async ({ game }) => {
      test.setTimeout(240_000);
      await game.open({ age: 'kid', size: 'small', letters });
      const all: string[] = [];
      for (const id of ALL.filter((_, i) => i % 2 === half)) {
        await game.do((g, festival) => g.festival(festival), id);
        await game.do((g, festival) => g.run({ type: 'flag', key: `seen:festival:${festival}`, value: Number(g.state().player.day.dayKey.slice(0, 4)) }), id);
        await game.do((g) => g.nav.push('festival'));
        await game.at('festival');
        for (const locale of ['en', 'es'] as const) {
          await game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
          await game.settled(700);
          for (const one of await unlikeOnAPhone(game.page)) all.push(`${id} ${locale}: ${JSON.stringify(one).slice(0, 260)}`);
        }
        await game.do((g) => g.nav.back());
      }
      console.log(`LETTERS ${letters}: ${all.length} differences\n${all.join('\n')}`);
      expect(all).toEqual([]);
    });
