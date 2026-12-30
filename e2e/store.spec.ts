/** The family store: who may come in, a limit before anything else, one clear step for each purchase, and no price anywhere else in the game. */
import type { OrderInfo } from '@game/core';
import type { Locator } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import { addKid, confirm, joinAsGrownUp, pair, signUp } from './support/family.ts';
import type { Game, Size } from './support/game.ts';
import { expect, test } from './support/game.ts';

/** The newest one: below the rules or a text the store is still there. */
const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true }).last();
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();
/** "9,99", "$4.99", "MX$59", "€10": what money looks like in any store. */
const MONEY = /[€$]|\d[.,]\d\d(?!\d)/;
const readable = (game: Game): Promise<string> =>
  // biome-ignore lint/performance/useDomNodeTextContent: only what somebody could read, not what is hidden
  game.page.evaluate(() => document.body.innerText);
const noMoney = async (game: Game): Promise<void> => expect(await readable(game)).not.toMatch(MONEY);

/** The page is longer than a phone: brings one part of it to the middle before the picture is taken. */
async function show(
  game: Game,
  name: string,
  id: string,
  { also = [], block = 'center' }: { also?: Size[]; block?: 'center' | 'start' } = {},
): Promise<void> {
  await at(game, id).evaluate((part, where) => part.scrollIntoView({ block: where }), block);
  await game.picture(name, { also });
}

const openStore = (game: Game): Promise<void> =>
  game.do((g) => {
    g.grownUp('yes');
    g.nav.push('familyStore');
  });
/** Purchases are on, with the limit that everybody begins with. */
async function openShelves(game: Game): Promise<void> {
  await openStore(game);
  await touch(game, 'store-on');
  await expect(at(game, 'buy-keeper-pass-30')).toBeVisible();
}
/** A phone from Mexico: other money, and prices that nobody can calculate from ours. */
const inPesos = (game: Game): Promise<void> =>
  game.do((g) => {
    const cost: Record<string, number> = {
      'family-outfit-dragon': 59,
      'family-outfit-bee': 59,
      'family-lantern-toast': 39,
      'family-pack-cloud': 39,
      'keeper-pass-30': 99,
      'cloud-rides-5': 39,
      'supporter-pack': 199,
    };
    g.services.store.prices = async (ids) =>
      Object.fromEntries(
        ids.map((id) => [id, { text: `MX$${cost[id]!.toFixed(2)}`, amount: cost[id]!, currency: 'MXN' }]),
      );
  });
const sellShortcuts = (game: Game, yes: boolean): Promise<void> =>
  game.do((g, on) => {
    g.stores.game.setState(({ content }) => ({
      content: { ...content, live: { ...content.live, flags: { ...content.live.flags, sellShortcuts: on } } },
    }));
  }, yes);
const own = async (game: Game): Promise<string> => (await game.state()).session.playerId!;
const orders = (game: Game): Promise<OrderInfo[]> => game.do((g) => g.services.net.call('GET /v1/shop/orders'));
/** Multiplies like a grown-up and taps the answer. */
async function answer(game: Game): Promise<void> {
  // the store looks at the orders of the family first
  await expect(game.page.getByTestId('grown-up-question')).toBeVisible();
  const { factors } = (await game.do((g) => g.question()))!;
  for (const digit of String(factors[0] * factors[1])) await game.page.getByTestId(`grown-up-key-${digit}`).click();
  await game.page.getByTestId('grown-up-key-sign-check').click();
}

test('a guest, an unopened letter and the phone of a child: the reason, a way on, and no price', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  await openStore(mum);
  await isSeen(mum, 'Things that you buy belong to a family account');
  await noMoney(mum);
  await mum.picture('door-guest', { also: ['small', 'tablet'] });
  await touch(mum, 'store-account');
  await mum.at('account');
  await isSeen(mum, 'What it is good for');
  await mum.do((g) => g.nav.reset('globe'));

  const { email } = await signUp(mum, { confirmed: false });
  await openStore(mum);
  await isSeen(mum, 'Confirm your email address first.');
  await noMoney(mum);
  await mum.picture('door-letter', { also: ['small'] });
  await touch(mum, 'store-letter');
  await mum.at('account');
  await confirm(mum, email);
  await mum.do((g) => g.nav.back());
  await isSeen(mum, 'The whole game is free');

  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await openStore(kid);
  await isSeen(kid, 'This works on the phone of a grown-up.');
  await noMoney(kid);
  await kid.picture('door-child', { also: ['small'] });
});

