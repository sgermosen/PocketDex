/** Spanish texts for friends in other families. *Amistad*, not *amigo* or *amiga*: nobody is named as boy or girl. */
import type { friends as source } from '../en/friends.ts';
import type { Translation } from '../types.ts';

export const friends = {
  title: 'Amistades',
  yours: 'Tus amistades',
  card: {
    show: 'Muéstrale esto a alguien que conoces.',
    picture: 'Tu imagen. Sus signos son {code}.',
  },
  nobody: 'Las amistades son gente conocida. Un adulto dice que sí a cada una.',

  asks: {
    question: '¿Se conocen?',
    yes: 'Sí, por favor',
    no: 'No, gracias',
  },
  waiting: 'Falta que tu adulto diga sí o no.',
  asked: 'Tu carta va en camino.',
  takeBack: 'Retirarla',

  find: {
    button: 'Buscar a alguien que conoces',
    title: 'Alguien que conoces',
    hint: 'Pon el otro teléfono delante.',
    read: 'Lo leímos en familia',
    grownUpTypes: 'Un adulto puede escribir el código',
    field: 'Los ocho signos',
    short: 'Un código tiene ocho signos: letras y números.',
    look: 'Enviar la carta',
    code: 'Nadie tiene este código. Mira la imagen otra vez.',
    own: 'Esa es tu propia imagen. Pon el otro teléfono delante.',
    stranger: 'Esa imagen es de otra cosa. La correcta está en esta página del otro teléfono.',
    familyKey: 'Esa sirve para unirse a una familia. La imagen de las amistades está en esta página del otro teléfono.',
    open: 'Ya hay {count} cartas en camino. Deja que llegue una, o retira una.',
    full: 'Tu mesa está llena: {count} amistades.',
    relative: '{name} ya es de tu familia.',
    already: 'Ya tienes amistad con {name}.',
  },
  sent: {
    both: 'Ahora falta el sí de un adulto en cada lado.',
    other: 'Ahora falta la respuesta del otro lado.',
    made: '{name} ya se sienta a tu mesa.',
    lovely: '¡Qué lindo!',
    saidYes: '{who}: sí',
    decides: '{who}: todavía no',
    me: 'Tú',
    myGrownUp: 'Tu adulto',
    theirGrownUp: 'Un adulto del otro lado',
  },

  friend: {
    gift: 'Mandar un regalo',
    end: 'Terminar la amistad',
    ask: '¿Terminar la amistad con {name}?',
    text: 'Nadie recibe un mensaje. Pueden empezar otra vez cuando las dos partes quieran.',
    yes: 'Terminar',
    no: 'Seguir igual',
    ended: 'La amistad terminó.',
  },

  child: {
    title: 'Amistades de {name}',
    text: 'Puedes terminar cada una de estas amistades en cualquier momento, tan fácil como dijiste que sí.',
    nobody: '{name} todavía no tiene amistades en otras familias.',
    waits: 'Espera tu respuesta.',
    asks: 'Quiere hacer amistad.',
    answer: 'Responder',
    end: 'Terminar',
    ask: '¿Terminar la amistad entre {kid} y {name}?',
  },

  guest:
    'Las amistades y los regalos vienen con una cuenta familiar. La crea un adulto, y todo lo que encontraste se queda contigo.',
  letter: 'A nuestra carta',
} as const satisfies Translation<typeof source>;
