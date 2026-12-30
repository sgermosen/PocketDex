import { DEFAULT_AVATAR, Rng } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { LookPart } from '../../src/ui/game/look.ts';
import { LOOK_CHOICES, LOOK_PARTS, rollLook } from '../../src/ui/game/look.ts';
import { keeperDrawing } from '../../src/ui/icons/keeper.ts';

describe('the parts of a keeper', () => {
  it.each(['en', 'es'] as const)('every part and every choice has a name in %s', (language) => {
    const t = createTranslator(language);
    for (const part of LOOK_PARTS) {
      expect(t.has(`onboarding.look.parts.${part}`), part).toBe(true);
      const names = LOOK_CHOICES[part].map(({ id }) => {
        const key = `onboarding.look.${part}.${id}`;
        expect(t.has(key), key).toBe(true);
        return t.has(key) ? t(key as 'common.word.game') : key;
      });
      // two pictures with one name are the same thing for somebody who listens
      expect(new Set(names).size, part).toBe(names.length);
    }
  });

  it('the first look of everybody is one of the choices', () => {
    for (const part of LOOK_PARTS)
      expect(
        LOOK_CHOICES[part].some(({ value }) => value === DEFAULT_AVATAR[part]),
        part,
      ).toBe(true);
  });
});

it('somebody of the family with a newer app, in a colour that was mixed later, has a face here as well', () => {
  for (const part of LOOK_PARTS.filter((one) => one !== 'color')) {
    const person = { ...DEFAULT_AVATAR, [part]: 'of-tomorrow' };
    expect(keeperDrawing(person), part).toEqual(keeperDrawing(DEFAULT_AVATAR));
  }
});

describe('the dice', () => {
  const rolls = (look: typeof DEFAULT_AVATAR, times = 300) => {
    const rng = new Rng(7);
    return Array.from({ length: times }, () => rollLook(look, () => rng.next()));
  };

  it('always show something new', () => {
    for (const next of rolls(DEFAULT_AVATAR))
      for (const part of ['hair', 'hairColor', 'color'] as const satisfies readonly LookPart[])
        expect(next[part], part).not.toBe(DEFAULT_AVATAR[part]);
  });

  it('never touch the person: body, skin and helpers', () => {
    const look = { ...DEFAULT_AVATAR, body: 'tall', skin: 's7', aid: 'wheelchair' } as const;
    for (const next of rolls(look)) expect(next).toMatchObject({ body: 'tall', skin: 's7', aid: 'wheelchair' });
  });

  it('neither give nor take a headscarf or a bald head', () => {
    for (const next of rolls(DEFAULT_AVATAR)) expect(['headscarf', 'bald']).not.toContain(next.hair);
    for (const hair of ['headscarf', 'bald'] as const)
      for (const next of rolls({ ...DEFAULT_AVATAR, hair })) expect(next.hair).toBe(hair);
  });
});