test('whoever waits in front of the door and opens the letter on the computer does not have to touch anything', async ({
  game: mum,
  anotherPhone: another,
}) => {
  await mum.open();
  const { email } = await signUp(mum, { confirmed: false });
  await openStore(mum);
  await isSeen(mum, 'Confirm your email address first.');
  await confirm(await another(), email);
  await isSeen(mum, 'The whole game is free');
});

test('nobody comes in without a grown-up', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.grownUp('no');
    g.nav.push('familyStore');
  });
  await game.page.waitForTimeout(500);
  expect((await game.state()).screen).toBe('globe');
});

test('the first visit: what it is, a limit in the money of the family, and off again at once', async ({
  game: mum,
}) => {
  await mum.open();
  await signUp(mum);
  await inPesos(mum);
  await openStore(mum);
  await isSeen(mum, 'There is no subscription.');
  await expect(at(mum, 'store-limit')).toContainText('US$10');
  await isSeen(mum, 'Here that is about MX$200.');
  await mum.picture('off', { also: ['small', 'tablet'] });

  // less counts at once, more waits for one night
  await mum.tap('Less');
  await isSeen(mum, 'Here that is about MX$180.');
  await expect(mum.page.getByText(/From tomorrow/)).toHaveCount(0);
  await mum.tap('More');
  await mum.tap('More');
  await isSeen(mum, /From tomorrow, .* Until then the limit is US\$10/);
  await mum.picture('off-more', { also: ['small'] });
  await touch(mum, 'store-on');
  await isSeen(mum, 'This month: about MX$0 of MX$200');
  await expect.poll(() => mum.do((g) => g.stores.session.getState().nextCap?.cents)).toBe(1100);
  await mum.picture('open', { also: ['small', 'tablet'] });

  await touch(mum, 'store-switch-off');
  await isSeen(mum, 'The whole game is free');
  await expect(mum.page.getByTestId('dialog')).toHaveCount(0);
  await expect(at(mum, 'store-on')).toBeVisible();
});

test('every price as the store writes it, what each thing is not, and nobody is recommended', async ({ game: mum }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  await inPesos(mum);
  await openShelves(mum);
  const prices = mum.page.getByTestId(/^buy-/);
  await expect(prices).toHaveText(['MX$59.00', 'MX$59.00', 'MX$39.00', 'MX$39.00', 'MX$99.00', 'MX$199.00']);
  await show(mum, 'offer-look', 'offer-family-outfit-bee', { also: ['small', 'tablet'] });
  await show(mum, 'offer-pass', 'offer-keeper-pass-30', { also: ['small'] });
  await show(mum, 'offer-thanks', 'offer-supporter-pack', { also: ['small'] });

  // the switch in the console
  await sellShortcuts(mum, true);
  await expect(prices).toHaveCount(7);
  await isSeen(mum, 'Never needed. One ride a week is free for everybody.');
  await show(mum, 'offer-rides', 'offer-cloud-rides-5');
  // the server sells none: the page says so, and nothing was ordered
  await mum.do((g) => g.pay('approve'));
  await touch(mum, 'buy-cloud-rides-5');
  await isSeen(mum, 'Not on sale right now, or already there.');
  await show(mum, 'refused-not-on-sale', 'offer-cloud-rides-5');
  expect(await orders(mum)).toEqual([]);
  await sellShortcuts(mum, false);
  await expect(prices).toHaveCount(6);

  // how the money comes back can be read before anything is bought
  await touch(mum, 'store-refunds');
  await mum.at('legal');
  await isSeen(mum, 'Purchases and refunds');
  await isSeen(mum, /You can get your money back/);
  await mum.do((g) => g.nav.back());
  await touch(mum, 'store-terms');
  await mum.at('legal');
  await mum.do((g) => g.nav.back());
  await touch(mum, 'store-month');
  await mum.at('safety');
});

test('a look for a child: one question, one sheet, and it lies in the wardrobe of the child', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const leo = await addKid(mum, { name: 'Brave Lantern' });
  await addKid(mum, { name: 'Curious Kite', ageBand: 'little' });
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, leo);
  await openShelves(mum);
  await mum.picture('family', { also: ['small', 'tablet'] });

  // a price before a face: one touch answers for whom
  await touch(mum, 'buy-family-outfit-bee');
  await expect(at(mum, `store-who-first-${leo.id}`)).toBeVisible();
  await mum.picture('for-whom', { also: ['small', 'tablet'] });
  await touch(mum, `store-who-first-${leo.id}`);
  await expect(mum.page.getByTestId('sandbox-payment')).toBeVisible();
  await expect(at(mum, 'buy-keeper-pass-30')).toBeDisabled();
  await mum.page.getByTestId('sandbox-approve').click();
  await isSeen(mum, 'Brave Lantern finds it in the wardrobe.');
  await mum.picture('there', { also: ['small', 'tablet'] });
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'Brave Lantern has this already.');
  await isSeen(mum, 'This month: about €3 of €10');
  await expect(at(mum, 'buy-family-outfit-bee')).toHaveCount(0);
  await show(mum, 'has-it', 'offer-family-outfit-bee');
  await show(mum, 'bought', 'store-orders', { also: ['small', 'tablet'] });
  await isSeen(mum, /^Brave Lantern, /);

  const wardrobe = async (): Promise<string[]> => {
    await kid.do((g) => g.stores.game.getState().syncNow());
    return (await kid.state()).player.wardrobe.owned;
  };
  await expect.poll(wardrobe).toContain('outfit-bee');
  // the others do not have it
  await touch(mum, `store-who-${await own(mum)}`);
  await expect(at(mum, 'buy-family-outfit-bee')).toBeVisible();
});

