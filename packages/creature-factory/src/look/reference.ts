import { DRAWERS } from '../kit/index.ts';
import type { KitPart } from '../kit/part.ts';
import { EYES } from '../paint/eyes.ts';
import { FINISHES } from '../paint/finishes.ts';
import { MOUTHS } from '../paint/mouths.ts';
import { PAINTS } from '../paint/patterns.ts';
import type { Argument, Arguments } from './arguments.ts';
import { SOCKETS } from './sockets.ts';
import {
  DEFORMER_WORDS,
  EYE,
  FACE,
  LIFE,
  LOOK,
  MOVE_WORDS,
  OUTLINE_WORDS,
  PLACE,
  SHAPE_WORDS,
  STICKER,
  SURFACE,
} from './words.ts';

/**
 * The part of the artists' README that must never be wrong: every word with its arguments and an example,
 * written from the same tables that the factory and the checker use.
 */
const KINDS: Record<Argument['kind'], string> = {
  number: 'number',
  numbers: 'numbers',
  size: 'number or list',
  points: 'points',
  text: 'word',
  texts: 'words',
  color: 'colour',
  fade: 'colour or fade',
  colors: 'colours',
  flag: 'true / false',
  finish: 'finish',
  paint: 'paint layers',
  bands: 'rings',
  move: 'movement',
  parts: 'parts',
  data: 'see text',
};

/** Geometry detail is found by the factory; writers should not think about it. */
const QUIET = new Set(['nu', 'nv', 'q', 'rings', 'res']);

const spaced = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(spaced).join(', ')}]`;
  if (value !== null && typeof value === 'object') {
    return `{ ${Object.entries(value)
      .map(([key, v]) => `${JSON.stringify(key)}: ${spaced(v)}`)
      .join(', ')} }`;
  }
  return JSON.stringify(value);
};

const fallback = ({ fallback: value }: Argument): string => (value === undefined ? '' : ` = \`${spaced(value)}\``);

const inline = (args: Arguments, without = QUIET): string =>
  Object.entries(args)
    .filter(([name, { fallback: value }]) => !without.has(name) && !(name === 'mat' && value !== undefined))
    .map(([name, argument]) => `\`${name}\`${fallback(argument)} ${argument.about}`)
    .join(' · ');

const table = (args: Arguments): string => {
  const rows = Object.entries(args).map(([name, argument]) => {
    const choices = argument.choices?.length ? ` (${argument.choices.join(', ')})` : '';
    return `| \`${name}\` | ${KINDS[argument.kind]} | ${argument.about}${choices && !argument.about.includes(argument.choices?.[0] ?? '') ? choices : ''}${argument.fallback === undefined ? '' : `, \`${spaced(argument.fallback)}\` when left out`} |`;
  });
  return ['| Word | Is a | Meaning |', '|---|---|---|', ...rows].join('\n');
};

const rows = (head: string, entries: [string, string][]): string =>
  [`| ${head} |  |`, '|---|---|', ...entries.map(([name, about]) => `| \`${name}\` | ${about} |`)].join('\n');

const kitPart = ([name, part]: [string, KitPart]): string => {
  const finish = part.args.mat?.fallback;
  const place = part.place?.on;
  const where = typeof place === 'string' ? `, sits on \`${place}\`` : '';
  const pair = part.place?.mirror ? ', a pair' : '';
  const args = inline(part.args);
  return [
    `**\`${name}\`** ${part.about}${pair}${where}${finish ? ` *(${finish})*` : ''}<br>`,
    args ? `${args}<br>` : '',
    `\`${spaced({ use: name, ...part.example })}\``,
  ]
    .filter(Boolean)
    .join('\n');
};

const word = (name: string, about: string, args: string, example: unknown): string =>
  [`**\`${name}\`** ${about}<br>`, `${args}<br>`, `\`${spaced(example)}\``].join('\n');

const joined = (list: string[]): string => list.join('\n\n');

export const REFERENCE: Record<string, () => string> = {
  recipe: () => table(LOOK),
  shapes: () => joined(Object.entries(SHAPE_WORDS).map(([name, w]) => word(name, w.about, inline(w.args), w.example))),
  outlines: () => rows('Outline', Object.entries(OUTLINE_WORDS)),
  deformers: () =>
    [
      '| Deformer | What it does | Numbers after the name | Example |',
      '|---|---|---|---|',
      ...Object.entries(DEFORMER_WORDS).map(
        ([name, w]) => `| \`${name}\` | ${w.about} | ${w.args} | \`${spaced(w.example)}\` |`,
      ),
    ].join('\n'),
  surface: () => table(SURFACE),
  finishes: () =>
    rows(
      'Finish',
      Object.entries(FINISHES).map(([name, f]) => [name, f.about]),
    ),
  paints: () =>
    joined(Object.entries(PAINTS).map(([name, p]) => word(name, p.about, inline(p.args, new Set()), p.example))),
  place: () => table(PLACE),
  sockets: () =>
    rows(
      'Socket',
      Object.entries(SOCKETS).map(([name, s]) => [name, s.about]),
    ),
  kit: () => joined(DRAWERS.map(([title, parts]) => `#### ${title}\n\n${joined(Object.entries(parts).map(kitPart))}`)),
  face: () => table(FACE),
  eye: () => table(EYE),
  eyes: () =>
    rows(
      'Kind of eye',
      Object.entries(EYES).map(([name, e]) => [name, e.about ?? '']),
    ),
  mouths: () =>
    rows(
      'Mouth',
      Object.entries(MOUTHS).map(([name, m]) => [name, m.about]),
    ),
  stickers: () => table(STICKER),
  moves: () =>
    [
      '| Movement | What it does | Example |',
      '|---|---|---|',
      ...Object.entries(MOVE_WORDS).map(([name, w]) => `| \`${name}\` | ${w.about} | \`${spaced(w.example)}\` |`),
    ].join('\n'),
  life: () => table(LIFE),
};

const BLOCK = /(<!-- reference: (\w+) -->\n)[\s\S]*?(<!-- end -->)/g;

/** Writes the reference between its markers and leaves everything else alone. `example` is the recipe of the walk-through. */
export function updateReference(readme: string, example: string): string {
  return readme.replace(BLOCK, (_all, start: string, name: string, end: string) => {
    if (name === 'walkthrough') return `${start}\`\`\`json\n${example.trim()}\n\`\`\`\n${end}`;
    const make = REFERENCE[name];
    if (!make) throw new Error(`The README asks for an unknown reference "${name}"`);
    return `${start}${make()}\n${end}`;
  });
}
