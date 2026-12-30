/** What the settings show, and what the pages with the legal texts are made of. Pure. */
import type { Clock } from '@game/core';
import { DAY, dayKey } from '@game/core';
import type { Translator } from '@game/i18n';
import type { LegalBlock, LegalId } from '../../contracts/legal.ts';
import type { DeviceSettings } from '../../contracts/state.ts';
import type { Stumble } from '../../nav/stumbles.ts';
import type { IconName } from '../../ui/icons/names.ts';
import { filled, plain } from '../../ui/text/legal.ts';
import { colours, ELEMENT_COLOURS } from '../../ui/theme/colours.ts';

// ---------------------------------------------------------------- switches and ways

/** Everything on this phone that is on or off. */
export type SwitchId = {
  [Id in keyof DeviceSettings]: DeviceSettings[Id] extends boolean ? Id : never;
}[keyof DeviceSettings];

export interface Look {
  sign: IconName;
  colour: string;
}
export interface SwitchRow extends Look {
  id: SwitchId;
  /** The phone itself wants it: it is on, and the switch of the game cannot change that. */
  phoneAsks: boolean;
}

/** Whoever cannot read finds "the green one" again, so a colour never changes and is never there twice in a row. */
export const MUSIC: Look = { sign: 'sign-music', colour: colours.teal };
export const SOUNDS: Look = { sign: 'sign-sound', colour: colours.honey };
const SWITCHES: Record<SwitchId, Look> = {
  haptics: { sign: 'sign-vibration', colour: colours.coral },
  readAloud: { sign: 'sign-read-aloud', colour: colours.sky },
  calmMotion: { sign: 'sign-calm', colour: colours.leaf },
  bigButtons: { sign: 'sign-tap', colour: colours.berry },
  leftHanded: { sign: 'sign-left-hand', colour: colours.navy },
  batterySaver: { sign: 'sign-battery', colour: colours.honey },
  arEncounters: { sign: 'sign-camera', colour: ELEMENT_COLOURS.tune.main },
};

/** The texts that everybody can open here. Not the one about purchases: nothing on this page speaks about money. */
type ReadId = Exclude<LegalId, 'refunds' | 'parental-consent'>;
const TO_READ: ReadonlyArray<{ id: ReadId; icon: IconName }> = [
  { id: 'privacy-for-children', icon: 'safety' },
  { id: 'community-rules', icon: 'hand-in-hand' },
  { id: 'before-the-first-walk', icon: 'walk' },
  { id: 'privacy-notice', icon: 'grown-up-gate' },
  { id: 'terms-of-use', icon: 'approvals' },
];
export interface ReadRow {
  id: ReadId;
  icon: IconName;
  /** Its sentence: settings.know.<words>. */
  words: ReadId | 'seen';
}

export interface Facts {
  /** This phone can show somebody in the real room. */
  ar: boolean;
  /** The phone asks every app for less motion. */
  reducedMotion: boolean;
  /** The phone of a child that belongs to a family. */
  isKid: boolean;
}
export interface SettingsRows {
  sound: SwitchRow[];
  comfort: SwitchRow[];
  read: ReadRow[];
}
export function rowsOf({ ar, reducedMotion, isKid }: Facts): SettingsRows {
  const row = (id: SwitchId, phoneAsks = false): SwitchRow => ({ id, ...SWITCHES[id], phoneAsks });
  return {
    sound: [row('haptics'), row('readAloud')],
    comfort: [
      row('calmMotion', reducedMotion),
      row('bigButtons'),
      row('leftHanded'),
      row('batterySaver'),
      ...(ar ? [row('arEncounters')] : []),
    ],
    // who can see something about a child is said to the child itself, on its own page
    read: TO_READ.map((one) => ({ ...one, words: isKid && one.id === 'privacy-for-children' ? 'seen' : one.id })),
  };
}

// ---------------------------------------------------------------- mishaps