test('a pass for the own lantern says its days, and never a date', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  await mum.do((g) => g.pay('approve'));
  await touch(mum, 'buy-keeper-pass-30');
  await isSeen(mum, /has more room in the lantern now, for 30 days with a walk/);
  await mum.picture('there-pass');
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'The pass still has 30 days with a walk.');
  await expect(at(mum, 'buy-keeper-pass-30')).toBeVisible();
  await show(mum, 'pass-again', 'offer-keeper-pass-30', { also: ['small'] });
  expect((await mum.state()).player.passDays).toBe(30);

  // 4.99 are gone, a second pass still fits, and a big one does not: no question, no order, and the way to the rules
  await touch(mum, 'buy-supporter-pack');
  await isSeen(mum, 'This would be more than your limit for this month.');
  await show(mum, 'refused-limit', 'offer-supporter-pack', { also: ['small'] });
  expect(await orders(mum)).toHaveLength(1);
  await touch(mum, 'store-rules');
  await mum.at('safety');
  await mum.do((g) => g.nav.back());
  await touch(mum, 'buy-keeper-pass-30');
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'The pass still has 60 days with a walk.');
  await isSeen(mum, 'This month: about €10 of €10');
});

test('the server has the last word about the limit', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  // bought a moment ago on the phone of the other grown-up: this page does not know it yet
  await mum.page.route('**/v1/shop/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fulfill({ status: 403, json: { error: 'monthlyCap', message: '' } });
  });
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'This would be more than your limit for this month.');
  // another error comes in the words of the family
  await mum.do((g) => g.offline(true));
  await touch(mum, 'buy-family-lantern-toast');
  await isSeen(mum, 'The postman is asleep.');
  await show(mum, 'refused-offline', 'offer-family-lantern-toast');
});

test('whoever changes their mind hears nothing, and two purchases ask twice', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  await mum.do((g) => {
    g.pay('cancel');
    g.grownUp('ask');
  });
  const question = mum.page.getByTestId('grown-up-question');
  // no to the question
  await touch(mum, 'buy-family-outfit-bee');
  await expect(question).toBeVisible();
  await expect(question).toContainText(/Bumblebee Suit for .*: €2\.99/);
  await mum.picture('question', { also: ['small'] });
  await mum.tap('Cancel');
  await expect(question).toHaveCount(0);
  expect(await orders(mum)).toEqual([]);
  // yes to the question, no to the sheet of the store
  await touch(mum, 'buy-family-outfit-bee');
  await answer(mum);
  await expect.poll(async () => (await orders(mum)).map(({ status }) => status)).toEqual(['expired']);
  await expect(at(mum, 'buy-family-outfit-bee')).toBeEnabled();
  await expect(mum.page.getByTestId('dialog')).toHaveCount(0);
  await expect(mum.page.getByTestId('store-refusal')).toHaveCount(0);
  await expect(mum.page.getByTestId('store-orders')).toHaveCount(0);
  await isSeen(mum, 'This month: about €0 of €10');

  await mum.do((g) => g.pay('approve'));
  for (const id of ['family-lantern-toast', 'family-pack-cloud']) {
    await touch(mum, `buy-${id}`);
    await expect(question).toBeVisible();
    await answer(mum);
    await isSeen(mum, 'It is there');
    await touch(mum, 'dialog-yes');
    await expect(mum.page.getByTestId('dialog')).toHaveCount(0);
  }
  expect((await mum.state()).player.wardrobe.owned).toEqual(expect.arrayContaining(['lantern-toast', 'pack-cloud']));
});

test('fingers that drum on a price buy it once', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  await mum.do((g) => g.pay('approve'));
  await at(mum, 'buy-keeper-pass-30').evaluate((one: HTMLElement) => {
    one.click();
    one.click();
  });
  await isSeen(mum, 'It is there');
  await touch(mum, 'dialog-yes');
  await expect(mum.page.getByTestId('dialog')).toHaveCount(0);
  expect(await orders(mum)).toHaveLength(1);
});

