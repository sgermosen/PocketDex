/** Spanish texts for the page of one friend and for its Glow-Up. A Brumigo has no "él" or "ella" of its own: names stand without an article. */
import type { creature as source } from '../en/creature.ts';
import type { Translation } from '../types.ts';

export const creature = {
  hearts: '{have} de {need} corazones',
  next: 'En quién se puede convertir',
  trick: 'Su truco: {name}',
  right: 'Así, tal cual, es perfecto',

  buddy: {
    make: 'Llevarlo como compañero',
    stop: 'Es tu compañero. Dejar que se quede en casa',
    on: '{name} te acompaña en tus paseos.',
    off: '{name} se queda en casa jugando.',
    tip: 'Tu compañero camina a tu lado, y caminar juntos le llena los corazones.',
  },
  team: {
    join: 'Ponerlo en tu equipo',
    leave: 'Está en tu equipo. Dejar que descanse',
    on: '{name} está en tu equipo para el próximo Duelo de Ánimos.',
    off: '{name} descansa un rato.',
    full: '¿Quién descansa?',
    fullText: 'En un equipo caben tres. Toca a quien se sienta un rato, y {name} ocupa su lugar.',
    swap: '{name} descansa',
  },

  treats: {
    title: '¿Algo rico?',
    plate: '{name}, tienes {count}',
    favourite: '{name}, tienes {count}. Es lo que más le gusta',
    eaten: 'Hoy comió {have} de {need} golosinas',
    full: 'Pancita llena, corazón contento.',
    allHearts: 'Sus cinco corazones están llenos. Una golosina siempre le encanta.',
    none: 'No hay golosinas en tu bolsa. Los pozos de los deseos suelen regalar algunas.',
  },

  level: {
    up: 'Al nivel {level}',
    keeper: 'Seguirá creciendo cuando tu Guardafarol llegue al nivel {level}.',
    thread: 'Faltan {thread} de hilo. Cada Brumigo al que ayudas trae un poco.',
    buttons: {
      one: 'Falta {count} botón. Cada Brumigo al que ayudas trae algunos.',
      other: 'Faltan {count} botones. Cada Brumigo al que ayudas trae algunos.',
    },
    both: 'Faltan {thread} de hilo y {buttons} botones. Cada Brumigo al que ayudas trae un poco.',
    most: 'Ya no puede brillar más.',
  },

  glow: {
    go: '¡Gran Brillo!',
    surprise: 'Alguien a quien vas a conocer un día',
    rightText: 'Algunos Brumigos no cambian nunca. A este le gusta ser así.',
    step: {
      hearts: { one: '{count} corazón', other: '{count} corazones' },
      day: 'Con luz de día',
      night: 'Al anochecer',
      together: 'Entre dos',
      walked1km: '{distance} lado a lado',
    },
    how: {
      hearts: 'Se llenan con golosinas y paseando como compañero.',
      thread: 'Cada Brumigo al que ayudas trae un poco.',
      item: 'A veces se esconde en los pozos de los deseos.',
      day: 'Desde temprano hasta las cinco de la tarde.',
      night: 'Desde las cinco de la tarde. En casa también se puede.',
      together: 'Dos pulgares: el tuyo y el de alguien que quieres.',
      walked1km: 'Cuenta mientras es tu compañero.',
    },
    there: 'Ya está',
  },

  more: {
    title: 'Más sobre {name}',
    name: 'Su nombre',
    favourite: 'Muy cerca de mi corazón',
    favouriteText: 'Se queda contigo y nunca se muda.',
    photo: 'Tomar una foto',
    page: 'Su página del álbum',
    home: 'Mandarlo a casa',
    homeText: 'Al jardín de los recuerdos',
    stays: {
      favourite: 'Está muy cerca de tu corazón: se queda.',
      buddy: 'Tu compañero se queda contigo.',
      team: 'Está en tu equipo: se queda.',
      last: 'Alguien tiene que quedarse contigo.',
    },
    ask: '¿Mandar a {name} a casa?',
    askText:
      '{name} se muda al jardín de los recuerdos, con una maleta llena de buenos momentos. Su página del álbum se queda para siempre. Recibes {count} de hilo.',
    gone: '{name} se mudó al jardín de los recuerdos.',
  },

  naming: {
    title: '¿Cómo se llama?',
    own: 'Su propio nombre',
    dice: 'Sorpréndeme',
    keep: 'Así se llama',
    done: '¡Hola, {name}!',
  },
  names:
    'Galleta, Canela, Pecas, Trufa, Botón, Pelusa, Caramelo, Copito, Burbuja, Garbanzo, Lenteja, Aceituna, Vainilla, Turrón, Almendra, Avellana, Rosquilla, Mantequilla, Miguita, Trébol, Romero, Tomillo, Amapola, Girasol, Musgo, Perejil, Calabaza, Grillo, Lucero, Cometa, Nube, Charquito, Candil, Canica, Cascabel, Tamborín, Peluche, Borlita, Rulo, Remolino, Bigotes, Ricitos, Cosquillas, Zumbido, Capitán Siesta, Doña Pantufla, Don Ronquido, Doctor Sopa',

  glowUp: {
    ready: '¿Empezamos, {name}?',
    two: 'Dos pulgares: el tuyo y el de alguien que quieres.',
    one: 'Ya hay un pulgar. ¡Ahora el otro!',
    both: 'Así, sin soltar...',
    thumb: { big: 'Un pulgar', small: 'Y otro más' },
    hello: '¡Hola, {name}!',
    newPage: 'Una página nueva',
  },

  gone: {
    title: 'Ahora vive en otro lugar',
    text: 'Vamos a ver quién está en el jardín.',
  },
} as const satisfies Translation<typeof source>;
