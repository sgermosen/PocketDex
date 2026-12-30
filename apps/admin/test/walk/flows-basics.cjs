/** Getting in, staying in, being thrown out, and working without a mouse. */
const assert = require('node:assert/strict');
const { Visitor, PASSWORD } = require('./visitor.cjs');

const NAVIGATION = {
  viewer: ['Overview', 'Live', 'Content', 'Assets'],
  support: ['Overview', 'Players', 'Grants', 'Risk queue', 'Orders', 'Live', 'Content', 'Assets'],
  editor: ['Overview', 'Players', 'Grants', 'Risk queue', 'Orders', 'Live', 'Content', 'Assets'],
};
NAVIGATION.owner = [...NAVIGATION.editor, 'Audit log', 'Staff'];

async function roles(browser, options) {
  for (const [role, expected] of Object.entries(NAVIGATION)) {
    const visitor = await Visitor.start(browser, { ...options, role });
    const { page } = visitor;
    assert.deepEqual(await page.locator('nav .nav-label').allInnerTexts(), expected, role);
    if (role !== 'owner') {
      await visitor.open('staff');
      await visitor.sees('This page is not for your role');
    }
    await visitor.open('live');
    const mayEdit = role === 'editor' || role === 'owner';
    assert.equal(await page.getByRole('button', { name: 'New festival' }).count(), mayEdit ? 1 : 0, role);
    assert.equal(await page.getByRole('switch').first().isDisabled(), !mayEdit, role);
    await visitor.stop();
  }
}

async function firstVisit(browser, options) {
  const visitor = await Visitor.start(browser, options);
  const { page } = visitor;
  await visitor.picture('sign-in');
  await visitor.inspect();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await visitor.sees('Please fill this in.');

  await page.getByLabel('Email').fill('nils@example.com');
  await page.getByLabel('Password', { exact: true }).fill('not the password');
  await visitor.expecting([401], async () => {
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await visitor.sees('Email, password or code is not right.');
  });

  await visitor.signIn('newcomer', { code: '' });
  await visitor.sees('Choose your own password');
  await visitor.picture('first-visit-password');
  await visitor.inspect();
  const password = 'a small boat on the sea';
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('New password again').fill('something else');
  await page.getByRole('button', { name: 'Save password' }).click();
  await visitor.sees('The two passwords are not the same.');
  await page.getByLabel('New password again').fill(password);
  await page.getByRole('button', { name: 'Save password' }).click();

  await visitor.sees('Link an authenticator app');
  await page.getByRole('img', { name: 'QR code for your authenticator app' }).waitFor();
  await visitor.picture('first-visit-app');
  await visitor.inspect();
  const field = page.getByLabel('Code that the app shows now');
  await field.fill('000000');
  await visitor.expecting([403], async () => {
    await page.getByRole('button', { name: 'Link the app' }).click();
    await visitor.sees('This code does not fit.');
  });
  await field.fill('123456');
  await page.getByRole('button', { name: 'Link the app' }).click();

  await visitor.sees('Keep your recovery codes');
  await visitor.picture('first-visit-codes');
  await visitor.inspect();
  const [code] = await page.locator('.recovery-codes code').allInnerTexts();
  assert.equal(await page.getByRole('button', { name: 'Open the console' }).isDisabled(), true);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Open the console' }).click();
  await page.locator('#main').waitFor();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await visitor.sees('You are signed out.');
  await page.getByRole('button', { name: 'I do not have my phone' }).click();
  await page.getByLabel('Email').fill('nils@example.com');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Recovery code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('#main').waitFor();
  await visitor.settle();
  await visitor.stop();
}

/** The app moves to another phone, but only for somebody who knows the password. */
async function anotherPhone(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'support' });
  const { page } = visitor;
  await visitor.open('account');
  await page.getByRole('button', { name: 'Link another phone' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('img', { name: 'QR code for your authenticator app' }).waitFor();
  const password = dialog.getByLabel('Current password', { exact: true });
  const button = dialog.getByRole('button', { name: 'Link the app' });
  await dialog.getByLabel('Code that the app shows now').fill('123456');
  assert.equal(await button.isDisabled(), true, 'The password is missing');
  await visitor.picture('account-another-phone');
  await visitor.inspect();
  await password.fill('not my password');
  await visitor.expecting([401], async () => {
    await button.click();
    await visitor.sees('This is not your current password.');
  });
  await visitor.picture('account-another-phone-wrong');
  await visitor.inspect();
  await password.fill(PASSWORD);
  await button.click();
  await visitor.sees('New recovery codes');
  await visitor.picture('account-another-phone-codes');
  await visitor.inspect();
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await dialog.waitFor({ state: 'detached' });
  await visitor.stop();
}

/** A session belongs to one tab, survives a reload and ends when the server says so. */
async function sessions(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'viewer' });
  const { page } = visitor;
  await page.reload();
  await page.locator('#main').waitFor();
  await visitor.settle();
  const kept = await page.evaluate(() => ({ local: JSON.stringify(localStorage), cookies: document.cookie }));
  assert.deepEqual(kept, { local: '{}', cookies: '' }, 'The session is only in the storage of this tab');

  const second = await page.context().newPage();
  await second.goto(options.url);
  await second.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
  await second.close();

  const owner = await Visitor.start(browser, { ...options, role: 'owner' });
  await owner.open('staff');
  await owner.page.getByRole('button', { name: 'Edit vera@example.com' }).click();
  await owner.page.getByRole('button', { name: 'Switch off' }).click();
  await owner.picture('staff-switch-off');
  await owner.inspect();
  await owner.page.getByRole('button', { name: 'Switch off' }).click();
  await owner.sees('vera@example.com is switched off.');

  await visitor.expecting([401], async () => {
    await page.getByRole('link', { name: 'Assets' }).click();
    await visitor.sees('Your session has ended.');
  });
  await visitor.stop();

  await owner.page.getByRole('button', { name: 'Edit vera@example.com' }).click();
  await owner.page.getByRole('button', { name: 'Switch on' }).click();
  await owner.sees('vera@example.com can sign in again.');
  await owner.stop();
}