test('somebody else agrees later, and it comes by itself', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  await mum.do((g) => g.pay('later'));
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'Somebody else has to agree first');
  await mum.picture('later', { also: ['small'] });
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'Not finished yet');
  await expect(at(mum, 'buy-family-outfit-bee')).toBeVisible();
  await mum.do((g) => g.agreeLater());
  await expect(at(mum, 'store-order')).toContainText('It is there');
  await expect(at(mum, 'offer-family-outfit-bee')).toContainText('has this already.');
  expect((await mum.state()).player.wardrobe.owned).toContain('outfit-bee');

  // paid, and the store has not told our server yet
  const receipts = '**/v1/shop/orders/*/confirm';
  await mum.page.route(receipts, (route) =>
    route.fulfill({ status: 503, json: { error: 'receiptPending', message: '' } }),
  );
  await mum.do((g) => g.pay('approve'));
  await touch(mum, 'buy-family-lantern-toast');
  await isSeen(mum, 'We are still waiting for the receipt.');
  await mum.picture('checking', { also: ['small'] });
  await touch(mum, 'dialog-yes');
  await mum.page.unroute(receipts);
  await touch(mum, 'store-missing');
  await expect.poll(async () => (await mum.state()).player.wardrobe.owned).toContain('lantern-toast');
  await expect(at(mum, 'offer-family-lantern-toast')).toContainText('has this already.');
});

test('a payment that nobody confirms, one that the store cannot do, and money that came back', async ({
  game: mum,
}) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  // the server refuses the receipt: money may have moved, so nobody says that it has not
  await mum.do((g) => g.pay('decline'));
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, /If it took money, write to \S+@\S+/);
  await mum.picture('declined', { also: ['small'] });
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'This did not work');

  await mum.do((g) => {
    g.services.store.buy = async () => ({ status: 'failed', message: 'Billing is not available' });
  });
  await touch(mum, 'buy-family-lantern-toast');
  await isSeen(mum, 'It costs nothing.');
  await expect(mum.page.getByText('Billing is not available')).toHaveCount(0);
  await mum.picture('failed', { also: ['small'] });
  await touch(mum, 'dialog-yes');

  await mum.page.route('**/v1/shop/orders', async (route) => {
    const response = await route.fetch();
    const list = (await response.json()) as OrderInfo[];
    const [newest] = list;
    const old = (n: number, some: Partial<OrderInfo>): OrderInfo => ({
      ...newest!,
      id: `old-${n}`,
      createdAt: newest!.createdAt - n * 40 * 86_400_000,
      ...some,
    });
    const before = [
      old(1, { status: 'refunded', offerId: 'supporter-pack' }),
      old(2, { status: 'granted', offerId: 'keeper-pass-30' }),
      old(3, { status: 'paid', offerId: 'gone', forPlayerId: 'gone' }),
    ];
    await route.fulfill({ response, json: [...list, ...before] });
  });
  await touch(mum, 'store-missing');
  await isSeen(mum, /We have asked the store again/);
  await isSeen(mum, 'Money came back');
  await mum.tap('Show all');
  await isSeen(mum, /^Somebody from before, /);
  await show(mum, 'orders', 'store-orders', { also: ['small'] });
});

test('a suit that is paid twice: the second payment was not needed, and the page says how its money comes back', async ({
  game: mum,
}) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  // the first one waits for cash, and she does not want to wait
  await mum.do((g) => g.pay('later'));
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'Somebody else has to agree first');
  await touch(mum, 'dialog-yes');
  await mum.do((g) => g.pay('approve'));
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'If you pay now as well, your family pays twice.');
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'It is there');
  await touch(mum, 'dialog-yes');
  await expect(mum.page.getByTestId('dialog')).toHaveCount(0);

  // then the cash arrives all the same
  await mum.do((g) => g.agreeLater());
  await isSeen(mum, 'Not needed. Google sends the money back by itself after three days.');
  await expect(at(mum, 'offer-family-outfit-bee')).toContainText('has this already.');
  expect((await orders(mum)).map(({ status, needless }) => [status, needless]).sort()).toEqual([
    ['granted', undefined],
    ['paid', true],
  ]);
  await show(mum, 'not-needed', 'store-orders', { also: ['small'] });

  // father was quicker by a second: here the server says it at once
  const receipts = '**/v1/shop/orders/*/confirm';
  await mum.page.route(receipts, (route) =>
    route.fulfill({ status: 409, json: { error: 'receiptUsed', message: '' } }),
  );
  await touch(mum, 'buy-family-lantern-toast');
  await isSeen(mum, 'This payment was not needed');
  await mum.picture('paid-twice', { also: ['small'] });
  await mum.page.unroute(receipts);
});

