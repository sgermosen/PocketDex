/** Turns ids into the names that people know. Unknown ids stay visible as they are. */

import { content, rawContent } from '@game/content';
import type { AdminRole, AgeBand, ItemDef, OrderInfo, Rarity, Species } from '@game/core';
import { RARITIES } from '@game/core';
import type { Choice } from '../ui/combo.tsx';

/** 'cozy' -> 'Cozy' */
export const title = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export const speciesName = (id: string): string => content.speciesById.get(id)?.name ?? id;
export const itemName = (id: string, qty = 1): string => {
  const item = content.itemById.get(id);
  return item ? (qty === 1 ? item.name : item.plural) : id;
};
export const cosmeticName = (id: string): string => content.cosmeticById.get(id)?.name ?? id;
export const offerName = (id: string): string => rawContent.offers.find((o) => o.id === id)?.name ?? id;
export const festivalName = (id: string): string => rawContent.events.find((e) => e.id === id)?.name ?? id;
export const globeName = (id: string): string => content.realmById.get(id)?.name ?? title(id);

/** Where a creature lives: its globe or its festival. */
export const homeOf = (s: Species): string => (s.eventId ? festivalName(s.eventId) : globeName(s.realm));

export const RARITY_COLORS: Record<Rarity, string> = Object.fromEntries(
  RARITIES.map((r, i) => [r, `var(--rank-${i + 1})`]),
) as Record<Rarity, string>;

export const ITEM_KINDS: Record<ItemDef['kind'], string> = {
  treat: 'Treat',
  light: 'Light',
  chime: 'Chime',
  seed: 'Seed',
  boost: 'Boost',
  glowup: 'Keepsake',
  finder: 'Finder',
  ride: 'Ride',
  gate: 'Key',
  memory: 'Memory',
};

export const AGE_NAMES: Record<AgeBand, string> = {
  little: 'Little, 4 to 6',
  kid: 'Kid, 7 to 9',
  tween: 'Tween, 10 to 17',
  adult: 'Grown-up, 18 or older',
};

export const ROLE_NAMES: Record<AdminRole, string> = {
  viewer: 'Viewer',
  support: 'Support',
  editor: 'Editor',
  owner: 'Owner',
};

/** What a role may do, in one line. The rules themselves are ADMIN_ACCESS in packages/core/src/routes.ts. */
export const ROLE_TEXTS: Record<AdminRole, string> = {
  viewer: 'Sees the numbers, the live settings and the content, but no families.',
  support: 'Also helps families: looks up players, gives lost things back, refunds orders and works on the risk queue.',
  editor: 'Also changes the running game: festivals, announcements, the shop and the numbers.',
  owner: 'Also looks after the team and reads the audit log.',
};

export const ORDER_NAMES: Record<OrderInfo['status'], string> = {
  created: 'Started',
  paid: 'Paid',
  granted: 'Delivered',
  refunded: 'Refunded',
  failed: 'Failed',
  expired: 'Expired',
};

export const STORE_NAMES: Record<OrderInfo['provider'], string> = {
  apple: 'App Store',
  google: 'Google Play',
  sandbox: 'Sandbox',
};

// ---------------------------------------------------------------- choices for search fields

export const speciesChoices = (filter: (s: Species) => boolean = () => true): Choice[] =>
  rawContent.species.filter(filter).map((s) => ({ id: s.id, label: s.name, note: `${s.no} · ${homeOf(s)}` }));

export const itemChoices = (): Choice[] =>
  rawContent.items.map((i) => ({ id: i.id, label: i.name, note: ITEM_KINDS[i.kind] }));
export const cosmeticChoices = (): Choice[] =>
  rawContent.cosmetics.map((c) => ({ id: c.id, label: c.name, note: title(c.slot) }));
