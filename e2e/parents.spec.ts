/** The room behind the teacup: how is my child, does somebody ask me something, and the door that locks itself. */
import type { ApprovalInfo, FamilyReport, ReportDay } from '@game/core';
import type { Locator } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import { addKid, confirm, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

/** The newest one: below the report the room is still there. */
const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true }).last();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();

async function goIn(game: Game): Promise<void> {
  await game.do((g) => {
    g.grownUp('yes');
    g.nav.push('parents');
  });
  await game.at('parents');
}
async function walk(game: Game, metres: number): Promise<void> {
  await game.do(async (g, way) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(way);
  }, metres);
}

type Some = Partial<Omit<ReportDay, 'dayKey'>>;
/**
 * Weeks that nobody can walk in a test: the answer of the real server, with other numbers on the newest days. `who` stands for the place of a
 * member in the family, and the last entry is today.
 */
async function pretendDays(game: Game, who: Record<number, Some[]>): Promise<void> {
  await game.page.route('**/v1/family/report?*', async (route) => {
    const response = await route.fetch();
    const report = (await response.json()) as FamilyReport;
    for (const [place, some] of Object.entries(who)) {
      const { days } = report.members[Number(place)]!;
      for (const [i, one] of some.entries()) Object.assign(days[days.length - some.length + i]!, one);
    }
    await route.fulfill({ response, json: report });
  });
}
const day = (meters: number, minutes: number, purified = 0, talks = 0): Some => ({ meters, minutes, purified, talks });
const MONTH = [
  ...[day(640, 18, 3, 1), {}, {}, day(1450, 31, 6, 1), day(980, 22, 4), {}, day(2100, 47, 8, 2), {}, {}, {}],
  ...[
    day(760, 19, 4, 1),
    day(1210, 28, 5),
    {},
    day(300, 9, 1),
    {},
    {},
    day(1890, 41, 7, 1),
    {},
    day(890, 21, 3, 1),
    {},
  ],
  ...[
    day(1320, 30, 6, 1),
    {},
    {},
    day(1640, 36, 7, 2),
    {},
    day(420, 14, 2),
    {},
    day(1980, 44, 9, 1),
    {},
    day(1240, 34, 6, 2),
  ],
];

test('a guest finds today, a question for tonight and the ways on', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goIn(game);
  await isSeen(game, 'Not outside today');
  await expect(at(game, 'last-walk')).toBeHidden();
  // nothing happened yet: a cup of tea instead of four zeros
  await at(game, 'door-reportToday').click();
  await game.at('report');
  await isSeen(game, 'A quiet day. Rest counts too.');
  await expect(game.text('walked')).toBeHidden();
  await game.picture('guest-quiet', { languages: ['es'], also: ['small'] });
  await game.do((g) => g.nav.reset('globe'));
  await walk(game, 340);
  // the first star of a new keeper is celebrated on the globe
  await expect(game.text(/First Steps|Keeper level 2/)).toBeVisible();
  await expect(game.text(/First Steps|Keeper level 2/)).toBeHidden({ timeout: 30_000 });
  await goIn(game);
  await isSeen(game, 'A question for tonight');
  await expect(game.control(/Today: 340.m/)).toBeVisible();
  await game.picture('guest', { also: ['small', 'tablet'] });

  await game.control(/Today: 340.m/).click();
  await game.at('report');
  await isSeen(game, 'With a family account the last weeks are kept here.');
  await isSeen(game, 'Nobody knows where.');
  await expect(at(game, 'bars')).toBeHidden();
  const { nickname } = (await game.state()).player.profile;
  await expect(at(game, 'report').getByRole('heading', { name: nickname })).toBeVisible();
  await expect(at(game, 'report').getByRole('img', { name: nickname })).toHaveCount(0);
  await game.picture('guest-report', { also: ['small'] });
  await at(game, 'report-guest').click();
  await game.at('account');
});

test('a family with a new phone finds the way back into its account', async ({ game }) => {
  await game.open();
  await goIn(game);
  // the names of the buttons as docs/store/REVIEW_NOTES.md tells them to the testers of the stores
  await game.tap(/^Sign in/);
  await game.at('account');
  await isSeen(game, 'Good to see you');
  await expect(game.page.getByLabel('Email address').filter({ visible: true })).toBeVisible();
});