test('no connection, and a store that does not answer', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await mum.do((g) => {
    const { store } = g.services;
    const { prices } = store;
    store.prices = async () => {
      throw new Error('The store of this phone is not available');
    };
    (g as unknown as { repair(): void }).repair = () => {
      store.prices = prices;
    };
  });
  await mum.do((g) => g.offline(true));
  await openStore(mum);
  await isSeen(mum, 'The postman is asleep.');
  await mum.picture('offline', { also: ['small'] });
  await mum.do((g) => g.offline(false));
  await isSeen(mum, 'The whole game is free');
  // the limit can be chosen all the same, in dollars
  await expect(mum.page.getByText(/Here that is about/)).toHaveCount(0);
  await touch(mum, 'store-on');
  await isSeen(mum, 'The store of this phone is not answering.');
  await isSeen(mum, 'This month: 0 of 10 US dollars');
  await mum.picture('silent', { also: ['small', 'tablet'] });
  await mum.do((g) => (g as unknown as { repair(): void }).repair());
  await mum.tap('Try again');
  await expect(at(mum, 'buy-keeper-pass-30')).toBeVisible();
});

test('whoever looks for the card for minutes comes back into the open store, and sees what was bought', async ({
  game: mum,
}) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  /** The sheet of the store lies in front of the game like another app: Android calls that leaving. */
  const inFront = (yes: boolean): Promise<void> =>
    mum.page.evaluate(
      (state) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
        document.dispatchEvent(new Event('visibilitychange'));
      },
      yes ? 'visible' : 'hidden',
    );
  await touch(mum, 'buy-family-outfit-bee');
  await expect(mum.page.getByTestId('sandbox-approve')).toBeVisible();
  await inFront(false);
  await mum.do((g) => g.passTime(150_000));
  await mum.do((g) => g.pay('approve'));
  await inFront(true);
  await isSeen(mum, 'It is there');
  await mum.at('familyStore');
  // somebody else has had the phone for that long: then the rooms of the grown-ups are closed
  await mum.do((g) => g.pay(null));
  await touch(mum, 'dialog-yes');
  await inFront(false);
  await mum.do((g) => g.passTime(90_000));
  await inFront(true);
  await expect.poll(async () => (await mum.state()).device.parentOpen).toBe(false);
});

test('a tired mother presses twice, closes the app, and pays once', async ({ game: mum }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  await mum.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  const leo = await addKid(mum, { name: 'Brave Lantern' });
  await openShelves(mum);
  await touch(mum, `store-who-${leo.id}`);
  await mum.do((g) => g.pay('later'));
  await touch(mum, 'buy-keeper-pass-30');
  await isSeen(mum, 'Primero tiene que aceptar otra persona');
  await mum.picture('later-story', { also: ['small'], languages: ['es'] });
  await touch(mum, 'dialog-yes');
  await isSeen(mum, 'Todavía no termina');

  // the same once more: the page knows about the first one, and waiting is the easy answer
  await touch(mum, 'buy-keeper-pass-30');
  await isSeen(mum, 'Ya está en camino');
  await isSeen(mum, 'A Farol Valiente le llega solo en cuanto termine el pago.');
  await mum.picture('again', { also: ['small', 'tablet'], languages: ['es'] });
  await touch(mum, 'dialog-no');
  await expect(mum.page.getByTestId('dialog')).toHaveCount(0);
  expect(await orders(mum)).toHaveLength(1);

  // the app was closed meanwhile, and a payment in cash takes days: the list still knows it when the server has given up
  await mum.reopen();
  await mum.page.route('**/v1/shop/orders', async (route) => {
    const response = await route.fetch();
    const list = (await response.json()) as OrderInfo[];
    await route.fulfill({ response, json: list.map((one) => ({ ...one, status: 'expired' })) });
  });
  await openStore(mum);
  await isSeen(mum, 'Todavía no termina');
  // somebody may still pay it, so the limit of the month knows it as well
  await isSeen(mum, /^Este mes: más o menos 5\s€ de 10\s€/);
  await mum.page.unroute('**/v1/shop/orders');
  await mum.do((g) => g.agreeLater());
  await expect(at(mum, 'store-order')).toContainText('Ya está aquí');
  await expect(at(mum, 'store-order')).toHaveCount(1);

  // paid, and the app is closed before our server has seen the receipt
  await mum.page.route('**/v1/shop/orders/*/confirm', (route) => route.abort());
  await mum.do((g) => g.pay('approve'));
  await touch(mum, `store-who-${leo.id}`);
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'Pagado');
  await mum.picture('checking-story', { languages: ['es'] });
  await touch(mum, 'dialog-yes');
  await expect(at(mum, 'store-order').first()).toBeVisible();
  await isSeen(mum, 'Pagado y en camino');
  await isSeen(mum, 'Pagado y en camino para Farol Valiente.');
  await expect(at(mum, 'buy-family-outfit-bee')).toHaveCount(0);
  await show(mum, 'on-its-way', 'store-orders', { also: ['small'] });
  await mum.page.unroute('**/v1/shop/orders/*/confirm');
  await mum.reopen();
  await expect
    .poll(async () => (await orders(mum)).map(({ status }) => status), { timeout: 30_000 })
    .toEqual(['granted', 'granted']);
});

