/** Changing the running game, and what the owners see of it. */
const assert = require('node:assert/strict');
const { Visitor } = require('./visitor.cjs');

const inDialog = (page) => page.getByRole('dialog');

async function newFestival(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'editor' });
  const { page } = visitor;
  await visitor.open('live');
  await page.getByRole('button', { name: 'New festival' }).click();
  await inDialog(page).getByLabel('Name', { exact: true }).fill('Weeks of the Kites');
  assert.equal(await inDialog(page).getByLabel('Id', { exact: true }).inputValue(), 'weeks-of-the-kites');
  await visitor.picture('festival-new');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Create the draft' }).click();
  await visitor.sees('have to be solved first');
  await visitor.picture('festival-problems', { full: true });
  await visitor.inspect();

  // it cannot be published like this
  await page.getByRole('button', { name: 'Review and publish' }).click();
  assert.equal(
    await inDialog(page)
      .getByRole('button', { name: /^Publish/ })
      .isDisabled(),
    true,
  );
  await page.keyboard.press('Escape');

  await page.getByLabel('Tagline').fill('The wind has time for you.');
  await page
    .getByLabel('Description')
    .fill('Paper, string and a bit of wind. Whoever lets go of a worry can watch it fly.');
  await page.getByLabel('First day: Day').selectOption('01');
  await page.getByLabel('First day: Month').selectOption('10');
  await page.getByLabel('Last day: Day').selectOption('18');
  await page.getByLabel('Last day: Month').selectOption('10');
  await page.getByRole('button', { name: 'Add a quest' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Which Way Does It Blow?');
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Help 3 Brumigos on a windy day.');
  await visitor.picture('festival-quest', { full: true });
  await visitor.inspect();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.locator('.festival-aside .note-bad').waitFor({ state: 'detached' });
  await visitor.picture('festival-ready', { full: true });

  await page.getByRole('link', { name: 'All festivals' }).click();
  await page.getByRole('link', { name: 'Weeks of the Kites' }).waitFor();
  await visitor.picture('live-draft');
  await visitor.inspect();
  await visitor.stop();
}

/** Two editors at the same time: the second one must not overwrite the first one without noticing. */
async function publish(browser, options) {
  const [first, second] = await Promise.all(
    ['editor', 'owner'].map((role) => Visitor.start(browser, { ...options, role })),
  );
  for (const visitor of [first, second]) await visitor.open('live/numbers');
  await first.page.getByLabel('Factor: Light').fill('1.5');
  await second.page.getByLabel('Factor: Experience').fill('3');

  await first.page.getByRole('button', { name: 'Review and publish' }).click();
  await first.picture('live-review');
  await first.inspect();
  const publishButton = (page) => inDialog(page).getByRole('button', { name: /^Publish/ });
  if (await publishButton(first.page).isDisabled()) await first.page.getByLabel(/I have read this/).check();
  await publishButton(first.page).click();
  await first.sees(/^Version \d+ is live\.$/);
  await first.page.locator('.draft-bar').waitFor({ state: 'detached' });

  await second.page.getByRole('button', { name: 'Review and publish' }).click();
  await second.page.getByLabel(/I have read this/).check();
  await second.expecting([409], async () => {
    await publishButton(second.page).click();
    await second.sees('Somebody else has published in the meantime');
  });
  await second.picture('live-conflict');
  await second.inspect();
  await second.page.getByRole('button', { name: 'Load the newest version' }).click();
  await second.page.getByText('Somebody else has published in the meantime').waitFor({ state: 'detached' });
  await second.settle();
  await publishButton(second.page).click();
  await second.sees(/^Version \d+ is live\.$/);
  await second.settle();
  assert.equal(
    await second.page.getByLabel('Factor: Light').inputValue(),
    '1.5',
    'The change of the other editor stays',
  );
  assert.equal(await second.page.getByLabel('Factor: Experience').inputValue(), '3');
  await first.stop();
  await second.stop();
}

async function messagesAndShop(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'editor' });
  const { page } = visitor;
  await visitor.open('live/messages');
  await page.getByRole('button', { name: 'New announcement' }).click();
  await page.getByRole('button', { name: 'Put into the draft' }).click();
  await visitor.sees('Write something here.');
  await inDialog(page).getByLabel('Title').fill('A quiet night');
  await inDialog(page)
    .getByLabel('Text', { exact: true })
    .fill('On Tuesday the globes sleep from 2 to 3 in the morning.');
  await visitor.picture('live-message');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Put into the draft' }).click();
  await visitor.sees('One change is not published yet');

  await visitor.open('live/shop');
  await page.getByRole('switch').first().click();
  await visitor.sees('2 changes are not published yet');
  await visitor.picture('live-shop-changed');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('button', { name: 'Discard them' }).click();
  await page.locator('.draft-bar').waitFor({ state: 'detached' });
  await visitor.stop();
}

