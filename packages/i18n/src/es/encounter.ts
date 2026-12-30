/** Spanish texts for meeting a Brumigo: feeling, charms, ribbon, true colours. */
import type { encounter as source } from '../en/encounter.ts';
import type { Translation } from '../types.ts';

export const encounter = {
  meet: {
    somebody: 'Ahí adentro hay alguien.',
  },

  feel: {
    ask: '¿Cómo se siente?',
    askAloud: '¿Cómo se siente? ¿{first}, {second} o {third}?',
    how: 'Pregunta: ¿en qué lo notas?',
    found: '¡Sí! {mood}.',
  },
  hint: {
    grumpy: 'Mira: pum, pum, pum. Y ahora dice que no con la cabeza.',
    gloomy: 'Escucha, qué suspiro tan largo. Y tiene la cabeza gacha.',
    shy: 'Mira para otro lado. Luego te espía. Y otra vez mira para otro lado.',
    scared: 'Qué ojos tan grandes. Y mira, está temblando.',
    silly: 'Se mueve como gelatina y hace caras chistosas.',
    jumpy: '¿Puede quedarse quieto? No, ni un segundito.',
    curious: 'Se inclina para acá, se inclina para allá. ¿Qué estará buscando?',
    sleepy: 'La cabeza le baja, y le baja, y... ¡uy! Arriba otra vez.',
  },

  soothe: {
    ask: '¿Qué necesita?',
    next: '¿Qué más necesita?',
    round: 'Farol {round} de {rounds}',
    help: 'Una pista',
    treats: '¿Con una golosina?',
    treat: '{name}, tienes {count}',
    favourite: '¡Su golosina favorita!',
  },

  ribbon: {
    draw: 'Dibuja sobre la luz.',
    more: 'Sigue desde la luz.',
    again: 'Qué lindo. Otra vez, despacito.',
    nearly: 'Ya casi. Despacito, sobre la luz.',
    duet: 'Una luz para cada quien.',
    half: 'Y ahora, la otra mitad.',
    hold: 'Mantén presionado el botón. El lazo se dibuja solo.',
    holdDuet: 'Un botón para cada quien.',
    glass: 'Lazo: {shape}. Dibuja sobre la luz.',
    button: {
      together: 'Dibujar entre dos',
      alone: 'Por mi cuenta',
      hold: 'Presiona',
      itself: 'Que se dibuje solo',
    },
  },

  card: {
    newPage: 'Página nueva en tu álbum',
    again: '¡Qué gusto verte otra vez!',
    together: 'Dibujado entre dos',
    talked: 'Ya lo hablamos',
    heard: '{name} lo escuchó todo.',
    goOn: 'Seguimos',
  },

  walk: {
    far: 'Necesita dar una vueltita. {distance}, y ahí te espera.',
    here: 'Necesita un momentito. Te espera aquí mismo.',
  },

  leave: {
    later: 'Más tarde',
    ask: '¿Quieres que te espere aquí?',
    yes: 'Sí, ahora vuelvo',
    no: 'Me quedo',
  },
} as const satisfies Translation<typeof source>;