test('a grown-up reads here what the child has walked on its own phone', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await signUp(mum);
  const leo = await addKid(mum, { name: 'Brave Lantern' });
  await addKid(mum, { name: 'Sunny Acorn', ageBand: 'little' });
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, leo);
  await walk(kid, 200);
  await kid.do((g) => g.stores.game.getState().syncNow());

  await goIn(mum);
  await isSeen(mum, 'Last walk: today');
  const card = mum.control(/Brave Lantern.*Today: \d+.m, \d.min/);
  await expect(card).toBeVisible();
  const [, metres] = /Today: (\d+).m/.exec((await card.getAttribute('aria-label')) ?? '')!;
  // the last steps may still be on their way
  const walked = (await kid.state()).player.day.meters;
  expect(Math.abs(Number(metres) - walked)).toBeLessThan(30);
  await expect(mum.control(/Sunny Acorn.*Not outside today/)).toBeVisible();

  // the card opens the days of this child, and the faces lead to the others
  await mum.control(/Sunny Acorn/).click();
  await mum.at('report');
  await expect(mum.control('Sunny Acorn')).toHaveAttribute('aria-checked', 'true');
  await isSeen(mum, 'A quiet week. Rest counts too.');
  // no zeros and no empty picture
  await expect(at(mum, 'bars')).toBeHidden();
  await mum.picture('report-quiet');
  await mum.tap('Brave Lantern');
  await expect(at(mum, 'day-line')).toHaveAttribute('aria-label', new RegExp(`^Today: ${metres}.m`));
  await expect(at(mum, 'hint')).toContainText('An idea for next time');

  // the phone of the child has the same room, and only what belongs there
  await goIn(kid);
  await isSeen(kid, 'Everything else is on your own phone.');
  await expect(at(kid, 'door-accountOfChild')).toBeVisible();
  for (const door of ['report', 'questions', 'store', 'phones']) await expect(at(kid, `door-${door}`)).toBeHidden();
  await kid.picture('child-phone', { also: ['small'] });
});

test('weeks of walks are plain numbers, bars and one idea', async ({ game }) => {
  await game.open();
  await signUp(game);
  await addKid(game, { name: 'Brave Lantern' });
  await addKid(game, { name: 'Sunny Acorn', ageBand: 'little' });
  await pretendDays(game, { 1: MONTH, 2: [day(560, 17, 3, 0), {}, {}] });
  await goIn(game);
  await expect(game.control(/Brave Lantern.*Today: 1\.2.km, 34.min.*2 talks together/)).toBeVisible();
  await game.picture('family', { also: ['small', 'tablet'] });

  await game.control(/Brave Lantern/).click();
  await game.at('report');
  await expect(at(game, 'day-line')).toHaveAttribute('aria-label', /^Today: 1\.2.km, 34.min, 2 talks together$/);
  await isSeen(game, 'There were walks and there were talks.');
  await game.picture('report-week', { also: ['small', 'tablet'] });

  // a finger on the bar of the day before yesterday
  const box = (await at(game, 'bars').boundingBox())!;
  await game.page.mouse.click(box.x + (box.width / 7) * 4.5, box.y + 40);
  await expect(at(game, 'day-line')).toHaveAttribute('aria-label', /^\w+, \w+ \d+: 2.km, 44.min, 1 talk together$/);
  await expect(game.page.getByLabel(/^Yesterday: 0.m$/)).toHaveCount(1);
  await game.tap('Talks');
  await expect(game.page.getByLabel('Today: 2 talks together')).toHaveCount(1);
  await game.tap('30 days');
  await game.tap('Minutes');
  // the same day stays chosen
  await expect(at(game, 'day-line')).toHaveAttribute('aria-label', /: 2.km, 44.min/);
  await game.page.mouse.click(box.x + 3, box.y + 40);
  await expect(at(game, 'day-line')).toHaveAttribute('aria-label', /: 640.m, 18.min, 1 talk together$/);
  await game.picture('report-month', { also: ['small'] });
});

test('a closed letter, a question and an account that ends stand on top', async ({ game }) => {
  await game.open();
  const { email, password } = await signUp(game, { confirmed: false });
  await goIn(game);
  await isSeen(game, 'Please open our letter');
  await game.picture('letter', { also: ['small'] });
  await at(game, 'news-letter').click();
  await game.at('account');
  await game.do((g) => g.nav.back());
  await confirm(game, email);
  await expect(at(game, 'news-letter')).toBeHidden();

  const { id } = await addKid(game, { name: 'Sunny Acorn' });
  await game.do(async (g, secret) => {
    await g.services.net.call('DELETE /v1/account', { body: { password: secret } });
    await g.stores.session.getState().refresh();
  }, password);
  await game.do((g, playerId) => {
    const kid = { playerId, nickname: 'Sunny Acorn' };
    const one: ApprovalInfo = { id: 'a1', kind: 'friend', kid, title: '', detail: '', createdAt: 0 };
    g.stores.session.setState({ approvals: [one] });
  }, id);
  await isSeen(game, /This account ends on/);
  await isSeen(game, '1 question for you');
  await isSeen(game, 'From Sunny Acorn');
  await game.picture('ending', { also: ['small', 'tablet'] });
  await at(game, 'news-ending').click();
  await game.at('account');
  await expect(at(game, 'account-ending')).toBeVisible();
});

