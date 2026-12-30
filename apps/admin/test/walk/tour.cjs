/** Looks at every page of the console once. */

const link = (selector) => async (page) => page.locator(selector).first().click();
const tab = (name) => async (page) => page.getByRole('tab', { name }).click();

/** name of the picture, address, and what to click first to get there. */
const STOPS = [
  { name: 'overview', hash: 'overview', full: true },
  { name: 'players', hash: 'players' },
  { name: 'player', hash: 'players', first: link('tbody .row-link'), full: true },
  { name: 'player-creatures', first: tab('Creatures') },
  { name: 'player-friends', first: tab('Friends') },
  { name: 'player-ledger', first: tab('Ledger') },
  { name: 'player-orders', first: tab('Orders') },
  { name: 'player-devices', first: tab('Devices') },
  { name: 'player-signals', first: tab('Signals') },
  // whoever is paused with the whole family stands last in the table below the queue
  { name: 'player-paused', hash: 'risk', first: async (page) => page.locator('tbody .row-link').last().click() },
  {
    name: 'player-pause',
    hash: 'players',
    first: async (page) => {
      await page.locator('tbody tr').filter({ hasNotText: 'Paused' }).first().locator('.row-link').click();
      await page.getByRole('button', { name: 'Pause this whole family' }).click();
      await page.getByLabel('What do we write to the family?').selectOption('takenOver');
    },
  },
  { name: 'grants', hash: 'grants' },
  { name: 'risk', hash: 'risk', full: true },
  { name: 'orders', hash: 'orders' },
  { name: 'live', hash: 'live', full: true },
  { name: 'live-festival', hash: 'live', first: link('.year-name a'), full: true },
  { name: 'live-messages', hash: 'live/messages' },
  { name: 'live-shop', hash: 'live/shop', full: true },
  { name: 'live-creatures', hash: 'live/creatures' },
  { name: 'live-numbers', hash: 'live/numbers', full: true },
  { name: 'live-versions', hash: 'live/versions' },
  { name: 'content', hash: 'content' },
  { name: 'content-creature', hash: 'content', first: link('.row-link'), full: true },
  { name: 'content-globes', hash: 'content/globes' },
  { name: 'content-globe', hash: 'content/globes', first: link('.globe-card'), full: true },
  { name: 'content-items', hash: 'content/items', full: true },
  { name: 'content-looks', hash: 'content/looks' },
  { name: 'content-offers', hash: 'content/offers', full: true },
  { name: 'content-quests', hash: 'content/quests' },
  { name: 'assets', hash: 'assets' },
  { name: 'assets-pack', hash: 'assets', first: link('tbody .row-link') },
  { name: 'audit', hash: 'audit' },
  { name: 'staff', hash: 'staff' },
  { name: 'account', hash: 'account' },
];

async function tour(visitor, suffix) {
  for (const stop of STOPS) {
    if (stop.hash) await visitor.open(stop.hash);
    if (stop.first) await stop.first(visitor.page);
    await visitor.settle();
    await visitor.inspect();
    await visitor.picture(`${stop.name}-${suffix}`, { full: stop.full });
  }
}

module.exports = { tour };
