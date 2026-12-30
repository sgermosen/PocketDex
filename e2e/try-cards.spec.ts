import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true });
const RATE = Number(process.env.RATE ?? 6);

for (const round of [1, 2, 3, 4])
  test(`cards keep their place ${round}`, async ({ game }) => {
    test.setTimeout(240_000);
    await game.open({ age: 'little' });
    await game.do((g) => g.stores.device.getState().change({ settings: { ...g.stores.device.getState().settings, readAloud: true } } as never)).catch(() => undefined);
    await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
    await game.at('legal');
    await game.settled();
    const engine = await game.page.context().newCDPSession(game.page);
    await engine.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    await game.page.evaluate(() => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      const t0 = performance.now();
      const say = (what: string) => w.seen.push(`${Math.round(performance.now() - t0)} ${what}`);
      const dots = () => [...document.querySelectorAll('[aria-label]')].find((e) => / of 8$/.test(e.getAttribute('aria-label') ?? ''));
      let before = '';
      const look = () => {
        const now = dots()?.getAttribute('aria-label') ?? 'none';
        if (now !== before) say(`label ${now}`);
        before = now;
      };
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'style'] });
      document.addEventListener(
        'scroll',
        (e) => {
          const el = e.target as HTMLElement;
          if (el.scrollWidth > el.clientWidth + 10 || el.scrollLeft > 0) say(`scroll x=${Math.round(el.scrollLeft)} w=${el.offsetWidth} all=${el.scrollWidth}`);
        },
        true,
      );
      look();
    });
    for (let i = 1; i < 8; i++) {
      await at(game, 'card-next').click();
      await expect(game.page.getByLabel(`${i + 1} of 8`)).toBeAttached();
    }
    if (round % 2) {
      await game.page.setViewportSize({ width: 320, height: 568 });
      await game.page.waitForTimeout(400);
      await game.page.setViewportSize({ width: 820, height: 1180 });
      await game.page.waitForTimeout(400);
      await game.page.setViewportSize({ width: 390, height: 844 });
      await game.settled(round > 2 ? 700 : 100);
    }
    await at(game, 'card-back').click();
    await expect(game.page.getByLabel('7 of 8')).toBeAttached();
    await game.settled(round > 2 ? 700 : 50);
    await game.page.evaluate(() => (window as unknown as { seen: string[] }).seen.push('--- opens another text'));
    await game.do((g) => g.nav.push('legal', { text: 'privacy-notice' }));
    await game.at('legal');
    await at(game, 'text-privacy-notice').getByTestId('back').click();
    await expect(game.page.getByTestId('text-privacy-notice')).toHaveCount(0);
    await game.settled();
    const seen = await game.page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    console.log(`round ${round}\n${seen.slice(-40).join('\n')}`);
    await expect(game.page.getByLabel('7 of 8')).toBeVisible({ timeout: 5000 });
  });
