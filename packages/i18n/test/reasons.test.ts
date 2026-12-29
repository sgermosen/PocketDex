/** The chart of the soft spots is learned by its little reasons. The rules keep them in English, the texts in every language. */

import { ELEMENTS, GRUMBLES, SOFT_SPOTS } from '@game/core';
import { expect, it } from 'vitest';
import { createTranslator } from '../src/index.ts';

const english = createTranslator('en');
const spanish = createTranslator('es');

it('says in English exactly what the chart of the rules says', () => {
  for (const element of ELEMENTS) {
    const [first, second] = SOFT_SPOTS[element];
    expect(english(`common.because.${element}.first`), element).toBe(first.because);
    expect(english(`common.because.${element}.second`), element).toBe(second.because);
    expect(english(`common.grumble.${element}`), element).toBe(GRUMBLES[element].because);
  }
});

it('says every reason in Spanish as well', () => {
  for (const element of ELEMENTS)
    for (const key of [
      `common.because.${element}.first`,
      `common.because.${element}.second`,
      `common.grumble.${element}`,
    ] as const) {
      expect(spanish.has(key), key).toBe(true);
      expect(spanish(key), key).not.toBe(english(key));
    }
});