test('a child of nine with the unlocked phone of a grown-up sees a question, and buys nothing', async ({
  game: mum,
}) => {
  await mum.open();
  await signUp(mum);
  await openShelves(mum);
  await mum.do((g) => {
    g.pay('approve');
    g.grownUp('ask');
    // the room of the grown-ups is still open from a moment ago
    g.parent(true);
  });
  const question = mum.page.getByTestId('grown-up-question');
  await touch(mum, 'buy-family-outfit-dragon');
  await expect(question).toBeVisible();
  for (const digit of '123') await mum.page.getByTestId(`grown-up-key-${digit}`).click();
  await mum.page.getByTestId('grown-up-key-sign-check').click();
  await mum.page.waitForTimeout(500);
  if (await question.isVisible()) await mum.tap('Cancel');
  await expect(question).toHaveCount(0);
  expect(await orders(mum)).toEqual([]);
  expect((await mum.state()).player.wardrobe.owned).not.toContain('outfit-dragon');
  // more than the limit: that waits for a day, and the phone of the mother says so
  await touch(mum, 'store-switch-off');
  await expect(at(mum, 'store-on')).toBeVisible();
  for (let i = 0; i < 20; i++) await mum.tap('More');
  await expect(at(mum, 'store-limit')).toContainText('US$30');
  await touch(mum, 'store-on');
  await isSeen(mum, 'This month: about €0 of €10');
  // and when the room closes, the store is gone with it
  await mum.do((g) => g.parent(false));
  await mum.do((g) => g.nav.reset('globe'));
  await mum.do((g) => {
    g.grownUp('no');
    g.nav.push('familyStore');
  });
  await mum.page.waitForTimeout(500);
  expect((await mum.state()).screen).toBe('globe');
});

test('a father in Mexico reaches the limit in the middle of a purchase, and reads that nothing was paid', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const dad = await anotherPhone({ size: 'small' });
  await confirm(dad, (await joinAsGrownUp(mum, dad)).email);
  for (const phone of [mum, dad]) await inPesos(phone);
  await openShelves(mum);
  await openStore(dad);
  const own = (await dad.state()).session.playerId!;
  await touch(dad, `store-who-${own}`);
  await dad.do((g) => {
    g.pay('approve');
    g.grownUp('ask');
  });
  await touch(dad, 'buy-supporter-pack');
  await expect(dad.page.getByTestId('grown-up-question')).toBeVisible();
  // the mother is quicker: her look counts for the same limit
  await mum.do((g) => g.pay('approve'));
  await touch(mum, 'buy-family-outfit-bee');
  await touch(mum, `store-who-first-${(await mum.state()).session.playerId!}`);
  await isSeen(mum, 'It is there');
  await answer(dad);
  await isSeen(dad, 'This would be more than your limit for this month.');
  await isSeen(dad, 'Nothing was paid.');
  await isSeen(dad, 'This month: about MX$59 of MX$200');
  await show(dad, 'father-limit', 'offer-supporter-pack', { also: ['phone'] });
  expect(await orders(dad)).toHaveLength(1);
  await expect(dad.page.getByTestId('sandbox-payment')).toHaveCount(0);
  await touch(dad, 'store-rules');
  await dad.at('safety');
});

