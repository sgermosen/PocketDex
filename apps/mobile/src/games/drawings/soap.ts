/** Soap bubbles: round ones that laugh, and a square one with a cold. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { arc, box, drop, fill, inside, oval, solid, stroke, T, tone } from '../../ui/icons/draw.ts';

const INK = '#2b2540';
export const TINTS = ['#ff9cc4', '#7fdcf5', '#ffd95e', '#bd9dff', '#93e58b'] as const;

function laughing(tint: string, i: number): Drawing {
  const skin = oval(24, 24, 21.4);
  const mouth = 'M15.4 25.6H32.6Q31.8 37 24 37Q16.2 37 15.4 25.6Z';
  return [
    ...fill(skin, tint, 0.62),
    ...inside(skin, [
      ...fill(oval(24, 27.4, 16.4, 14.6), '#ffffff', 0.34),
      ...stroke(arc(24, 24, 18.6, 12, 78), TINTS[(i + 2) % TINTS.length]!, 3, 0.75),
      ...stroke(arc(24, 24, 18.4, 188, 246), '#ffffff', 3.4, 0.95),
      ...fill(oval(33.8, 9.8, 1.7), '#ffffff', 0.95),
    ]),
    ...stroke(skin, tone(tint).rim, 1.7, 0.9),
    ...stroke('M12.8 21Q16.2 15.4 19.6 21M28.4 21Q31.8 15.4 35.2 21', INK, 2.5),
    ...fill(mouth, '#86264a'),
    ...inside(mouth, [...fill(oval(24, 36, 6, 4.4), '#ff8ba0'), ...fill(box(17, 24.4, 14, 3.8, 1), '#ffffff')]),
    ...stroke(mouth, INK, 1.9),
    ...fill(oval(10.6, 26.4, 2.6, 1.8) + oval(37.4, 26.4, 2.6, 1.8), '#ff7f93', 0.6),
  ];
}
export const LAUGHING: readonly Drawing[] = TINTS.map(laughing);

const skin = box(3.6, 3.6, 40.8, 40.8, 9);
export const COLD: Drawing = [
  ...fill(skin, '#a9c9c2', 0.78),
  ...inside(skin, [
    ...fill(box(9, 10, 30, 30, 9), '#ffffff', 0.3),
    ...stroke('M8.6 17V13Q8.6 8.6 13 8.6H17', '#ffffff', 3.2, 0.95),
  ]),
  ...stroke(skin, '#3c6f69', 1.8),
  // tired eyes
  ...fill(oval(15.4, 20.6, 2.5, 2.9) + oval(32.6, 20.6, 2.5, 2.9), INK),
  ...stroke('M10.8 18.4H20M28 18.4H37.2', INK, 2.4),
  ...fill(oval(10.4, 28, 3, 2) + oval(37.6, 28, 3, 2), '#ff8f9c', 0.55),
  // a thermometer
  ...stroke('M27.6 36.6L39.6 33', '#7f7597', 4.6),
  ...stroke('M27.6 36.6L39.6 33', '#ffffff', 2.8),
  ...stroke('M28 36.5L33.4 34.9', '#ea4b45', 1.4),
  ...stroke('M17.6 37Q20.6 34.4 23.6 36.8Q26 38.6 28 36.6', INK, 2.2),
  ...solid(oval(24, 27, 5, 4.7), T.red, { rim: 1.7, depth: 1.3 }),
  ...fill(oval(22.2, 25.2, 1.4, 1), '#ffffff', 0.8),
  ...solid(drop(27.4, 30, 1.9, 36), T.aqua, { rim: 1.2, depth: 0.5 }),
];
