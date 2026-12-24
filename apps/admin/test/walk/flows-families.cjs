/** Helping families: gifts, the rule of two people, the risk queue and refunds. */
const assert = require('node:assert/strict');
const { Visitor } = require('./visitor.cjs');

const inDialog = (page) => page.getByRole('dialog');

/** Opens the first player who has no signals, through the search. */
async function openPlayer(visitor) {
  const { page } = visitor;
  await visitor.open('players');
  const calm = page.locator('tbody tr').filter({ hasNotText: 'Paused' }).filter({ hasText: 'Grown-up' }).first();
  const name = await calm.locator('.row-link').innerText();
  await page.getByLabel('Search').fill(name.toUpperCase());
  await page.waitForURL(/q=/);
  await visitor.settle();
  assert.ok((await page.locator('tbody tr').count()) >= 1);
  await page.getByRole('link', { name, exact: true }).first().click();
  await page.getByRole('heading', { level: 1, name }).waitFor();
  await visitor.settle();
  return name;
}

async function search(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'support' });
  const { page } = visitor;
  await visitor.open('players');
  const first = await page.locator('tbody .row-link').first().innerText();
  await page.getByRole('button', { name: 'Next' }).click();
  await visitor.settle();
  await page.getByText('Page 2').waitFor();
  assert.notEqual(await page.locator('tbody .row-link').first().innerText(), first);
  await page.getByRole('button', { name: 'Previous' }).click();
  await visitor.settle();
  assert.equal(await page.locator('tbody .row-link').first().innerText(), first);

  await page.getByLabel('Search').fill('nobody has this name');
  await visitor.sees('Nobody found');
  await visitor.picture('players-nobody');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.locator('tbody tr').first().waitFor();
  await visitor.settle();

  // The navigation leads back to the whole list, and the field shows that nothing is searched any more.
  await page.getByLabel('Search').fill(first);
  await page.waitForFunction(() => window.location.hash.includes('q='));
  await visitor.settle();
  assert.equal(await page.locator('tbody .row-link').first().innerText(), first);
  await page.getByRole('link', { name: 'Players' }).click();
  await page.getByRole('button', { name: 'Next' }).waitFor();
  assert.equal(await page.getByLabel('Search').inputValue(), '');
  await visitor.stop();
}

async function gifts(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'support' });
  const { page } = visitor;
  const name = await openPlayer(visitor);

  // a small gift arrives at once
  await page.getByRole('button', { name: 'Give something' }).click();
  await inDialog(page).getByRole('button', { name: 'Give', exact: true }).click();
  await visitor.sees('Please write a few words, at least 5 characters.');
  await visitor.picture('player-give-incomplete');
  await visitor.inspect();
  await inDialog(page).getByLabel('What').selectOption('buttons');
  await inDialog(page).getByLabel('How many').fill('150');
  await inDialog(page).getByLabel('Why do they get it?').fill('Lost a quest reward');
  await visitor.picture('player-give');
  await inDialog(page).getByRole('button', { name: 'Give', exact: true }).click();
  await visitor.sees(`${name} has got 150 buttons.`);
  await page.getByRole('tab', { name: 'Ledger' }).click();
  await page.locator('tbody tr').first().getByText('+150').waitFor();

  // a large one waits for somebody else
  await page.getByRole('button', { name: 'Give something' }).click();
  await inDialog(page).getByRole('combobox', { name: 'Item' }).click();
  await page.keyboard.type('a');
  await visitor.picture('player-give-search');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await inDialog(page).getByLabel('How many').fill('40');
  await inDialog(page).getByLabel('Why do they get it?').fill('Bag was empty after the update');
  await inDialog(page).getByRole('button', { name: 'Give', exact: true }).click();
  await visitor.sees('This is a large gift. A second person has to agree now.');
  await page.getByRole('link', { name: 'Show waiting grants' }).click();
  await visitor.settle();
  const own = page.locator('article').filter({ hasText: 'Bag was empty after the update' });
  await own.getByRole('button', { name: 'Take back' }).waitFor();
  assert.equal(await own.getByRole('button', { name: 'Agree' }).count(), 0, 'Nobody agrees to an own request');
  await visitor.stop();

  const second = await Visitor.start(browser, { ...options, role: 'editor' });
  await second.open('grants');
  const waiting = second.page.locator('article').filter({ hasText: 'Bag was empty after the update' });
  await waiting.getByRole('button', { name: 'Agree' }).click();
  await second.picture('grants-agree');
  await second.inspect();
  await inDialog(second.page).getByRole('button', { name: 'Agree' }).click();
  await second.sees('The player has got it.');
  await waiting.waitFor({ state: 'detached' });
  await second.stop();
}

async function pauses(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'support' });
  const { page } = visitor;
  const name = await openPlayer(visitor);
  await page.getByRole('button', { name: 'Pause the account' }).click();
  await inDialog(page).getByLabel('Why is the account paused?').fill('Plays around the clock');
  await visitor.picture('player-pause');
  await visitor.inspect();
  await inDialog(page).getByRole('button', { name: 'Pause the account' }).click();
  await visitor.sees('This account is paused');
  await visitor.settle();
  await visitor.picture('player-paused');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Take the pause back' }).click();
  await inDialog(page).getByLabel('Why is the pause taken back?').fill('It was a shared phone');
  await inDialog(page).getByRole('button', { name: 'Let them play again' }).click();
  await visitor.sees(`${name} can play again.`);
  await page.getByText('This account is paused').waitFor({ state: 'detached' });
  await visitor.stop();
}

async function riskQueue(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'support' });
  const { page } = visitor;
  await visitor.open('risk');
  const cards = page.locator('.risk-card');
  const before = await cards.count();
  await cards.first().getByRole('button', { name: 'Harmless' }).click();
  await inDialog(page).getByRole('button', { name: 'Mark as harmless' }).click();
  await visitor.sees('Please write a few words, at least 5 characters.');
  await inDialog(page).getByLabel('What explains the signals?').fill('Shared phone of a youth centre');
  await visitor.picture('risk-harmless');
  await visitor.inspect();
  await inDialog(page).getByRole('button', { name: 'Mark as harmless' }).click();
  await visitor.sees('is marked as harmless.');
  await visitor.settle();
  assert.equal(await cards.count(), before - 1);
  await cards.first().getByRole('button', { name: 'Pause the account' }).click();
  await inDialog(page).getByLabel('Why is the account paused?').fill('Never makes a mistake, day and night');
  await inDialog(page).getByRole('button', { name: 'Pause the account' }).click();
  await visitor.sees('is paused.');
  await visitor.settle();
  assert.equal(await cards.count(), before - 2);
  await visitor.stop();
}

async function refunds(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'support' });
  const { page } = visitor;
  await visitor.open('orders');
  await page.getByRole('button', { name: 'Refund' }).first().click();
  await inDialog(page).getByLabel('Why is it refunded?').fill('Bought twice by accident');
  await visitor.picture('orders-refund');
  await visitor.inspect();
  await inDialog(page)
    .getByRole('button', { name: /^Refund \$/ })
    .click();
  await visitor.sees('is refunded.');
  await page.getByRole('radio', { name: 'Refunded' }).check({ force: true });
  await visitor.settle();
  assert.equal(await page.getByRole('button', { name: 'Refund', exact: true }).count(), 0);
  assert.ok((await page.locator('tbody tr').count()) > 0);
  await visitor.picture('orders-refunded');
  await visitor.stop();
}

module.exports = { flows: { search, gifts, pauses, riskQueue, refunds } };