async function withoutConnection(browser, options) {
  const visitor = await Visitor.start(browser, options);
  const { page } = visitor;
  await page.route('**/admin/api/login', (route) =>
    route.fulfill({ status: 404, json: { error: 'notFound', message: 'Not found' } }),
  );
  await visitor.expecting([404], async () => {
    await page.getByLabel('Email').fill('sami@example.com');
    await page.getByLabel('Password', { exact: true }).fill('whatever it is');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await visitor.sees('This server has no console');
  });
  await visitor.inspect();
  await page.unroute('**/admin/api/login');
  await visitor.signIn('support');

  await page.route('**/admin/api/orders**', (route) => route.fulfill({ status: 502, body: '<h1>Bad gateway</h1>' }));
  await visitor.expecting([502], async () => {
    await page.getByRole('link', { name: 'Orders' }).click();
    await visitor.sees('The server had a problem');
  });
  await visitor.picture('error-with-retry');
  await visitor.inspect();
  await page.unroute('**/admin/api/orders**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.locator('tbody tr').first().waitFor();
  await visitor.settle();
  await visitor.stop();
}

async function keyboardOnly(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'owner' });
  const { page } = visitor;
  const focus = () => page.evaluate(() => document.activeElement?.textContent);
  await page.reload();
  await page.locator('#main').waitFor();
  await page.keyboard.press('Tab');
  assert.equal(await focus(), 'Skip to the content');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main');

  await visitor.open('live');
  await page.getByRole('tab', { name: 'Festivals' }).focus();
  await page.keyboard.press('ArrowRight');
  await visitor.settle();
  assert.equal(visitor.place(), '#/live/messages');
  assert.equal(await focus(), 'Announcements');

  await visitor.open('staff');
  const add = page.getByRole('button', { name: 'Add somebody' });
  await add.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('type')), 'email');
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const outside = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest('dialog'),
    );
    assert.equal(outside, false, 'The focus stays inside the dialog');
  }
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal(await focus(), 'Add somebody');
  await visitor.stop();
}

/** A tablet held upright: the navigation hides behind a button. The appearance is remembered. */
async function smallScreen(browser, options) {
  const visitor = await Visitor.start(browser, { ...options, role: 'owner', size: [768, 1024] });
  const { page } = visitor;
  await visitor.picture('tablet-overview', { full: true });
  await visitor.inspect();

  const menu = page.getByRole('button', { name: 'Open the menu' });
  const focusIn = (selector) => page.evaluate((s) => Boolean(document.activeElement?.closest(s)), selector);
  await menu.click();
  await visitor.picture('tablet-menu');
  await visitor.inspect();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Overview');
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab');
    assert.equal(await focusIn('#main, .topbar'), false, 'The keyboard does not reach the page behind the menu');
  }
  await page.keyboard.press('Escape');
  assert.equal(await focusIn('.topbar button'), true, 'The keyboard is back at the button');

  await menu.click();
  await page.getByRole('link', { name: 'Players' }).click();
  await visitor.settle();
  assert.equal(await focusIn('#main'), true, 'The keyboard goes on in the page that was chosen');
  await visitor.picture('tablet-players');
  await visitor.inspect();
  assert.equal(await page.getByRole('link', { name: 'Grants' }).isVisible(), false);

  // The page that is already open closes the menu, too, and so does a tablet that is turned.
  await menu.click();
  await page.getByRole('link', { name: 'Players' }).click();
  await page.getByRole('link', { name: 'Grants' }).waitFor({ state: 'hidden' });
  await menu.click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.locator('#main:not([inert])').waitFor();
  await page.setViewportSize({ width: 768, height: 1024 });

  await visitor.open('account');
  await page.getByRole('radio', { name: 'Dark' }).check({ force: true });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.locator('#main').waitFor();
  await visitor.picture('tablet-account');
  await visitor.inspect();
  await visitor.stop();
}

module.exports = {
  flows: { roles, firstVisit, anotherPhone, sessions, withoutConnection, keyboardOnly, smallScreen },
  PASSWORD,
};
