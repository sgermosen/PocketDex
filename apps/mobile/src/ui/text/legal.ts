/** What <LegalText> asks about the texts of docs/legal. Without React, so that a test can walk through all of them. */
import type { LegalBlock, LegalWord, LegalWords } from '../../contracts/legal.ts';
import type { IconName } from '../icons/names.ts';
import { READING_WIDTH } from '../theme/tokens.ts';

export type LegalTable = Extract<LegalBlock, { kind: 'table' }>;

export const plain = (words: LegalWords): string => words.map((word) => word.text).join('');
const sum = (numbers: readonly number[]): number => numbers.reduce((all, one) => all + one, 0);

/** What has not changed stays the same object, so that the screen does not draw it again. */
function changed<T>(list: readonly T[], change: (one: T) => T): readonly T[] {
  const next = list.map(change);
  return next.some((one, i) => one !== list[i]) ? next : list;
}

const GAP = /\{(\w+)\}/g;

/** Puts the values into the text: {nickname}. A gap without a value stays as it is, because it has to be noticed. */
export function filled(blocks: readonly LegalBlock[], values: Readonly<Record<string, string>>): readonly LegalBlock[] {
  const word = (one: LegalWord): LegalWord => {
    const text = one.text.replace(GAP, (gap, name: string) => values[name] ?? gap);
    return text === one.text ? one : { ...one, text };
  };
  const line = (words: LegalWords): LegalWords => changed(words, word);
  return changed(blocks, (block) => {
    if (block.kind === 'list') {
      const items = changed(block.items, line);
      return items === block.items ? block : { ...block, items };
    }
    if (block.kind === 'table') {
      const head = changed(block.head, line);
      const rows = changed(block.rows, (row) => changed(row, line));
      return head === block.head && rows === block.rows ? block : { ...block, head, rows };
    }
    const words = line(block.words);
    return words === block.words ? block : { ...block, words };
  });
}

/** How many boxes stand in a text. Whoever agrees has ticked all of them, also one that is added to the text later. */
export const boxesIn = (blocks: readonly LegalBlock[]): number =>
  sum(blocks.map((block) => (block.kind === 'list' && block.style === 'boxes' ? block.items.length : 0)));

/** Every word of the block that leads somewhere, each goal once. */
export function leadsTo(block: LegalBlock): LegalWord[] {
  const lines =
    block.kind === 'list'
      ? block.items
      : block.kind === 'table'
        ? [...block.head, ...block.rows.flat()]
        : [block.words];
  const goals = new Map<string, LegalWord>();
  for (const word of lines.flat()) {
    const goal = word.document ?? word.link;
    if (goal && !goals.has(goal)) goals.set(goal, word);
  }
  return [...goals.values()];
}

export interface Signpost {
  icon: IconName;
  title: string;
  /** Whose page it is, when the title does not say it. */
  text?: string;
}
/** The button for a word that leads somewhere. */
export function signpost({ text, link }: LegalWord): Signpost {
  if (link?.startsWith('mailto:')) return { icon: 'sign-mail', title: link.slice('mailto:'.length).split('?')[0]! };
  const place = link && /^https:\/\/(?:www\.)?([^/?#]+)/.exec(link)?.[1];
  // an address says where it leads, and "https://" is no part of that
  if (place && text.includes(place)) return { icon: 'sign-link', title: text.replace(/^https:\/\/(?:www\.)?/, '') };
  const title = text.charAt(0).toUpperCase() + text.slice(1);
  return place ? { icon: 'sign-link', title, text: place } : { icon: 'sign-next', title };
}

/** Narrower than this, three columns are only slivers. */
const ROOM_FOR_THREE = 600;
/** With more lines than this in one cell they are slivers as well. */
const TALLEST_CELL = 10;
/** About what a letter and the air beside a cell need, in points. */
const LETTER = 8.5;
const AIR = 24;
/** Only addresses are longer, and they may break. */
const LONGEST_WORD = 16;

/** Whether more than two columns, or a name and its text, fit beside each other. */
export const isWide = (width: number): boolean => width >= ROOM_FOR_THREE;

/**
 * "We store | We never store" is only understood side by side, so two columns always stay together.
 * width: points of the screen in letters of normal size, so half as many for letters twice as large.
 */
export function shapeOf(table: LegalTable, width: number): 'columns' | 'cards' {
  if ((table.rows[0]?.length ?? 0) <= 2) return 'columns';
  if (!isWide(width)) return 'cards';
  const room = sharesOf(table, READING_WIDTH).map((share) => share * READING_WIDTH - AIR);
  const lines = table.rows.flatMap((row) => row.map((cell, i) => (plain(cell).length * LETTER) / room[i]!));
  return Math.max(...lines) > TALLEST_CELL ? 'cards' : 'columns';
}

/** How much of the width each column gets, together 1: room for its longest word, and the rest where most is written. */
export function sharesOf(table: LegalTable, width: number): number[] {
  const columns = (table.rows[0] ?? []).map((_, i) =>
    [table.head[i] ?? [], ...table.rows.map((row) => row[i] ?? [])].map(plain),
  );
  const least = columns.map(
    (cells) =>
      AIR +
      LETTER *
        Math.min(LONGEST_WORD, Math.max(...cells.flatMap((cell) => cell.split(/\s+/)).map((word) => word.length))),
  );
  const wish = columns.map((cells) => Math.sqrt(sum(cells.map((cell) => cell.length))));
  const rest = Math.max(0, width - sum(least));
  const widths = least.map((one, i) => one + (rest * wish[i]!) / sum(wish));
  return widths.map((one) => one / sum(widths));
}

/** "If ..." is no name of a column but the beginning of a sentence, which goes on in the cell. */
const DOTS = /\s*(?:\.\.\.|…)$/;

/** A line of a table for a screen reader. It names the column of every cell, because nobody hears where a cell stands. */
export function spoken(table: LegalTable, row: readonly LegalWords[]): string {
  const heads = table.head.map(plain);
  return row
    .map((cell, i) => {
      const head = heads[i];
      const text = plain(cell).replace(/\.$/, '');
      return head ? `${DOTS.test(head) ? head.replace(DOTS, '') : `${head}:`} ${text}` : text;
    })
    .join(heads.some((head) => DOTS.test(head)) ? ', ' : '. ');
}