test('without a connection the faces stay, and the numbers come later', async ({ game }) => {
  await game.open();
  await signUp(game);
  await addKid(game, { name: 'Brave Lantern' });
  await game.do((g) => g.offline(true));
  await goIn(game);
  await isSeen(game, 'The numbers come when there is a connection again.');
  await expect(game.control(/Brave Lantern.*A question for tonight/)).toBeVisible();
  await game.picture('offline', { also: ['small'] });
  await game.control(/Brave Lantern/).click();
  await game.at('report');
  await expect(at(game, 'no-numbers')).toBeVisible();
  await game.picture('offline-report');
  await game.do((g) => g.offline(false));
  await isSeen(game, 'A quiet week. Rest counts too.');
  await expect(at(game, 'no-numbers')).toBeHidden();
});

test('numbers from before are called so, and never "today" on the next day', async ({ game }) => {
  await game.open();
  await signUp(game);
  await addKid(game, { name: 'Brave Lantern' });
  await pretendDays(game, { 1: MONTH });
  await goIn(game);
  await expect(game.control(/Brave Lantern.*Today: 1\.2.km/)).toBeVisible();
  await game.do((g) => g.offline(true));
  const lookAgain = async (): Promise<void> => {
    await game.do((g) => g.nav.reset('globe'));
    await goIn(game);
    await isSeen(game, 'These numbers are from before. New ones come with the connection.');
  };
  await lookAgain();
  await expect(game.control(/Brave Lantern.*Today: 1\.2.km/)).toBeVisible();
  await game.picture('offline-before', { also: ['small'] });

  await game.do((g) => g.passTime(24 * 60 * 60_000));
  await lookAgain();
  await isSeen(game, 'Last walk: yesterday');
  await expect(game.control(/Brave Lantern\. A question for tonight/)).toBeVisible();
  await game.control(/Brave Lantern/).click();
  await game.at('report');
  await expect(at(game, 'day-line')).toHaveAttribute('aria-label', /^Yesterday: 1\.2.km, 34.min/);
});

test('whoever only listens hears every card in one sentence and every day with its number', async ({ game }) => {
  await game.open();
  await signUp(game);
  await addKid(game, { name: 'Brave Lantern' });
  await pretendDays(game, { 1: MONTH });
  await goIn(game);
  await expect(game.control(/Brave Lantern.*Today: 1\.2.km/)).toBeVisible();
  // a card is one stop, and so is every door
  await expect(at(game, 'parents')).toMatchAriaSnapshot(`
    - button "Back"
    - heading "Grown-ups"
    - text: "Last walk: today"
    - button /^Brave Lantern\\. Today. 1\\.2.km, 34.min\\. 2 talks together\\. A question for tonight. .+/
    - button "Report. The last days in a few numbers."
    - button "Rules. Minutes, quiet hours and more."
    - button "Account. Children, phones, signing out."
    - button "Done, give the phone back"
  `);
  // the picture is silent: nobody hears the name twice
  await expect(at(game, 'parents').getByRole('img', { name: 'Brave Lantern' })).toHaveCount(0);
  await game.control(/Brave Lantern/).click();
  await game.at('report');
  await expect(at(game, 'day-line')).toBeVisible();
  await expect(at(game, 'report')).toMatchAriaSnapshot(`
    - button "Back"
    - heading "Report"
    - radiogroup "Whose days?":
      - radio "Brave Lantern" [checked]
    - tablist "How many days?":
      - tab "7 days" [selected]
      - tab "30 days"
    - tablist "What do the bars show?":
      - tab "Metres" [selected]
      - tab "Minutes"
      - tab "Talks"
  `);
  const said = await at(game, 'bars')
    .getByLabel(/./)
    .evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')!.replace(/\u00a0/g, ' ')));
  expect(said).toHaveLength(7);
  expect(said[0]).toMatch(/^\w+day, \w+ \d+: 1\.6 km$/);
  expect(said.slice(-2)).toEqual(['Yesterday: 0 m', 'Today: 1.2 km']);
});

