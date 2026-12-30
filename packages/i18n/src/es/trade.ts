/** Spanish texts for trades. A nod is *decir que sí*. Nobody is named as boy or girl. */
import type { trade as source } from '../en/trade.ts';
import type { Translation } from '../types.ts';

export const trade = {
  title: 'Intercambio',
  begin: 'Intercambiar',
  line: {
    answer: '{name} te muestra a\u00a0alguien.',
    look: '¿Les gusta a\u00a0los\u00a0dos?',
    nod: '{name} respondió. Mira\u00a0quién\u00a0está.',
    nodToo: '{name} ya dijo que\u00a0sí.',
    waitAnswer: '{name} está\u00a0eligiendo.',
    waitNod: '{name} todavía está\u00a0mirando.',
    grownUp: 'Ahora un adulto dice sí\u00a0o\u00a0no.',
    done: '{species} ya vive contigo.',
    cancelled: 'Esta vez no. Cada quien se quedó en\u00a0casa.',
    expired: 'El intercambio se quedó dormido. Nadie perdió nada.',
  },
  before: 'Antes',
  empty: 'La mano todavía está vacía.',
  nodded: 'Ya dijo que sí.',

  whom: '¿Con quién?',
  choose: '¿Quién puede mudarse?',
  stay: 'Tu equipo, tu compañero, tus favoritos y tu primer Brumigo siempre se quedan.',
  show: 'Mostrar a {name}',
  showIt: 'Mostrar',
  nobodyFree: 'Todos se quedan contigo.',

  light: { show: 'Mostrar', answer: 'Responder', nod: 'Dos veces sí', grownUp: 'Sí de un adulto' },
  lit: { on: 'listo', now: 'ahora', off: 'después' },
  wish: 'A {name} le gustaría {species}.',
  until: 'En la mesa hasta el {day}.',
  answer: 'Elegir un Brumigo',
  nod: 'Digo que sí',
  sign: 'Decir sí o\u00a0no',
  notThisTime: 'Esta vez no',
  honest: {
    title: '¿Les gusta a\u00a0los\u00a0dos?',
    text: '{mine} se muda con {name}. {theirs} se muda contigo: sin su nombre, y te conoce desde el principio. Tu página del álbum se\u00a0queda.',
    notYet: 'Todavía no',
  },
  changed: 'Mira, ahora hay alguien distinto en la mesa.',
  newer: 'Aquí hay alguien de un juego más nuevo. Muestra su cara después de la próxima actualización.',

  arrived: '{species} se muda contigo.',
  look: 'Ver de cerca',
  lovely: '¡Qué lindo!',

  off: 'Los intercambios están apagados.',
  offText: 'Un adulto puede cambiarlo en las reglas.',
  onlyFamily: 'Intercambias con tu familia.',
  onlyFamilyText: 'Para intercambiar con amistades de otras familias, un adulto puede permitirlo.',
  nobody: 'Primero alguien se sienta a\u00a0tu\u00a0mesa.',
  guest:
    'Los intercambios vienen con una cuenta familiar. La crea un adulto, y todo lo que encontraste se queda contigo.',

  no: {
    busy: 'Ya hay {count} ofertas en la mesa. Primero recoge una.',
    notReady: 'Ahora mismo no se puede con {name}.',
    dailyCap: '{count} intercambios bastan para un día.',
    taken: 'Ya está en otra mesa.',
    gone: 'Ya no hay nadie en esta mesa.',
  },
} as const satisfies Translation<typeof source>;
