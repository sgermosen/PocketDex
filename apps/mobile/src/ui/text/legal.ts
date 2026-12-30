/** What <LegalText> asks about the texts of docs/legal. Without React, so that a test can walk through all of them. */
import type { LegalBlock, LegalWord, LegalWords } from '../../contracts/legal.ts';
import type { IconName } from '../icons/names.ts';
import { READING_WIDTH, SPACE } from '../theme/tokens.ts';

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
/** An average letter, for whole sentences. */
const LETTER = 7.9;

/** Points of a single word. An "m" is three times as wide as an "i", and that decides whether the word breaks. */
const NARROW = new Set('.,:;!¡\'’"()[]-/ijlrtfIí');
const WIDE = new Set('mwMW@');
const CAPITAL = /\p{Lu}/u;
const BOLD = 1.06;
const widthOf = (word: string): number =>
  sum([...word].map((one) => (NARROW.has(one) ? 5.2 : WIDE.has(one) ? 14.8 : CAPITAL.test(one) ? 12.5 : 9.7)));
/** An address may break where there is no room for it, because its button names it again. */
const ADDRESS = /[@/]|\w\.\w/;
const PART_OF_ADDRESS = 80;

/** Points for the text on a screen. With letters twice as large (letters = 2) it holds half as much. */
export const roomOn = (width: number, letters = 1): number =>
  Math.min(width - 2 * SPACE.normal, READING_WIDTH) / letters;
/** Whether more than two columns, or a name and its text, fit beside each other. */
export const isWide = (width: number, letters = 1): boolean => width / letters >= ROOM_FOR_THREE;

const columnsOf = (table: LegalTable): LegalWords[][] =>
  (table.rows[0] ?? []).map((_, i) => [table.head[i] ?? [], ...table.rows.map((row) => row[i] ?? [])]);
/** The least that every column needs: room for its longest word. */
const needsOf = (table: LegalTable, address = PART_OF_ADDRESS): number[] =>
  columnsOf(table).map((cells) => {
    const words = cells.flatMap((cell) => {
      const heavier = cell.some((word) => word.bold) ? BOLD : 1;
      return plain(cell)
        .split(/\s+/)
        .map((word) => heavier * (ADDRESS.test(word) ? Math.min(widthOf(word), address) : widthOf(word)));
    });
    return Math.max(...words);
  });
/** What is left for the words between the edge of the table, the lines, and the air in every cell. */
const insideOf = (table: LegalTable, room: number): number => room - 3 - 21 * (table.rows[0]?.length ?? 0);

/**
 * "We store | We never store" is best understood side by side, so two columns stay together as long as no word breaks.
 * Three and four of them need a wide screen, and cells that are not too full.
 */
export function shapeOf(table: LegalTable, width: number, letters = 1): 'columns' | 'cards' {
  const inside = insideOf(table, roomOn(width, letters));
  if (sum(needsOf(table)) > inside) return 'cards';
  if ((table.rows[0]?.length ?? 0) <= 2) return 'columns';
  if (!isWide(width, letters)) return 'cards';
  const columns = sharesOf(table, roomOn(width, letters)).map((share) => share * inside);
  const lines = table.rows.flatMap((row) => row.map((cell, i) => (plain(cell).length * LETTER) / columns[i]!));
  return Math.max(...lines) > TALLEST_CELL ? 'cards' : 'columns';
}

/**
 * Whether the first cell is the title of its card. Of two columns with names it is not: "We store" and "We never store"
 * belong to each other, and without the first name the second one says something wrong.
 */
export const hasTitles = (table: LegalTable): boolean =>
  (table.rows[0]?.length ?? 0) > 2 || plain(table.head[0] ?? []) === '';

/** How the columns share what is left for the words, together 1: each gets what it needs, and the rest where most is written. */
export function sharesOf(table: LegalTable, room: number): number[] {
  const inside = insideOf(table, room);
  const whole = needsOf(table, Number.POSITIVE_INFINITY);
  const needs = sum(whole) <= inside ? whole : needsOf(table);
  const wish = columnsOf(table).map((cells) => Math.sqrt(sum(cells.map((cell) => plain(cell).length))));
  const rest = Math.max(0, inside - sum(needs));
  const widths = needs.map((one, i) => one + (rest * wish[i]!) / sum(wish));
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