test('a father does not pay for what the mother has chosen to pay with cash', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const leo = await addKid(mum, { name: 'Brave Lantern' });
  const dad = await anotherPhone();
  await confirm(dad, (await joinAsGrownUp(mum, dad)).email);
  await openShelves(mum);
  // his page is open already, and nobody tells it what happens on the other phone
  await openStore(dad);
  await touch(dad, `store-who-${leo.id}`);
  await isSeen(dad, 'This month: about €0 of €10');

  await mum.do((g) => g.pay('later'));
  await touch(mum, `store-who-${leo.id}`);
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'Somebody else has to agree first');
  await touch(mum, 'dialog-yes');

  await dad.do((g) => g.pay('approve'));
  await touch(dad, 'buy-family-outfit-bee');
  await isSeen(dad, 'It is already on its way');
  await isSeen(dad, 'Somebody in your family has chosen it.');
  await dad.picture('father-again', { also: ['small', 'tablet'], languages: ['en'] });
  await touch(dad, 'dialog-no');
  await expect(dad.page.getByTestId('dialog')).toHaveCount(0);
  expect(await orders(dad)).toHaveLength(1);
  await isSeen(dad, 'This month: about €3 of €10');
  await expect(at(dad, 'store-order')).toContainText('Not finished yet');
  await dad.page.getByTestId('store-open').evaluate((page) => page.scrollIntoView({ block: 'start' }));
  await dad.picture('father-month', { also: ['small'] });
  await show(dad, 'father-waits', 'store-orders', { also: ['small'] });

  // for himself he may have it: nobody asks twice, and Leo's still waits
  await touch(dad, `store-who-${await own(dad)}`);
  await touch(dad, 'buy-family-outfit-bee');
  await isSeen(dad, 'It is there');
  await touch(dad, 'dialog-yes');
  await expect(at(dad, 'offer-family-outfit-bee')).toContainText('has this already.');

  // the cash arrives
  await mum.do((g) => g.agreeLater());
  await expect(at(mum, 'store-order').first()).toBeVisible();
  await expect.poll(async () => (await orders(mum)).map(({ status }) => status)).toEqual(['granted', 'granted']);
  await touch(dad, `store-who-${leo.id}`);
  // his page still offers it, and one touch is enough to see that it is there
  await touch(dad, 'buy-family-outfit-bee');
  await expect(at(dad, 'offer-family-outfit-bee')).toContainText('Brave Lantern has this already.');
  expect(await orders(dad)).toHaveLength(2);
});

test('a father is still being asked who he is while the mother chooses cash, and pays nothing either', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const leo = await addKid(mum, { name: 'Brave Lantern' });
  const dad = await anotherPhone();
  await confirm(dad, (await joinAsGrownUp(mum, dad)).email);
  await openShelves(mum);
  await openStore(dad);
  for (const phone of [mum, dad]) await touch(phone, `store-who-${leo.id}`);
  // his store has looked already, and saw nothing
  await dad.do((g) => {
    g.pay('approve');
    g.grownUp('ask');
  });
  await touch(dad, 'buy-family-outfit-bee');
  await expect(dad.page.getByTestId('grown-up-question')).toBeVisible();
  await mum.do((g) => g.pay('later'));
  await touch(mum, 'buy-family-outfit-bee');
  await isSeen(mum, 'Somebody else has to agree first');
  await touch(mum, 'dialog-yes');
  await answer(dad);
  await isSeen(dad, 'It is already on its way');
  await isSeen(dad, 'If you pay now as well, your family pays twice.');
  await touch(dad, 'dialog-no');
  await expect(dad.page.getByTestId('dialog')).toHaveCount(0);
  expect(await orders(dad)).toHaveLength(1);
  await isSeen(dad, 'This month: about €3 of €10');

  // the limit leaves no room for a second pass. He has to hear that the first one comes, or he would make room for it
  await touch(mum, 'buy-keeper-pass-30');
  await isSeen(mum, 'Somebody else has to agree first');
  await touch(mum, 'dialog-yes');
  await touch(dad, 'buy-keeper-pass-30');
  await isSeen(dad, 'It is already on its way');
  await isSeen(dad, 'A second one would be more than your limit for this month.');
  await expect(at(dad, 'dialog-no')).toHaveCount(0);
  await dad.picture('father-full', { also: ['small', 'tablet'] });
  await touch(dad, 'dialog-yes');
  await expect(dad.page.getByTestId('dialog')).toHaveCount(0);
  await expect(at(dad, 'store-refusal')).toHaveCount(0);
  await expect(dad.page.getByTestId('grown-up-question')).toHaveCount(0);
  expect(await orders(dad)).toHaveLength(2);
  await isSeen(dad, 'This month: about €8 of €10');
});

test('something that is taken off the shelf while somebody decides says so', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  const leo = await addKid(mum);
  await openShelves(mum);
  await sellShortcuts(mum, true);
  await touch(mum, 'buy-cloud-rides-5');
  await expect(at(mum, `store-who-first-${leo.id}`)).toBeVisible();
  await sellShortcuts(mum, false);
  await touch(mum, `store-who-first-${leo.id}`);
  await isSeen(mum, 'Not on sale right now, or already there.');
  await expect(mum.page.getByTestId('offer-cloud-rides-5')).toHaveCount(0);
  expect(await orders(mum)).toEqual([]);
});

