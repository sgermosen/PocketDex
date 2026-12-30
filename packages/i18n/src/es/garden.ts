/** Spanish texts for the garden, its dream pots and the list of everybody. */
import type { garden as source } from '../en/garden.ts';
import type { Translation } from '../types.ts';

export const garden = {
  step: {
    open: 'Abrir la maceta',
    glowUp: '¡{name} ya puede brillar!',
    plant: 'Plantar una semilla',
    care: 'Cuidar a {name}',
  },
  visit: 'Visitar a {name}',
  hearts: '{have} de 5 corazones',
  back: 'Volver al jardín',
  side: { everybody: 'Todos', shop: 'El puesto de Nana', wardrobe: 'Ropero', photo: 'Rincón de fotos' },
  pots: {
    empty: 'Maceta de sueños vacía',
    growing: 'Maceta de sueños, otros {distance}',
    ready: 'Maceta de sueños, ya se puede abrir',
  },
  pot: {
    title: 'Maceta de sueños',
    wants: 'quiere caminar {distance}',
    inside: 'Adentro duerme alguien de estos {number}.',
    named: 'Adentro duerme {name}.',
    who: 'Quién puede estar adentro',
    plant: 'Plantar',
    seeds: 'Semillas de sueño',
    none: {
      title: 'Aquí cabe un sueño',
      text: 'A veces, un pozo de los deseos esconde una semilla de sueño.',
    },
    left: 'Otros {distance}',
    counts: 'La maceta cuenta tus pasos afuera, no los del sofá.',
    ready: '¡Algo se mueve adentro!',
  },
  hatched: {
    newPage: 'Una página nueva en tu álbum',
    hello: '¡Hola, {name}!',
  },
  everybody: {
    title: 'Todos',
    sort: 'Quién va primero',
    by: { newest: 'Nuevos', name: 'A a la Z', globe: 'Globo' },
    festival: 'Festivales',
    empty: { title: 'Aquí caben todos', text: 'Quien recibe tu ayuda en un paseo se muda aquí.' },
    tie: { favourite: 'favorito', buddy: 'compañero', team: 'equipo' },
    sendHome: 'Enviar a casa',
    choose: '¿Quién se muda al jardín de los recuerdos?',
    stays: {
      favourite: '{name} es de tus favoritos y se queda contigo.',
      buddy: '{name} te acompaña y se queda contigo.',
      team: '{name} está en tu equipo y se queda contigo.',
      last: 'Alguien tiene que quedarse contigo.',
    },
    send: { one: 'Enviar {count} a casa', other: 'Enviar {count} a casa' },
    ask: { one: '¿Nos despedimos de {count} amigo?', other: '¿Nos despedimos de {count} amigos?' },
    memories: {
      one: 'Se muda al jardín de los recuerdos. Su página del álbum se queda para siempre. Recibes {thread}.',
      other:
        'Se mudan al jardín de los recuerdos. Sus páginas del álbum se quedan para siempre. Recibes {thread}.',
    },
    sent: '¡Adiós! Los buenos momentos se quedan.',
  },
} as const satisfies Translation<typeof source>;
