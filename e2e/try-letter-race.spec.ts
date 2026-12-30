import { confirm, joinAsGrownUp, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';

const slow = async (game: Game, rate: number) => {
  const hand = await game.page.context().newCDPSession(game.page);
  await hand.send('Emulation.setCPUThrottlingRate', { rate });
};

for (const rate of [8, 20])
  test(`a slow phone, ${rate}`, async ({ game: mum, anotherPhone }) => {
    test.setTimeout(280_000);
    await mum.open();
    await signUp(mum);
    const dad = await anotherPhone({ size: 'small' });
    const start = Date.now();
    const said: string[] = [];
    dad.page.on('request', (one) => {
      if (one.url().includes('/v1/me')) said.push(`${Date.now() - start} asks`);
    });
    dad.page.on('requestfailed', (one) => {
      if (one.url().includes('/v1/me')) said.push(`${Date.now() - start} FAILED ${one.failure()?.errorText}`);
    });
    dad.page.on('response', (one) => {
      if (one.url().includes('/v1/me'))
        void one.json().then(
          (reply: { emailVerified?: boolean }) => said.push(`${Date.now() - start} hears ${one.status()} ${reply.emailVerified}`),
          (problem: Error) => said.push(`${Date.now() - start} no answer: ${problem.message.slice(0, 80)}`),
        );
    });
    await slow(dad, rate);
    await slow(mum, rate);
    const { email } = await joinAsGrownUp(mum, dad);
    said.push(`${Date.now() - start} joined`);
    await confirm(dad, email);
    said.push(`${Date.now() - start} confirmed`);
    const known = () => dad.do((g) => g.stores.session.getState().emailVerified);
    said.push(`${Date.now() - start} knows ${await known()}`);
    await dad.do((g) => {
      g.grownUp('yes');
      g.nav.push('familyStore');
    });
    for (let i = 0; i < 10; i++) {
      await dad.page.waitForTimeout(1_500);
      said.push(`${Date.now() - start} knows ${await known()}`);
    }
    console.log(`RATE ${rate}\n${said.join('\n')}`);
  });
