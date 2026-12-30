/** The codes of ledger and risk signals in words. Codes that are not known here stay readable as they are. */
import { content, rawContent } from '@game/content';
import { dayOf } from './format.ts';
import { cosmeticName, itemName, offerName, speciesName, title } from './names.ts';

/** 'store-refunds' -> 'Store refunds' */
export const spaced = (code: string): string => title(code.replaceAll(/[-_.:]+/g, ' ').trim());

/** 'item:firefly-jar' -> 'Firefly Jar' */
export function currencyName(currency: string): string {
  const [kind = '', ...rest] = currency.split(':');
  const id = rest.join(':');
  switch (kind) {
    case 'buttons':
    case 'thread':
      return title(kind);
    case 'pot':
      return 'Dream pot';
    case 'pass':
      return 'Days of the Keeper Pass';
    case 'item':
      return itemName(id);
    case 'cosmetic':
      return cosmeticName(id);
    case 'creature':
      return speciesName(id);
    case 'seed':
      return `Dream seed: ${speciesName(id)}`;
    default:
      return spaced(currency);
  }
}

const REASONS: Record<string, string> = {
  opening: 'Started the game',
  import: 'Progress from before the account',
  walk: 'Walking',
  walkGoal: 'Reached a walking goal',
  'outing.start': 'Started an outing',
  campfire: 'Campfire',
  'outing.end': 'Campfire',
  well: 'Wishing well',
  'well.open': 'Wishing well',
  purify: 'Helped a Brumigo',
  'purify.start': 'Met a Brumigo',
  'purify.round': 'Gave a treat during an encounter',
  'purify.seal': 'Helped a Brumigo',
  newPage: 'New page in the album',
  helped: 'Helped a Brumigo that was lost',
  level: 'Raised a level',
  'creature.level': 'Raised a level',
  glowup: 'Glow-Up',
  'creature.glowup': 'Glow-Up',
  'creature.feed': 'Gave a treat',
  release: 'Let a Brumigo go',
  'creature.release': 'Let a Brumigo go',
  talk: 'Family talk',
  buttonCard: 'Full button card',
  'quest.claim': 'Finished a quest',
  'sys.family': 'Finished a quest of the family',
  'stage.bonus': 'Bonus of a stage',
  'match.finish': 'Cheer-Off',
  'sys.match': 'Cheer-Off with the family',
  'item.use': 'Used an item',
  'pot.plant': 'Planted a dream seed',
  'pot.open': 'Opened a dream seed',
  'starter.choose': 'First friend',
  'realm.select': 'Changed the globe',
  trade: 'Trade',
  'sys.trade': 'Trade',
  gift: 'Gift',
};

const questTitle = (id: string): string =>
  content.questById.get(id)?.title ?? rawContent.events.flatMap((e) => e.quests).find((q) => q.id === id)?.title ?? id;
const stageTitle = (id: string): string =>
  rawContent.realms.flatMap((r) => r.stages).find((s) => s.id === id)?.title ?? id;

/** 'shop:wind-chime' -> 'Bought: Wind Chime' */
export function reasonName(reason: string): string {
  const known = REASONS[reason];
  if (known) return known;
  const at = reason.indexOf(':');
  if (at < 0) return spaced(reason);
  const kind = reason.slice(0, at);
  const rest = reason.slice(at + 1);
  switch (kind) {
    case 'shop':
      return `Bought: ${offerName(rest)}`;
    case 'store':
      return 'Family store';
    case 'refund':
      return 'Refund';
    case 'quest':
      return `Quest: ${questTitle(rest)}`;
    case 'stage':
      return `Stage: ${stageTitle(rest)}`;
    case 'stageBonus':
      return `Bonus of stage: ${stageTitle(rest)}`;
    case 'level':
      return `Keeper level ${rest}`;
    case 'support':
      return `Support: ${rest}`;
    default:
      return `${spaced(kind)}: ${rest}`;
  }
}

/** Rules of apps/server/src/services/signals.ts. */
const RULES: Record<string, string> = {
  forged: 'Tried a command that only the server may use',
  integrity: 'No proof of the genuine app',
  time: 'More time than has really passed',
  speed: 'Encounters faster than anybody can play',
  daily: 'More than one day allows',
  malformed: 'Commands that our app cannot write',
  receipt: 'Receipt of somebody else',
  save: 'More in the save than anybody can have',
  awake: 'Played for almost a whole day and night',
  phones: 'Many families on one phone',
  leaving: 'Wants to leave: look before it is done',
};
export const ruleName = (rule: string): string => RULES[rule] ?? spaced(rule);

/** What the server has noted next to the rule. Some notes are only a code or a single word. */
export function signalText({ rule, detail }: { rule: string; detail: string }): string {
  switch (rule) {
    case 'forged':
    case 'malformed':
      return `Command "${detail}"`;
    case 'daily':
      return `Too many ${detail}`;
    case 'awake':
      return dayOf(detail);
    default:
      return title(detail);
  }
}
