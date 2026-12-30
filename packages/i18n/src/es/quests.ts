/** Spanish texts for the board with the quests that wait. */
import type { quests as source } from '../en/quests.ts';
import type { Translation } from '../types.ts';

export const quests = {
  waiting: 'Te esperan sin prisa.',
  forTwo: 'Para dos',
  collect: 'Recoger',
  swap: {
    label: 'Otra cosa en lugar de {quest}',
    title: '¿Mejor otra cosa?',
    text: 'Lo que ya avanzaste se queda con la misión anterior.',
    yes: 'Otra cosa',
  },
  card: '{have} de {need} botones en el cartón',
  fullCard: 'Un cartón lleno trae un regalo.',
  family: 'En familia',
  table: 'A la mesa de la cocina',
  allDone: 'Todo hecho. Las siguientes llegan con el próximo paseo.',
} as const satisfies Translation<typeof source>;
