import { test } from './support/game.ts';
test('above', async ({ game }) => {
  await game.open({ as: 'new', size: 'tablet' });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'flag', key: 'ui:welcome', value: 5 });
    g.nav.reset('welcome');
  });
  const look = async (when: string) =>
    console.log(
      when,
      await game.page.getByTestId('welcome-back').filter({ visible: true }).evaluate((button) => {
        const solid = document.createElement('style');
        solid.textContent = '* { pointer-events: auto !important }';
        document.head.append(solid);
        const { x, y, width, height } = button.getBoundingClientRect();
        const pile = document.elementsFromPoint(x + width / 2, y + height / 2);
        solid.remove();
        return pile.slice(0, 6).map((one) => {
          const up: string[] = [];
          for (let e: Element | null = one; e && up.length < 6; e = e.parentElement) up.push(e.getAttribute('data-testid') ?? e.tagName);
          return up.join('<') + (button.contains(one) ? ' BUTTON' : '');
        });
      }),
    );
  const part = (id: string) => game.page.getByTestId(id).filter({ visible: true });
  await part('friend-fortling').click();
  await part('friends-come').click();
  await part('feeling-shy').waitFor();
  await game.page.waitForTimeout(3000);
  await look('before');
  await part('feeling-shy').click();
  await game.page.waitForTimeout(2500);
  await part('charm-table').waitFor();
  for (const one of await part('charm-table').locator('[data-testid^=charm-]').all()) await one.click({ force: true }).catch(() => undefined);
  await game.text(/Rest a finger here/).waitFor({ timeout: 15_000 });
  for (let i = 0; i < 4; i++) {
    await look(`game ${i}`);
    await game.page.waitForTimeout(700);
  }
});
