import type { Page } from '@playwright/test';
import { confirm, joinAsGrownUp, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';

const listen = (page: Page, name: string, start: number, said: string[]): void => {
  const say = (text: string) => said.push(`${name} ${Date.now() - start} ${text}`);
  page.on('request', (one) => {
    if (one.url().includes('/v1/')) say(`asks ${one.method()} ${one.url().replace(/^.*\/v1/, '')}`);
  });
  page.on('requestfailed', (one) => {
    if (one.url().includes('/v1/')) say(`FAILED ${one.url().replace(/^.*\/v1/, '')} ${one.failure()?.errorText}`);
  });
  page.on('response', (one) => {
    if (!one.url().includes('/v1/')) return;
    const path = one.url().replace(/^.*\/v1/, '');
    void one.text().then(
      (text) => say(`hears ${path} ${one.status()} ${/"emailVerified":\w+/.exec(text)?.[0] ?? ''} ${one.ok() ? '' : text.slice(0, 160)}`),
      (problem: Error) => say(`no answer ${path}: ${problem.message.slice(0, 80)}`),
    );
  });
  page.on('websocket', (one) => {
    say('line opens');
    one.on('framereceived', ({ payload }) => say(`called ${String(payload).slice(0, 120)}`));
    one.on('close', () => say('line closes'));
  });
};
const inPesos = (game: Game): Promise<void> =>
  game.do((g) => {
    g.services.store.prices = async (ids) =>
      Object.fromEntries(ids.map((id) => [id, { text: 'MX$59.00', amount: 59, currency: 'MXN' }]));
  });
const openStore = (game: Game): Promise<void> =>
  game.do((g) => {
    g.grownUp('yes');
    g.nav.push('familyStore');
  });

for (const turn of [1, 2, 3])
  test(`the father, ${turn}`, async ({ game: mum, anotherPhone }) => {
    test.setTimeout(200_000);
    const start = Date.now();
    const said: string[] = [];
    try {
      await mum.open();
      await signUp(mum);
      const dad = await anotherPhone({ size: 'small' });
      listen(dad.page, 'dad', start, said);
      const { email } = await joinAsGrownUp(mum, dad);
      said.push(`${Date.now() - start} joined`);
      await confirm(dad, email);
      said.push(`${Date.now() - start} confirmed`);
      const known = () =>
        dad.do((g) => {
          const { status, role, emailVerified, problem } = g.stores.session.getState();
          return JSON.stringify({ status, role, emailVerified, problem, online: g.services.net.online(), now: g.services.clock.now() });
        });
      said.push(`${Date.now() - start} knows ${await known()}`);
      for (const phone of [mum, dad]) await inPesos(phone);
      await openStore(mum);
      await mum.page.getByTestId('store-on').click();
      said.push(`${Date.now() - start} mother switches on, dad knows ${await known()}`);
      await openStore(dad);
      for (let i = 0; i < 8; i++) {
        await dad.page.waitForTimeout(1_500);
        said.push(`${Date.now() - start} knows ${await known()}`);
      }
      said.push(await dad.page.evaluate(() => [...document.querySelectorAll('[data-testid^=store-]')].map((one) => one.getAttribute('data-testid')).join(' ')));
    } finally {
      console.log(`TURN ${turn}\n${said.join('\n')}`);
    }
  });
