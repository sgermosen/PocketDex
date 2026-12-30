/** Four of the many who may play. They stand for the ages wherever somebody is asked for one, so that people find themselves again. */
import type { AgeBand, AvatarLook } from '@game/core';

export const FIGURES: Readonly<Record<AgeBand, { colour: string; look: AvatarLook }>> = {
  little: {
    colour: '#ffc93d',
    look: { body: 'small', skin: 's6', hair: 'puffs', hairColor: 'black', aid: 'none', color: '#f58fb0' },
  },
  kid: {
    colour: '#62b54d',
    look: { body: 'medium', skin: 's1', hair: 'curly', hairColor: 'ginger', aid: 'glasses', color: '#3f86d8' },
  },
  tween: {
    colour: '#3f86d8',
    look: { body: 'medium', skin: 's4', hair: 'long', hairColor: 'black', aid: 'none', color: '#27aca0' },
  },
  adult: {
    colour: '#9168d0',
    look: { body: 'tall', skin: 's2', hair: 'waves', hairColor: 'grey', aid: 'none', color: '#f2784b' },
  },
};