export interface Mishap {
  code: string;
  day: string;
}
/** The codes that somebody could tell us, the newest first. The same mistake has the same code, and one line is enough for it. */
export function mishapsOf(stumbles: readonly Stumble[], tz: number): Mishap[] {
  const last = new Map<string, number>();
  for (const { code, at } of stumbles) last.set(code, Math.max(at, last.get(code) ?? 0));
  return [...last].sort((a, b) => b[1] - a[1]).map(([code, at]) => ({ code, day: dayKey({ now: at, tz }) }));
}

/** "Today", "Yesterday", "December 27". */
export function dayText(t: Translator, day: string, clock: Clock): string {
  if (day === dayKey(clock)) return t('common.day.today');
  if (day === dayKey({ ...clock, now: clock.now - DAY })) return t('common.day.yesterday');
  return t.date(day);
}

// ---------------------------------------------------------------- the texts of docs/legal

/** The first line of every text is its title. A page and a button that leads there take it from here, so both say the same. */
export function titleIn(blocks: readonly LegalBlock[], values: Readonly<Record<string, string>> = {}): string {
  const [first] = filled(blocks.slice(0, 1), values);
  return first && 'words' in first ? plain(first.words) : '';
}

/** A ribbon has room for few words in a line, and "grown-/ups" is none of them. */
export const unbroken = (title: string): string => title.replaceAll('-', '\u2011');

export interface Told {
  /** What the picture shows, for somebody who does not see it. */
  label: string;
  sentence: string;
}
/** The quotation marks belong to the table, not to the voice. In Spanish the full stop stands behind them. */
const unquoted = (quote: string): string => quote.replace(/^["“«]/, '').replace(/["”»](\.?)$/, '$1');
/** "What we know about you": what can be seen, and what Wick says about it. */
export const picturesOf = (blocks: readonly LegalBlock[]): Told[] =>
  blocks.flatMap((block) =>
    block.kind === 'table'
      ? block.rows.map(([picture = [], sentence = []]) => ({
          label: plain(picture),
          sentence: unquoted(plain(sentence)),
        }))
      : [],
  );
/** The badge in the first picture carries an invented name. Here it is the name of whoever plays. */
export const withName = (label: string, name: string): string =>
  label.replace(/(["“«])[^"”»]+(["”»])/, (_, open: string, close: string) => `${open}${name}${close}`);

/** What stands around the pictures: one line for everybody, and below them everything for the grown-up beside the child. */
export function aroundPictures(blocks: readonly LegalBlock[]): { hello: LegalBlock[]; below: LegalBlock[] } {
  const table = blocks.findIndex((block) => block.kind === 'table');
  const [version, ...hello] = blocks.slice(1, table);
  return { hello, below: [...blocks.slice(table + 1), ...(version ? [withoutWays(version)] : [])] };
}
/** The line with the version leads to the notice for grown-ups, and so does the line above it: once is enough. */
function withoutWays(block: LegalBlock): LegalBlock {
  if (block.kind !== 'text') return block;
  const words = block.words.filter((word) => !word.document && !word.link);
  return { ...block, words: words.map((word) => ({ ...word, text: word.text.replace(/[\s·]+$/, '') })) };
}

/** What the eight pictures show, put together from what is drawn already. `null` = whoever plays. */
export interface Scene {
  main: IconName | null;
  /** Lie on the edge of the patch: below, then above. */
  beside: readonly IconName[];
}
const SCENES: readonly Scene[] = [
  { main: null, beside: [] },
  { main: 'map', beside: ['sign-lock'] },
  { main: 'looking-glass', beside: ['sign-eye-off'] },
  { main: 'tab-album', beside: ['steps'] },
  { main: 'report', beside: ['tab-family'] },
  { main: 'friends', beside: ['emote-heart', 'sun'] },
  { main: 'purse', beside: ['parents'] },
  { main: 'hand-in-hand', beside: ['envelope', 'talk'] },
];
/** A row that somebody adds to the text later has no picture of its own yet. */
export const sceneOf = (index: number): Scene => SCENES[index] ?? { main: 'safety', beside: [] };
export const SCENE_COUNT = SCENES.length;
