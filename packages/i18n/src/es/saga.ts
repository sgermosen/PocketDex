/** Spanish texts for the globe shelf, the path of stages and the postcard of a stage. */
import type { saga as source } from '../en/saga.ts';
import type { Translation } from '../types.ts';

export const saga = {
  shelf: 'Todos los globos',
  asleep: {
    label: '{globe}, todavía duerme',
    text: '{globe} todavía duerme. Despierta cuando {before} vuelva a brillar.',
    alone: '{globe} todavía duerme.',
  },
  shines: '{globe}, vuelve a brillar',
  step: {
    travel: 'Ir a {globe}',
    story: 'Escuchar el cuento',
    onward: 'Seguimos',
    onwardTo: 'Seguimos: {stage}',
  },
  stop: {
    here: 'Estamos aquí',
    near: 'Viene después',
    present: 'Aquí espera un regalo',
    story: 'Hay algo nuevo que escuchar',
  },
  mist: 'El camino sigue en la Bruma.',
  card: {
    rewards: 'Para ti',
    present: 'Por tres estrellas',
    presentOpen: 'Abrir el regalo',
    first: 'Primero',
    firstTo: 'Primero: {stage}',
    cheerOff: 'Al Duelo de Ánimos',
    together: 'Animar en familia',
    waits: '{name} te espera en el próximo paseo.',
  },
  key: {
    use: 'Usar una Llave del farol',
    title: '¿Abrimos esta puerta con una Llave del farol?',
    text: 'La puerta se abre como si hubieras caminado. Esos metros no cuentan en ningún otro lugar.',
    yes: 'Abrir la puerta',
  },
} as const satisfies Translation<typeof source>;
