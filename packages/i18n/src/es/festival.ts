/** Spanish texts for the poster of a festival. */
import type { festival as source } from '../en/festival.ts';
import type { Translation } from '../types.ts';

export const festival = {
  dates: 'Del {from}\nal {to}',
  day: 'El {date}',
  yearly: 'Vuelve cada año',
  begins: 'Empieza el\n{date}',
  listen: 'Leer en voz alta',
  present: 'Te espera un regalo.',
  gate: {
    somebody: 'Alguien espera al final del camino',
    path: '{name} espera al final del camino',
    waiting: '{name} te espera en el próximo paseo',
    been: 'A {name} le encantó verte',
  },
  guests: 'Vienen por el festival',
  bonus: {
    buttons: 'Más botones estos días',
    thread: 'Más hilo estos días',
    light: 'Más Luz al caminar estos días',
    hearts: 'Los corazones crecen más estos días',
    xp: 'Los Guardafaroles aprenden más estos días',
  },
  allDone: 'Todo hecho. El festival sigue, y los Brumigos también.',
  memory: 'Con un {lantern}, alguien de un festival viene en cualquier época del año',
} as const satisfies Translation<typeof source>;
