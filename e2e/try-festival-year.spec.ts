import { SIZES, test } from './support/game.ts';

const S = '/tmp/claude-0/s/282883215684/scratchpad/lanes/festival';
test('the wall of a whole year', async ({ game }) => {
  await game.open({ age: 'kid' });
  for (const [name, size] of [
    ['phone', { width: 360, height: 800 }],
    ['tablet', SIZES.tablet],
  ] as const) {
    await game.page.setViewportSize(size);
    for (const part of name === 'tablet' ? ['1'] : ['1', '2', '3', '4']) {
      await game.do((g, page) => g.nav.push('gallery', { page: `posters/${page}` }), part);
      await game.settled(1_200);
      await game.page.screenshot({ path: `${S}/year-${name}-${part}.png` });
      await game.do((g) => g.nav.back());
      await game.settled(300);
    }
  }
});
