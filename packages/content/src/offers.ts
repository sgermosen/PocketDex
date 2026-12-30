/**
 * The shelves. "supplies", "seeds" and "wardrobe" cost buttons, which are only ever earned.
 * "family" is the grown-ups' store: real prices, nothing random, nothing that is stronger.
 */
import type { CosmeticDef, OfferDef } from '@game/core';
import { cosmetics } from './cosmetics.ts';

/** Clothes and effects on Nana's fourth shelf: price in buttons. */
const WARDROBE_PRICES: Record<string, number> = {
  'hat-sun': 220, 'hat-rain': 260, 'hat-party': 180, 'hat-flower': 200, 'hat-frog': 380,
  'outfit-raincoat': 480, 'outfit-dungarees': 420, 'outfit-star-pyjamas': 520, 'outfit-apron': 440, 'outfit-sailor': 460,
  'pack-leaf': 280, 'pack-teddy': 420, 'pack-jamjar': 360,
  'lantern-jar': 400, 'lantern-seashell': 440,
  'ribbon-mint': 160, 'ribbon-coral': 160, 'ribbon-notes': 300,
  'trail-leaves': 220, 'trail-bubbles': 260, 'trail-notes': 320,
  'globe-berry': 240, 'globe-autumn': 280, 'globe-frosted': 280,
};
/** The few looks that grown-ups can buy with real money (cents). They pay for the servers. */
const FAMILY_LOOKS: Record<string, number> = { 'outfit-dragon': 299, 'outfit-bee': 299, 'lantern-toast': 199, 'pack-cloud': 199 };

const cosmetic = (id: string): CosmeticDef => {
  const found = cosmetics.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown cosmetic ${id}`);
  return found;
};
const look = (id: string, section: 'wardrobe' | 'family', price: OfferDef['price']): OfferDef => {
  const c = cosmetic(id);
  return { id: `${section}-${id}`, section, name: c.name, description: c.description, icon: c.slot, price, grants: [{ type: 'cosmetic', id }], lifetimeCap: 1 };
};

export const offers: OfferDef[] = [
  ...Object.entries(WARDROBE_PRICES).map(([id, amount]) => look(id, 'wardrobe', { currency: 'buttons', amount })),
  { id: 'treat-basket', section: 'supplies', name: 'Treat Basket', description: 'One of each: marshmallow, blueberry, popcorn, warm milk, apple.', icon: 'treat-basket', price: { currency: 'buttons', amount: 60 }, grants: ['marshmallow', 'blueberry', 'popcorn', 'warm-milk', 'apple-slice'].map((id) => ({ type: 'item', id, qty: 1 })) },
  { id: 'bakery-basket', section: 'supplies', name: 'Bakery Basket', description: 'Honey toast, cinnamon star, jam sandwich, corn cake, cocoa drop.', icon: 'bakery-basket', price: { currency: 'buttons', amount: 60 }, grants: ['honey-toast', 'cinnamon-star', 'jam-sandwich', 'corn-cake', 'cocoa-drop'].map((id) => ({ type: 'item', id, qty: 1 })) },
  { id: 'market-basket', section: 'supplies', name: 'Market Basket', description: 'Lemon drop, mint leaf, rice ball, mango cube, strawberry, cheese moon.', icon: 'market-basket', price: { currency: 'buttons', amount: 70 }, grants: ['lemon-drop', 'mint-leaf', 'rice-ball', 'mango-cube', 'strawberry', 'cheese-moon'].map((id) => ({ type: 'item', id, qty: 1 })) },
  { id: 'firefly-jar', section: 'supplies', name: 'Firefly Jar', description: '+5 Light.', icon: 'firefly-jar', price: { currency: 'buttons', amount: 80 }, grants: [{ type: 'item', id: 'firefly-jar', qty: 1 }], dailyCap: 2 },
  { id: 'wind-chime', section: 'supplies', name: 'Wind Chime', description: 'Calls Brumigos while you walk.', icon: 'wind-chime', price: { currency: 'buttons', amount: 120 }, grants: [{ type: 'item', id: 'wind-chime', qty: 1 }], dailyCap: 2 },
  { id: 'looking-glass', section: 'supplies', name: 'Looking Glass', description: 'See farther for 15 minutes.', icon: 'looking-glass', price: { currency: 'buttons', amount: 90 }, grants: [{ type: 'item', id: 'looking-glass', qty: 1 }], dailyCap: 2 },
  { id: 'picnic-blanket', section: 'supplies', name: 'Picnic Blanket', description: 'Friendship x2 for 30 minutes.', icon: 'picnic-blanket', price: { currency: 'buttons', amount: 110 }, grants: [{ type: 'item', id: 'picnic-blanket', qty: 1 }], dailyCap: 1 },
  { id: 'silver-thimble', section: 'supplies', name: 'Silver Thimble', description: 'Thread x2 for 30 minutes.', icon: 'silver-thimble', price: { currency: 'buttons', amount: 110 }, grants: [{ type: 'item', id: 'silver-thimble', qty: 1 }], dailyCap: 1 },
  { id: 'second-pot', section: 'supplies', name: 'Second Dream Pot', description: 'Grow two dreams at once.', icon: 'pot', price: { currency: 'buttons', amount: 600 }, grants: [{ type: 'pot' }], lifetimeCap: 1, minLevel: 4 },
  { id: 'third-pot', section: 'supplies', name: 'Third Dream Pot', description: 'And a third.', icon: 'pot', price: { currency: 'buttons', amount: 1500 }, grants: [{ type: 'pot' }], lifetimeCap: 1, minLevel: 10 },

  // --- family store (real money)
  ...Object.entries(FAMILY_LOOKS).map(([id, cents]) => look(id, 'family', { currency: 'real', cents })),
  { id: 'keeper-pass-30', section: 'family', name: 'Keeper Pass, 30 days', description: 'For 30 days with a walk, the lantern has room for 10 more Light and the album has golden pages. A day at home is not counted. Never renews.', icon: 'keeper-pass', price: { currency: 'real', cents: 499 }, grants: [{ type: 'pass', days: 30 }, { type: 'cosmetic', id: 'lantern-golden' }] },
  // no Lantern Key in here: it opens a gate on a dry day as well, and money must never replace effort (docs/ENGAGEMENT.md, E2)
  { id: 'cloud-rides-5', section: 'family', name: 'Rainy-Day Pack', description: 'Five Cloud Rides for days when you cannot go out. At most two rides a day.', icon: 'cloud-ride', price: { currency: 'real', cents: 199 }, grants: [{ type: 'item', id: 'cloud-ride', qty: 5 }], dailyCap: 1, shortcut: true },
  { id: 'supporter-pack', section: 'family', name: 'Friend of the Project', description: 'Thank you for keeping Mirabrilla open source. A knitted hat, a rainbow ribbon and starry glass for your globe.', icon: 'supporter', price: { currency: 'real', cents: 999 }, grants: [{ type: 'cosmetic', id: 'hat-supporter' }, { type: 'cosmetic', id: 'ribbon-rainbow' }, { type: 'cosmetic', id: 'globe-starry' }], lifetimeCap: 1 },
];
