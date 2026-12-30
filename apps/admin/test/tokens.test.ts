/** Can everybody read it? Contrast of the colour tokens as WCAG 2.2 asks for it, in the light and in the dark design. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function colours(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
}

function brightness(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const part = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [brightness(a), brightness(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES = ['surface', 'plane', 'sunken', 'hover'];
const on = (texts: readonly string[], grounds: readonly string[]): Array<[string, string]> =>
  texts.flatMap((text) => grounds.map((ground): [string, string] => [text, ground]));

const TEXT: Array<[text: string, ground: string]> = [
  ...on(['ink', 'ink-2', 'ink-3', 'accent-ink', 'good-ink', 'warn-ink', 'bad-ink'], SURFACES),
  ...on(['on-accent'], ['accent', 'accent-hover']),
  ...on(['on-bad'], ['bad', 'bad-hover']),
  ['accent-ink', 'accent-soft'],
  ['good-ink', 'good-soft'],
  ['warn-ink', 'warn-soft'],
  ['bad-ink', 'bad-soft'],
];
/** Borders of fields, the ring around the focus and the lines of the charts. Charts always stand on a card. */
const SHAPES: Array<[shape: string, ground: string]> = [
  ...on(['control-line', 'focus', 'accent'], SURFACES),
  ...on(['chart-1', 'chart-2', 'chart-quiet'], ['surface']),
];

describe.each([
  ['light', ':root'],
  ['dark', ':root[data-theme="dark"]'],
])('the %s design', (_, selector) => {
  const colour = colours(selector);
  const between = (a: string, b: string): number => contrast(colour[a]!, colour[b]!);

  it.each(TEXT)('text %s can be read on %s', (text, ground) => {
    expect(between(text, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SHAPES)('shape %s can be seen on %s', (shape, ground) => {
    expect(between(shape, ground)).toBeGreaterThanOrEqual(3);
  });

  it('shows rarer creatures in stronger steps of one colour', () => {
    const steps = [1, 2, 3, 4, 5].map((n) => between(`rank-${n}`, 'ink'));
    const sorted = [...steps].sort((a, b) => (selector === ':root' ? b - a : a - b));
    expect(steps).toEqual(sorted);
  });
});

it('the dark design changes every colour of the light one', () => {
  const [light, dark] = [colours(':root'), colours(':root[data-theme="dark"]')];
  expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
});
