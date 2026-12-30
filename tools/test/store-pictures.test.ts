/** What can go wrong with the pictures for the stores before anybody has drawn one: sizes, lines and colours. */
import { describe, expect, it } from 'vitest';
import { boxes, captionsIn } from '../../docs/store/boxes.ts';
import { buttonsMissingIn } from '../../docs/store/buttons.ts';
import type { Colour, ShapeName } from '../../e2e/store/frame.ts';
import {
  bandOf,
  contrast,
  inTwo,
  letterSize,
  modelsMissingIn,
  partsOf,
  pixels,
  READABLE,
  SHAPES,
} from '../../e2e/store/frame.ts';

const names = Object.keys(SHAPES) as ShapeName[];
const captions = (file: string): string[] => captionsIn(boxes(file).get('both.captions')!);
const lines = [...captions('LISTING_EN.md'), ...captions('LISTING_ES.md')];

describe('the sizes of the stores', () => {
  it.each([
    ['iphone', 1320, 2868],
    ['ipad', 2064, 2752],
    ['play', 1080, 1920],
    ['fold-square', 1680, 1680],
    ['fold-book', 1680, 2240],
    ['fold-closed', 1200, 1920],
  ] as const)('%s is %i × %i', (name, width, height) => {
    expect(pixels(SHAPES[name])).toEqual({ width, height });
  });

  it.each(names)('%s: band and app fill it without half a pixel', (name) => {
    const shape = SHAPES[name];
    const { band, app } = partsOf(shape);
    expect(band + app.height).toBe(shape.height);
    expect(app.width).toBe(shape.width);
    expect(Number.isInteger(app.height * shape.scale)).toBe(true);
    expect(band / shape.height).toBeGreaterThan(0.165);
    expect(band / shape.height).toBeLessThan(0.18);
  });
});

describe('the line above the picture', () => {
  it('there is one for each of the eight, in both languages', () => {
    expect(captions('LISTING_EN.md')).toHaveLength(8);
    expect(captions('LISTING_ES.md')).toHaveLength(8);
  });

  it('is refused before anything is drawn, when it is too long, empty or not there', () => {
    const eight = captions('LISTING_EN.md');
    expect(() => captionsIn([...eight.slice(1), 'word '.repeat(10).trim()].join('\n'))).toThrow('Line 8');
    expect(() => captionsIn([' ', ...eight.slice(1)].join('\n'))).toThrow('Line 1');
    expect(() => captionsIn(eight.slice(1).join('\n'))).toThrow('7 lines instead of 8');
  });

  it.each(lines)('"%s" stands in at most two lines, and no word is lost', (line) => {
    const two = inTwo(line);
    expect(two.length).toBeLessThanOrEqual(2);
    expect(two.join(' ')).toBe(line);
    expect(Math.max(...two.map((one) => one.length))).toBeLessThanOrEqual(27);
  });

  it('breaks where somebody takes a breath, not in the exact middle', () => {
    expect(inTwo('How does it feel? Ask each other.')).toEqual(['How does it feel?', 'Ask each other.']);
    expect(inTwo('One ribbon, two fingers: one big, one small')).toEqual([
      'One ribbon, two fingers:',
      'one big, one small',
    ]);
    expect(inTwo('Home')).toEqual(['Home']);
  });

  it.each(names)('%s: the letters fit into the band, and are large', (name) => {
    const shape = SHAPES[name];
    const { band } = partsOf(shape);
    // letters of Baloo 2 in extra bold are a little more than half as wide as they are high
    for (const line of lines.map((one) => inTwo(one))) {
      const widest = Math.max(...line.map((one) => one.length)) * 0.53;
      const size = letterSize(shape, line.length, widest);
      expect(size * widest).toBeLessThanOrEqual(shape.width - 40);
      expect(size * line.length).toBeLessThan(band * 0.8);
      expect(size).toBeGreaterThanOrEqual(26);
    }
  });
});

describe('the colours of the band', () => {
  const EDGES: Record<string, Colour> = {
    'sky of the afternoon': [88, 94, 160],
    'orange sky': [250, 190, 130],
    'white mist': [232, 236, 250],
    night: [28, 32, 72],
    paper: [255, 248, 232],
    grey: [128, 128, 128],
  };
  it.each(Object.entries(EDGES))('%s: the line can be read from top to bottom', (_, edge) => {
    const { above, below, ink } = bandOf(edge);
    expect(contrast(above, ink)).toBeGreaterThanOrEqual(READABLE);
    expect(contrast(below, ink)).toBeGreaterThanOrEqual(READABLE);
  });

  it('counts contrast as everybody does', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrast([255, 255, 255], [118, 118, 118])).toBeCloseTo(4.54, 1);
  });
});

describe('who stands in a picture', () => {
  it('has a model in this app: without one there is an egg, and nothing is red', () => {
    const list = "export const MODELS = {\n  'soxolo': require('../../assets/generated/models/soxolo.glb'),\n};";
    expect(modelsMissingIn(list, ['soxolo'])).toEqual([]);
    expect(modelsMissingIn(list, ['soxolo', 'plumpo'])).toEqual(['plumpo']);
    // what tools/first-files.mjs writes after npm ci
    expect(modelsMissingIn('export const MODELS = {};', ['soxolo'])).toEqual(['soxolo']);
  });
});

describe('the notes for the testers', () => {
  const notes = boxes('REVIEW_NOTES.md');

  it.each(['apple.review', 'google.access'])('%s calls every button by its name in the app', (field) => {
    expect(buttonsMissingIn(notes.get(field)!)).toEqual([]);
  });

  it('notices a button that is called something else', () => {
    expect(buttonsMissingIn('Tap a creature, then "Say hallo".')).toEqual(['Say hallo']);
    expect(buttonsMissingIn('Tap a creature, then "Say hello".')).toEqual([]);
    expect(buttonsMissingIn('PURCHASES\nFamily tab > teacup > Family shop. Only adults can open it.')).toEqual([
      'Family shop',
    ]);
    expect(buttonsMissingIn('Household tab > teacup > Family store')).toEqual(['Household tab']);
    expect(buttonsMissingIn('Family tab > teacup > Bank account > Sign in.')).toEqual(['Bank account']);
    // both exist in the app, but nobody without an account finds a door "Account", and nobody with one can sign in once more
    expect(buttonsMissingIn('Family tab > teacup > confirm it > Account > Sign in.')).toEqual(['Sign in']);
    expect(buttonsMissingIn('Family tab > teacup > Quiet hours')).toEqual(['Quiet hours']);
    expect(buttonsMissingIn('Family tab > teacup > confirm it > Sign in. The password never expires.')).toEqual([]);
    // the way as it is now, in the middle of a sentence
    expect(buttonsMissingIn('Change it: Family tab > teacup > Rules > Quiet hours.')).toEqual([]);
  });
});
