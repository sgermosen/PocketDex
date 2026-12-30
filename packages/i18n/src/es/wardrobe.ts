/** Spanish texts for clothes, lanterns, ribbons, footprints and globes. */
import type { wardrobe as source } from '../en/wardrobe.ts';
import type { Translation } from '../types.ts';

export const wardrobe = {
  title: 'Ropero',
  drawers: 'Cajones',
  me: 'Yo',
  dice: 'Una sorpresa',
  undo: 'Como antes',
  photo: 'Tomar una foto',
  idle: {
    tryOn: '¡Toca algo y pruébatelo!',
    asleep: 'Te esperan por ahí. Toca algo para ver dónde.',
  },
  plate: {
    wearing: '{name}. Es lo que llevas puesto',
    using: '{name}. Va contigo',
  },
  off: '{name}: de vuelta al cajón.',
  nextWalk: 'Lo verás en tu próximo paseo.',
  waits: {
    stall: 'En el puesto de Nana',
    level: 'Desde el nivel {level} de Guardafarol',
    stage: 'Al final de “{stage}”, en {globe}',
    festival: 'Llega cada año con “{festival}”',
  },
  toStall: 'Al puesto de Nana',
} as const satisfies Translation<typeof source>;