test('large letters, big buttons and calm pictures fit on the smallest phone as well', async ({ game }) => {
  const grandmother = { languages: ['es' as const], also: ['small' as const] };
  const look = async (name: string): Promise<void> => {
    await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
    await largeLetters(game);
    await game.picture(name, grandmother);
  };
  await game.open();
  await signUp(game, { confirmed: false });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true, leftHanded: true }));
  await pretendDays(game, { 0: MONTH });
  await goIn(game);
  await expect(game.control(/Today: 1\.2.km/)).toBeVisible();
  await look('large-room');
  await game.control(/Hoy: 1,2.km/).click();
  await game.at('report');
  await look('large-report');
  await at(game, 'hint').scrollIntoViewIfNeeded();
  await game.picture('large-bars', grandmother);
  // a browser does not tell the size of its letters. A screen as narrow as this is the same for the four numbers: each gets a line of its own
  await game.page.setViewportSize({ width: 240, height: 568 });
  await game.settled();
  const [walked, talked] = [await game.text('a pie').boundingBox(), await game.text('de paseo').boundingBox()];
  expect(talked!.y).toBeGreaterThan(walked!.y + 20);
  await game.page.screenshot({ path: '.shots/parents/large-numbers.es.png' });
});

test('a child that drums on everything ends on the globe, with the door locked', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goIn(game);
  const until = () => game.do((g) => g.stores.device.getState().parentUntil);
  await at(game, 'door-reportToday').dblclick();
  await game.at('report');
  // one page, however often it was touched
  await game.do((g) => g.nav.back());
  await game.at('parents');
  // back, and in the middle of it another door
  await game.page.waitForTimeout(500);
  await Promise.allSettled([
    game.control('Back').click({ force: true, timeout: 2_000 }),
    at(game, 'door-reportToday').click({ force: true, timeout: 2_000 }),
  ]);
  await game.page.waitForTimeout(800);
  const { screen } = await game.state();
  // whichever of the two was first: a page of the grown-ups is only open while their door is
  expect((await until()) > 0).toBe(screen !== 'globe');
  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
  expect(await until()).toBe(0);

  await goIn(game);
  await game.control('Done, give the phone back').dblclick();
  await game.at('globe');
  await game.page.waitForTimeout(800);
  await game.at('globe');
  expect(await until()).toBe(0);
});

test('a paused family and a phone that has to sign in again read why, and nothing else is asked of them', async ({
  game,
}) => {
  await game.open();
  await signUp(game);
  await addKid(game, { name: 'Brave Lantern' });
  // without a connection nobody corrects what is pretended here
  await game.do((g) => g.offline(true));
  await goIn(game);
  await expect(at(game, 'no-numbers')).toBeVisible();
  for (const problem of ['suspended', 'expired'] as const) {
    await game.do((g, one) => g.stores.session.setState({ problem: one }), problem);
    await expect(at(game, `news-${problem}`)).toBeVisible();
    await expect(at(game, 'no-numbers')).toBeHidden();
    await game.picture(problem, { also: ['small'] });
    if (problem !== 'suspended') continue;
    // the address in the sentence is a letter that opens
    await at(game, 'news-suspended').click();
    await expect.poll(() => game.do((g) => g.diary().opened)).toEqual([expect.stringMatching(/^mailto:.+@/)]);
  }
  await isSeen(game, 'Touch here to bring it back.');
  await at(game, 'news-expired').click();
  await game.at('account');
});

test('whoever leaves the last room locks the door', async ({ game }) => {
  await game.open({ age: 'kid' });
  const until = () => game.do((g) => g.stores.device.getState().parentUntil);
  const asked = () => expect.poll(() => game.do((g) => g.question() !== null)).toBe(true);
  const knock = () =>
    game.do((g) => {
      g.grownUp('ask');
      g.nav.push('parents');
    });

  await goIn(game);
  await at(game, 'door-reportToday').click();
  await game.at('report');
  await game.do((g) => g.nav.back());
  await game.at('parents');
  // from one room to the next nobody is asked again
  expect(await until()).toBeGreaterThan(0);

  await game.tap('Back');
  await game.at('globe');
  expect(await until()).toBe(0);
  await knock();
  await asked();
  await game.tap('Cancel');
  await game.at('globe');

  await goIn(game);
  await game.tap('Done, give the phone back');
  await game.at('globe');
  expect(await until()).toBe(0);
  await knock();
  await asked();
  await game.tap('Cancel');

  await goIn(game);
  await game.do((g) => g.nav.reset('album'));
  await game.at('album');
  expect(await until()).toBe(0);
});
