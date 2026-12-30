/** Spanish texts for friends in other families. *Amistad*, not *amigo* or *amiga*: nobody is named as boy or girl. */
import type { friends as source } from '../en/friends.ts';
import type { Translation } from '../types.ts';

export const friends = {
  title: 'Amistades',
  card: {
    show: 'Muéstrale esto a alguien que\u00a0conoces.',
    picture: 'Tu imagen. Sus signos son {code}.',
  },
  nobody: 'Las amistades son gente conocida. Un adulto dice que sí a cada\u00a0una.',

  asks: {
    question: 'Quiere hacer amistad.\n¿Se\u00a0conocen?',
    yes: 'Sí, por favor',
    no: 'No, gracias',
    gone: 'Esta pregunta ya no está\u00a0aquí.',
  },
  waiting: 'Falta que tu adulto diga sí\u00a0o\u00a0no.',
  asked: 'Tu carta va en\u00a0camino.',
  takeBack: 'Retirarla',

  find: {
    button: 'Buscar a alguien que\u00a0conoces',
    title: 'Alguien que\u00a0conoces',
    hint: 'Pon el otro teléfono delante.',
    read: 'Lo leímos en familia',
    grownUpTypes: 'Un adulto puede escribir el\u00a0código',
    field: 'Los ocho signos',
    short: 'Un código tiene ocho signos: letras y\u00a0números.',
    send: 'Enviar la carta',
    code: 'Nadie tiene este código. Mira la imagen otra\u00a0vez.',
    own: 'Esa es tu propia imagen. Pon el otro teléfono\u00a0delante.',
    stranger: 'Esa imagen es de otra cosa. La correcta está en esta página del otro\u00a0teléfono.',
    familyKey:
      'Esa sirve para unirse a una familia. La imagen de las amistades está en esta página del otro\u00a0teléfono.',
    open: 'Ya hay {count} cartas en camino. Deja que llegue una, o retira\u00a0una.',
    full: 'Tu mesa está llena: {count} amistades.',
  },
  sent: {
    both: 'Ahora falta el sí de un adulto en cada\u00a0lado.',
    other: 'Ahora falta la respuesta del otro\u00a0lado.',
    made: '{name} ya se sienta a\u00a0tu\u00a0mesa.',
    already: 'Ya tienes amistad con {name}.',
    relative: '{name} ya es de tu\u00a0familia.',
    lovely: '¡Qué lindo!',
  },

  friend: {
    gift: 'Mandar un regalo',
    end: 'Terminar la amistad',
    ask: '¿Terminar la amistad con {name}?',
    text: 'Nadie recibe un mensaje. Pueden empezar otra vez cuando las dos partes\u00a0quieran.',
    yes: 'Terminar',
    no: 'Seguir igual',
    ended: 'La amistad terminó.',
  },

  child: {
    title: 'Amistades de {name}',
    text: 'Puedes terminar cada una de estas amistades en cualquier momento, tan fácil como dijiste que\u00a0sí.',
    nobody: '{name} todavía no tiene amistades en otras\u00a0familias.',
    waits: 'Falta tu sí o\u00a0tu\u00a0no.',
    asks: 'Quiere hacer amistad. {kid} todavía no\u00a0responde.',
    asked: '{kid} quiere hacer amistad. Del otro lado todavía nadie\u00a0responde.',
    answer: 'Responder',
    end: 'Terminar',
    no: 'Decir que no',
    ask: '¿Terminar la amistad entre {kid} y {name}?',
  },

  guest:
    'Las amistades y los regalos vienen con una cuenta familiar. La crea un adulto, y\u00a0no\u00a0pierdes\u00a0nada.',
  letter: 'A nuestra carta',
} as const satisfies Translation<typeof source>;
