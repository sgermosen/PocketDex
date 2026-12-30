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
    done: '{species} ya vive\u00a0contigo.',
    cancelled: 'Esta vez no. Cada quien se quedó en\u00a0casa.',
    expired: 'El intercambio se quedó dormido. Nadie perdió\u00a0nada.',
  },
  before: 'Antes',
  empty: 'La mano todavía está vacía.',
  nodded: 'Ya dijo que sí.',

  whom: '¿Con quién?',
  choose: '¿Quién se\u00a0muda?',
  stay: 'Tu equipo, tu compañero, tus favoritos y tu primer Brumigo siempre se\u00a0quedan.',
  show: 'Mostrar a {name}',
  showIt: 'Mostrar',
  nobodyFree: 'Todos se quedan\u00a0contigo.',

  light: { show: 'Mostrar', answer: 'Responder', nod: 'Dos veces\u00a0sí', grownUp: 'Sí de un adulto' },
  lit: { on: 'listo', now: 'ahora', off: 'después' },
  levelWithYou: 'Nivel {level} contigo',
  wish: 'A {name} le gustaría {species}.',
  until: 'En la mesa hasta el {day}.',
  answer: 'Elegir un Brumigo',
  nod: 'Digo que sí',
  sign: 'Decir sí o\u00a0no',
  notThisTime: 'Esta vez no',
  honest: {
    title: '¿Les gusta a\u00a0los\u00a0dos?',
    text: '{mine} se muda con {name}. {theirs} se muda contigo: sin su nombre, y empieza a conocerte desde cero. Tu página del álbum se\u00a0queda.',
    less: '{mine} se muda con {name}. {theirs} se muda contigo sin su nombre. Llega con el nivel {level} y empieza a conocerte desde cero. Tu página del álbum se\u00a0queda.',
    lessThere:
      '{mine} se muda con {name} y allí empieza en el nivel {level}. {theirs} se muda contigo: sin su nombre, y empieza a conocerte desde cero. Tu página del álbum se\u00a0queda.',
    notYet: 'Todavía no',
  },
  changed: 'Mira, ahora hay alguien distinto en\u00a0la\u00a0mesa.',
  newer: 'Aquí hay alguien de un juego más nuevo. Muestra su cara después de la próxima actualización.',

  arrived: '{species} se muda\u00a0contigo.',
  look: 'Ver de cerca',
  lovely: '¡Qué lindo!',

  off: 'Los intercambios están\u00a0apagados.',
  offText: 'Un adulto puede cambiarlo en\u00a0las\u00a0reglas.',
  onlyFamily: 'Intercambias con tu\u00a0familia.',
  onlyFamilyText: 'Para intercambiar con amistades de otras familias, un adulto puede\u00a0permitirlo.',
  nobody: 'Primero alguien se sienta a\u00a0tu\u00a0mesa.',
  guest: 'Los intercambios vienen con una cuenta familiar. La crea un adulto, y no pierdes\u00a0nada.',

  no: {
    busy: 'Ya hay {count} ofertas en la mesa. Primero recoge\u00a0una.',
    notReady: 'Ahora mismo no se puede con {name}.',
    dailyCap: '{count} intercambios bastan para un\u00a0día.',
    taken: 'Ya está en otra\u00a0mesa.',
    gone: 'Ya no hay nadie en esta\u00a0mesa.',
  },
} as const satisfies Translation<typeof source>;