test('a grandfather with the largest letters, who listens to the screen and loses the network while he pays', async ({
  game: grandpa,
}) => {
  await grandpa.open({ size: 'small' });
  await signUp(grandpa);
  await inPesos(grandpa);
  await grandpa.do((g) => g.stores.device.getState().change({ locale: 'es', bigButtons: true }));
  await openShelves(grandpa);
  await expect(grandpa.page.getByTestId(/^store-who/)).toHaveCount(0);
  // the ear hears what it is, for whom and for how much
  const price = grandpa.page.getByRole('button', { name: /^Traje de abejorro para .+: MX\$59\.00$/ });
  await expect(price).toBeVisible();
  await price.click();
  await expect(grandpa.page.getByTestId('sandbox-payment')).toBeVisible();
  await grandpa.do((g) => g.offline(true));
  await grandpa.page.getByTestId('sandbox-approve').click();
  await isSeen(grandpa, 'Todavía esperamos el recibo. Llega solo.');
  await largeLetters(grandpa);
  await grandpa.picture('grandpa-paid', { languages: ['es'] });
  await touch(grandpa, 'dialog-yes');
  await grandpa.do((g) => g.offline(false));
  await expect
    .poll(async () => (await grandpa.state()).player.wardrobe.owned, { timeout: 30_000 })
    .toContain('outfit-bee');
  await expect(at(grandpa, 'offer-family-outfit-bee')).toContainText('ya lo tiene.');
  await largeLetters(grandpa);
  await show(grandpa, 'grandpa-has', 'offer-family-outfit-bee');
  await expect(at(grandpa, 'store-order')).toContainText('Ya está aquí');
});

test('no screen that everybody can open shows a price in real money', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await openShelves(mum);
  // the texts of this very store, in both languages
  const priceTexts = (game: Game): Promise<string[]> =>
    game.do(async (g) => {
      const ids = g.stores.game.getState().content.offers.map(({ id }) => id);
      return Object.values(await g.stores.payments.prices(ids)).map(({ text }) => text);
    });
  const real = await priceTexts(mum);
  expect(real).toHaveLength(7);
  for (const price of real.filter((one) => one !== real[5])) expect(await readable(mum)).toContain(price);

  for (const phone of [mum, kid]) {
    await phone.do((g) => {
      g.parent(false);
      g.grownUp('no');
    });
    for (const locale of ['en', 'es'] as const) {
      await phone.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
      const texts = await priceTexts(phone);
      const open = await phone.do((g) =>
        (
          [
            'shop',
            'wardrobe',
            'family',
            'globe',
            'garden',
            'album',
            'saga',
            'bag',
            'quests',
            'settings',
            'friends',
            'familyStore',
            'legal',
          ] as const
        ).filter((id) => (g.nav as unknown as { has(name: string): boolean }).has(id)),
      );
      expect(open).toEqual(expect.arrayContaining(['shop', 'wardrobe', 'familyStore']));
      for (const id of open) {
        await phone.do((g, screen) => {
          g.nav.reset('globe');
          if (screen === 'legal') g.nav.push('legal', { text: 'refunds' });
          else if (screen !== 'globe') g.nav.push(screen as 'shop');
        }, id);
        await phone.settled(600);
        const words = await readable(phone);
        for (const price of texts) expect(words, `${id} in ${locale}`).not.toContain(price);
        expect(words, `${id} in ${locale}`).not.toMatch(MONEY);
      }
    }
  }
});

test('large letters on the smallest phone', async ({ game: mum }) => {
  test.setTimeout(120_000);
  await mum.open({ size: 'small' });
  await signUp(mum);
  await addKid(mum, { name: 'Curious Kite', ageBand: 'little' });
  await inPesos(mum);
  for (const locale of ['en', 'es'] as const) {
    await mum.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await openStore(mum);
    await expect(at(mum, 'store-on')).toBeVisible();
    await largeLetters(mum);
    await mum.picture(`large-off-${locale}`, { languages: [locale] });
    await touch(mum, 'store-on');
    await expect(at(mum, 'buy-keeper-pass-30')).toBeVisible();
    await largeLetters(mum);
    await at(mum, 'offer-keeper-pass-30').evaluate((part) => part.scrollIntoView({ block: 'center' }));
    await mum.picture(`large-offer-${locale}`, { languages: [locale] });
    await touch(mum, 'store-switch-off');
    await expect(at(mum, 'store-on')).toBeVisible();
    await mum.do((g) => g.nav.back());
    await expect(mum.page.getByTestId('store-off')).toHaveCount(0);
  }
});
