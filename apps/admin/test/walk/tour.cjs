/** Looks at every page of the console once. */

const link = (selector) => async (page) => page.locator(selector).first().click();
const tab = (name) => async (page) => page.getByRole('tab', { name }).click();

/** name of the picture, address, and what to click first to get there. */
const STOPS = [
  { name: 'overview', hash: 'overview', full: true },
  { name: 'players', hash: 'players' },
  { name: 'player', hash: 'players', then: link('tbody .row-link'), full: true },
  { name: 'player-creatures', then: tab('Creatures') },
  { name: 'player-ledger', then: tab('Ledger') },
  { name: 'player-orders', then: tab('Orders') },
  { name: 'player-devices', then: tab('Devices') },
  { name: 'player-signals', then: tab('Signals') },
  { name: 'grants', hash: 'grants' },
  { name: 'risk', hash: 'risk', full: true },
  { name: 'orders', hash: 'orders' },
  { name: 'live', hash: 'live' },
  { name: 'live-festival', hash: 'live', then: link('.year-name a'), full: true },
  { name: 'live-messages', hash: 'live/messages' },
  { name: 'live-shop', hash: 'live/shop', full: true },
  { name: 'live-creatures', hash: 'live/creatures' },
  { name: 'live-numbers', hash: 'live/numbers', full: true },
  { name: 'content', hash: 'content' },
  { name: 'content-creature', hash: 'content', then: link('.row-link'), full: true },
  { name: 'content-globes', hash: 'content/globes' },
  { name: 'content-globe', hash: 'content/globes', then: link('.globe-card'), full: true },
  { name: 'content-items', hash: 'content/items', full: true },
  { name: 'content-looks', hash: 'content/looks' },
  { name: 'content-offers', hash: 'content/offers', full: true },
  { name: 'content-quests', hash: 'content/quests' },
  { name: 'assets', hash: 'assets' },
  { name: 'assets-pack', hash: 'assets', then: link('tbody .row-link') },
  { name: 'audit', hash: 'audit' },
  { name: 'staff', hash: 'staff' },
  { name: 'account', hash: 'account' },
];

async function tour(visitor, suffix) {
  for (const stop of STOPS) {
    if (stop.hash) await visitor.open(stop.hash);
    if (stop.then) await stop.then(visitor.page);
    await visitor.settle();
    await visitor.inspect();
    await visitor.picture(`${stop.name}-${suffix}`, { full: stop.full });
  }
}

module.exports = { tour };
