/** Spanish texts for the sticker album and the page of one Brumigo. */
import type { album as source } from '../en/album.ts';
import type { Translation } from '../types.ts';

export const album = {
  friends: { one: '{count} Brumigo vive aquí', other: '{count} Brumigos viven aquí' },
  nobody: 'Aquí caben todos tus amigos',
  bookmarks: 'Marcapáginas',
  festivals: 'Festivales',
  someFestival: 'Amigos de un festival',
  dates: 'Del {from} al {to}',
  page: 'Página {page} de {pages}',
  turn: { back: 'Página anterior', next: 'Página siguiente' },
  asleep: {
    label: '{globe}, todavía duerme',
    text: '{globe} despierta cuando {before} vuelva a brillar.',
    alone: '{globe} todavía duerme.',
  },
  sticker: { misted: 'Alguien en la Bruma. {clue}', shape: 'Aquí todavía no vive nadie. {clue}' },
  loading: 'Los colores vienen en camino',
  postman: 'El cartero duerme. Los colores llegan más tarde.',

  clue: {
    guardian: 'Cuida {globe}. El viaje lleva hasta allá.',
    legendAsleep: 'Cuando {globe} vuelva a brillar, saldrá al borde del globo.',
    legendAwake: 'A veces pasea por el borde de {globe}.',
    festivalLegend: 'Espera al final del camino. Festival: {festival}.',
    festival: '{festival}, del {from} al {to}. Vuelve cada año.',
    festivalOnce: '{festival}, del {from} al {to}.',
    someFestival: 'Llega con un festival.',
    grows: '{name} puede crecer hasta ser así.',
    present: 'Un regalo del viaje.',
    ring: {
      porch: 'Le gusta estar cerca del porche.',
      meadow: 'Le gusta la pradera, a un ratito de casa.',
      edge: 'Se siente en casa al borde del globo.',
    },
    daypart: {
      dawn: 'Su hora favorita es la mañana temprano.',
      day: 'Lo que más le gusta es salir en pleno día.',
      dusk: 'Su luz favorita es la del atardecer.',
      night: 'Le encanta la oscuridad. A veces también anda de día.',
    },
  },

  species: {
    who: '¿Quién será?',
    number: 'N.º {number}',
    listen: 'Leer en voz alta',
    before: 'Antes',
    today: 'Hoy',
    softSpots: 'Sus debilidades',
    ownSpot: 'Esta solo la tiene {name}',
    treat: 'Golosina favorita',
    home: 'Dónde le gusta estar',
    clue: 'Una pista',
    family: 'Su familia',
    somebody: 'Alguien que conocerás algún día',
    shimmer: 'Colores que brillan',
    own: 'Vive contigo',
    talk: 'Para contarnos',
    talked: 'Ya lo hablamos',
    after: 'Ya lo hablaron',
  },
  unknown: {
    title: 'Esta página todavía no está en nuestro álbum',
    text: 'Llega con la próxima versión de Mirabrilla.',
    back: 'Volver al álbum',
  },
} as const satisfies Translation<typeof source>;