/** One number can make thousands of phones stop saving. So the page says what it means, and nobody publishes it without a question. */
async function appVersions(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'editor' });
  const { page } = visitor;
  await visitor.open('live/versions');
  await visitor.sees('No numbers yet: nobody hears about a newer app.');
  const [newest, oldest] = ['Newest in the store', 'Oldest that still saves'].map((name) =>
    page.getByLabel(`${name}: iPhone and iPad`),
  );
  await oldest.fill('1.3');
  await visitor.sees('Three numbers, such as 1.2.0');
  await oldest.fill('1.3.0');
  await visitor.sees('Above the newest one');
  await visitor.picture('live-versions-wrong');
  await visitor.inspect();
  await newest.fill('1.3.0');
  await visitor.sees('Every app before 1.3.0 plays on without our server, and says so.');

  await page.getByRole('button', { name: 'Review and publish' }).click();
  await visitor.sees(/Is the new one in both stores for two weeks\?/);
  await visitor.picture('live-versions-review');
  await visitor.inspect();
  const publishButton = inDialog(page).getByRole('button', { name: /^Publish/ });
  assert.equal(await publishButton.isDisabled(), true);
  await page.getByLabel(/I have read this/).check();
  await publishButton.click();
  await visitor.sees(/^Version \d+ is live\.$/);
  await visitor.stop();
}

async function team(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'owner' });
  const { page } = visitor;
  await visitor.open('staff');
  await page.getByRole('button', { name: 'Add somebody' }).click();
  await visitor.picture('staff-add');
  await visitor.inspect();
  await inDialog(page).getByLabel('Email').fill('edda@example.com');
  await visitor.expecting([409], async () => {
    await page.getByRole('button', { name: 'Create the account' }).click();
    await visitor.sees('This address already has an account.');
  });
  await inDialog(page).getByLabel('Email').fill('frida@example.com');
  await page.getByRole('radio', { name: /^Support/ }).check();
  await page.getByRole('button', { name: 'Create the account' }).click();
  await visitor.sees('One-time password');
  await visitor.picture('staff-added');
  await visitor.inspect();
  const lost = await page.locator('.one-time code').innerText();
  await page.getByRole('button', { name: 'I have passed it on' }).click();
  await page.getByRole('button', { name: 'Edit frida@example.com' }).click();
  await visitor.picture('staff-edit');
  await visitor.inspect();
  await page.getByRole('radio', { name: /^Editor/ }).check();
  await page.getByRole('button', { name: 'Save the role' }).click();
  await visitor.sees('frida@example.com now has the role Editor.');

  // The first password got lost on the way.
  await page.getByRole('button', { name: 'Edit frida@example.com' }).click();
  await page.getByRole('button', { name: 'New password' }).click();
  await visitor.sees('Make a new password for frida@example.com?');
  await visitor.picture('staff-password-ask');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'New password' }).click();
  await page.getByRole('button', { name: 'New password' }).click();
  await visitor.sees('It is shown only now');
  await visitor.picture('staff-password');
  await visitor.inspect();
  const password = await page.locator('.one-time code').innerText();
  assert.notEqual(password, lost);
  await page.getByRole('button', { name: 'I have passed it on' }).click();

  await visitor.open('audit');
  await page.locator('tbody tr').filter({ hasText: 'New one-time password' }).first().waitFor();
  await visitor.picture('staff-audit');
  await page.locator('tbody tr').filter({ hasText: 'Changed an account of the team' }).first().waitFor();
  await page.locator('tbody tr').filter({ hasText: 'Added somebody to the team' }).first().waitFor();
  await visitor.stop();

  const newcomer = await Visitor.start(browser, options);
  await newcomer.page.getByLabel('Email').fill('frida@example.com');
  await newcomer.page.getByLabel('Password', { exact: true }).fill(lost);
  await newcomer.expecting([401], async () => {
    await newcomer.page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await newcomer.sees('Email, password or code is not right.');
  });
  await newcomer.page.getByLabel('Password', { exact: true }).fill(password);
  await newcomer.page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await newcomer.sees('Choose your own password');
  await newcomer.stop();
}

/** The content is in the console itself: search, filters in the address, another language. */
async function contentBrowser(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'viewer' });
  const { page } = visitor;
  await visitor.open('content');
  const name = await page.locator('tbody .row-link').nth(3).innerText();
  await page.getByLabel('Search').fill(name);
  await page.waitForFunction((n) => document.querySelector('tbody .row-link')?.textContent === n, name);
  await page.locator('tbody .row-link').first().click();
  await page.getByRole('heading', { level: 1, name }).waitFor();
  await page.goBack();
  await page.waitForFunction((n) => document.querySelector('tbody .row-link')?.textContent === n, name);
  assert.equal(await page.getByLabel('Search').inputValue(), name, 'The search comes back with the list');
  await visitor.open('content?lang=es');
  assert.equal(await page.getByLabel('Search').inputValue(), '', 'The field follows the address');
  await visitor.picture('content-spanish');
  await visitor.inspect();
  await visitor.stop();
}

module.exports = { flows: { newFestival, publish, messagesAndShop, appVersions, team, contentBrowser } };
