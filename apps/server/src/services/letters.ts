/** Short mails about the account itself, in plain text. The templates with buttons are in src/mail. */

import type { PauseReason } from '@game/core';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Mail } from '../adapters.ts';
import { mailDay, mailLanguage } from '../mail/texts.ts';
import { PROOF_YEARS } from './consent-proofs.ts';

export interface Reader {
  to: string;
  locale: string;
  /** Minutes to add to UTC, for the days that a letter names. */
  tz: number;
}
/** Out of `accounts.account()`. */
export const readerOf = ({ email, locale, tz }: { email: string; locale: string; tz: number }): Reader => ({
  to: email,
  locale,
  tz,
});

/**
 * For a WHERE that chooses who reads something about the family, `player` is the name of the table there: nobody whom we have
 * paused because a letter could put somebody in danger.
 */
export const mayHear = (player: string): string => `${player}.paused_why IS DISTINCT FROM 'danger'`;

interface Letter {
  subject: string;
  body: string[];
}
type Words<D> = Record<'en' | 'es', (d: D, day: (at: number) => string) => Letter>;

const GOODBYE = {
  en: {
    hello: 'Hello!',
    questions: `Questions? Just write to ${brand.supportEmail}.`,
    from: `The people behind ${brand.game}`,
  },
  es: {
    hello: '¡Hola!',
    questions: `¿Preguntas? Escríbenos a ${brand.supportEmail}.`,
    from: `El equipo de ${brand.game}`,
  },
};

function letter<D>(words: Words<D>): (reader: Reader, d: D) => Mail {
  return (reader, d) => {
    const language = mailLanguage(reader.locale);
    const { subject, body } = words[language](d, (at) => mailDay(at, reader));
    const { hello, questions, from } = GOODBYE[language];
    return { to: reader.to, subject, text: `${[hello, ...body, questions, from].join('\n\n')}\n` };
  };
}

/** Nobody of the family has used the app for eleven months. */
export const inactivityMail = letter<{ deleteAfter: number }>({
  en: ({ deleteAfter }, day) => ({
    subject: `Shall we keep your ${brand.game} family?`,
    body: [
      'Nobody of your family has opened the game for a long time. That is perfectly fine.',
      `We do not keep data that nobody needs, so we will delete your family account on ${day(deleteAfter)}: profiles, creatures, albums and this address.`,
      'If you would like to keep everything, open the game once before that day. If not, there is nothing to do.',
    ],
  }),
  es: ({ deleteAfter }, day) => ({
    subject: `¿Guardamos tu familia de ${brand.game}?`,
    body: [
      'Hace mucho que nadie de tu familia abre el juego. No pasa nada.',
      `No guardamos datos que nadie necesita, así que borraremos tu cuenta familiar el ${day(deleteAfter)}: perfiles, criaturas, álbumes y esta dirección.`,
      'Si quieres conservarlo todo, abre el juego una vez antes de ese día. Si no, no tienes que hacer nada.',
    ],
  }),
});

/** One of two grown-ups leaves. The family stays. */
export const leavingMail = letter<{ deleteAfter: number }>({
  en: ({ deleteAfter }, day) => ({
    subject: `Your access will be deleted on ${day(deleteAfter)}`,
    body: [
      'You asked us to delete your own access: your profile, your creatures, your album and this email address.',
      'The other members of your family keep everything, the profiles of children as well. You want those to be deleted, too? Then do it in the game before that day, or write to us.',
      `We will do that on ${day(deleteAfter)}. Until then you can log in and choose "Keep my account". This was not you? Then log in, keep the account and change your password.`,
    ],
  }),
  es: ({ deleteAfter }, day) => ({
    subject: `Tu acceso se borrará el ${day(deleteAfter)}`,
    body: [
      'Nos pediste borrar tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección de correo.',
      'Las demás personas de tu familia lo conservan todo, también los perfiles de los menores. ¿Quieres que esos perfiles se borren también? Entonces bórralos en el juego antes de ese día, o escríbenos.',
      `Lo haremos el ${day(deleteAfter)}. Hasta entonces puedes entrar y elegir “Conservar mi cuenta”. ¿No fuiste tú? Entonces entra, conserva la cuenta y cambia tu contraseña.`,
    ],
  }),
});

/**
 * The day has come and nothing is left. `family`: the last grown-up has left. `othersStay`: somebody plays on for sure.
 * Neither of them when two leave together and this one goes first, or when we may still forget the other one.
 * `proofs`: this is the last letter to this address, so it also says what we still know of it.
 */
export const goneMail = letter<{ family: boolean; othersStay: boolean; proofs: boolean }>({
  en: ({ family, othersStay, proofs }) => ({
    subject: family ? 'Everything is deleted' : 'Your access is deleted',
    body: [
      ...(family
        ? ['We have deleted your family account today: profiles, creatures, albums and this address.']
        : ['We have deleted your own access today: your profile, your creatures, your album and this address.']),
      ...(othersStay ? ['The others in your family keep everything.'] : []),
      'The encrypted safety copies forget it within 14 days. Bills stay as long as the tax law wants, without any link to you.',
      ...(proofs
        ? [
            `For ${PROOF_YEARS} years we also keep the proof of a yes for a child: which text, the two days, and a code in place of this address.`,
          ]
        : []),
      'You are welcome at any time.',
    ],
  }),
  es: ({ family, othersStay, proofs }) => ({
    subject: family ? 'Todo está borrado' : 'Tu acceso está borrado',
    body: [
      ...(family
        ? ['Hoy borramos tu cuenta familiar: perfiles, criaturas, álbumes y esta dirección.']
        : ['Hoy borramos tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección.']),
      ...(othersStay ? ['Las demás personas de tu familia lo conservan todo.'] : []),
      'Las copias de seguridad cifradas lo olvidan en un máximo de 14 días. Los recibos se quedan el tiempo que pide la ley fiscal, sin ninguna relación contigo.',
      ...(proofs
        ? [
            `Además guardamos durante ${PROOF_YEARS} años la prueba de un sí para un menor: qué texto, los dos días y un código en lugar de esta dirección.`,
          ]
        : []),
      'Puedes volver cuando quieras.',
    ],
  }),
});

/**
 * Somebody has come in with an invitation. It is made in a minute, also by somebody who has only borrowed a phone, so the
 * other grown-ups hear of it where that phone cannot hide it.
 */
export const joinedMail = letter<{ name: string; at: number }>({
  en: ({ name, at }, day) => ({
    subject: `One more grown-up in your ${brand.game} family`,
    body: [
      `On ${day(at)} ${name} joined your family, with a code that was made on the phone of one of its grown-ups.`,
      'Every grown-up of a family sees how far and how long the children play, and can change their rules.',
      'You know who it is? Then you do not have to do anything. None of you has invited anybody? Write to us, and a person looks at it with you.',
    ],
  }),
  es: ({ name, at }, day) => ({
    subject: `Un adulto más en tu familia de ${brand.game}`,
    body: [
      `El ${day(at)}, ${name} entró en tu familia con un código hecho en el teléfono de un adulto de la familia.`,
      'Cada adulto de una familia ve cuánto y por cuánto tiempo juegan los menores, y puede cambiar sus reglas.',
      '¿Sabes quién es? Entonces no tienes que hacer nada. ¿Nadie de ustedes ha invitado a nadie? Escríbenos, y una persona lo mira con ustedes.',
    ],
  }),
});

/**
 * For whoever has come in with an invitation, as soon as the address is confirmed. Anybody can type the address of somebody
 * else into it, and a stranger would then decide about the children whom the owner of the address adds.
 */
export const invitedMail = letter<{ others: readonly string[] }>({
  en: ({ others }) => ({
    subject: `You are part of a ${brand.game} family now`,
    body: [
      `Your account was made with an invitation. So you are in a family that was there before you, together with ${others.join(', ')}.`,
      'Every grown-up of a family sees how far and how long all its children play, can change their rules and can open their game on another phone. That is so for a child that you add, too.',
      'Is it your family? Then you do not have to do anything. You do not know who that is? Then do not add a child, and answer this letter. A person helps you.',
    ],
  }),
  es: ({ others }) => ({
    subject: `Ahora eres parte de una familia de ${brand.game}`,
    body: [
      `Tu cuenta se creó con una invitación. Por eso estás en una familia que ya existía, junto con ${others.join(', ')}.`,
      'Cada adulto de una familia ve cuánto y por cuánto tiempo juegan todos sus menores, puede cambiar sus reglas y puede abrir su juego en otro teléfono. También es así con un menor que añadas tú.',
      '¿Es tu familia? Entonces no tienes que hacer nada. ¿No sabes quién es? Entonces no añadas a ningún menor y contesta a esta carta. Una persona te ayudará.',
    ],
  }),
});

/**
 * Somebody tried to register with an address that has an account. Usually the owner, who forgot about it. Or whose address was
 * used for an invitation by a stranger: so `others` says who is in that family as well.
 */
export const knownAddressMail = letter<{ others?: readonly string[] }>({
  en: ({ others = [] }) => ({
    subject: `You already have a ${brand.game} account`,
    body: [
      'Somebody, probably you, tried to make a new account with this email address. There already is one, so nothing has changed.',
      ...(others.length
        ? [
            `It belongs to a family together with ${others.join(', ')}. You do not know who that is? Then do not add a child there, and answer this letter.`,
          ]
        : []),
      'Just log in. If you do not remember your password, choose "New password" in the game.',
      'This was not you? Then you do not have to do anything.',
    ],
  }),
  es: ({ others = [] }) => ({
    subject: `Ya tienes una cuenta de ${brand.game}`,
    body: [
      'Alguien, seguramente tú, intentó crear una cuenta nueva con esta dirección de correo. Ya existe una, así que no cambió nada.',
      ...(others.length
        ? [
            `Está en una familia junto con ${others.join(', ')}. ¿No sabes quién es? Entonces no añadas allí a ningún menor y contesta a esta carta.`,
          ]
        : []),
      'Entra con ella. Si no recuerdas tu contraseña, elige “Nueva contraseña” en el juego.',
      '¿No fuiste tú? Entonces no tienes que hacer nada.',
    ],
  }),
});

/** Every reason that gets a letter. For `danger` there is none, and nobody can write one by mistake. */
export type ToldReason = Exclude<PauseReason, 'danger'>;
/** Whom it is about: the reader, another grown-up of the family, a child, or everybody in the family. */
export type PausedWho = 'adult' | 'otherAdult' | 'kid' | 'family';

/** The same for one player and for a whole family. What happens to the log-in when somebody got in is in the letters below. */
const WHY: Record<'en' | 'es', Record<Exclude<ToldReason, 'takenOver'>, string>> = {
  en: {
    robot:
      'Why: it was played in a way that we only know from programs, for example for many hours without a break or faster than two thumbs can be (terms of use, section 5).',
    app: 'Why: our server got messages that our app never writes. That happens when somebody has changed the app (terms of use, section 5).',
    receipt:
      'Why: a receipt of the app store was used here that belongs to another purchase (terms of use, section 5).',
    contact:
      'Why: we have a question about a contact with another family. Until it is answered, this contact has to rest (terms of use, section 5).',
  },
  es: {
    robot:
      'El motivo: se jugó de una manera que solo conocemos de los programas automáticos, por ejemplo muchas horas sin descanso o más rápido de lo que pueden dos pulgares (condiciones de uso, punto 5).',
    app: 'El motivo: a nuestro servidor llegaron mensajes que nuestra aplicación nunca envía. Eso pasa cuando alguien modifica la aplicación (condiciones de uso, punto 5).',
    receipt: 'El motivo: aquí se usó un recibo de la tienda que es de otra compra (condiciones de uso, punto 5).',
    contact:
      'El motivo: tenemos una pregunta sobre un contacto con otra familia. Hasta que se aclare, ese contacto queda en pausa (condiciones de uso, punto 5).',
  },
};
/** The button in the game is called "New password", packages/i18n, account.login.forgot. */
const GOT_IN: Record<'en' | 'es', Record<PausedWho, (nickname: string) => string>> = {
  en: {
    adult: () =>
      'Why: it looks as if somebody else was using this account. To protect you, we have logged out its phones and those of the children in your family, and the old password does not work any more. Choose "New password" in the game to set a new one, then answer this letter. After that you connect the phones of the children again with a new code. Is there a grown-up in your family whom you do not know? Then write that, too.',
    otherAdult: (nickname) =>
      `Why: it looks as if somebody else was using this account. To protect it, we have logged out its phones and those of the children in your family, and the old password does not work any more. ${nickname} can choose a new one with "New password" in the game. You can connect the phones of the children again with a new code. Is there a grown-up in your family whom you do not know, or do you know more about it? Then please answer this letter.`,
    kid: (nickname) =>
      `Why: it looks as if somebody else was using this account. To protect you, we have logged out its phones. Please answer this letter; after that you connect the phone of ${nickname} again with a new code.`,
    family: () =>
      'Why: it looks as if somebody else was using the accounts of your family. To protect you, we have logged out all phones, and the old passwords do not work any more. Choose "New password" in the game to set a new one, then answer this letter. After that you connect the phones of the children again with a new code. Is there a grown-up in your family whom you do not know? Then write that, too.',
  },
  es: {
    adult: () =>
      'El motivo: parece que otra persona usaba esta cuenta. Para protegerte cerramos la sesión en sus teléfonos y en los de los niños de tu familia, y la contraseña antigua ya no funciona. Elige “Nueva contraseña” en el juego para poner otra y después contesta a esta carta. Luego conectas otra vez los teléfonos de los niños con un código nuevo. ¿Hay en tu familia algún adulto a quien no conoces? Cuéntanoslo también.',
    otherAdult: (nickname) =>
      `El motivo: parece que otra persona usaba esta cuenta. Para protegerla cerramos la sesión en sus teléfonos y en los de los niños de tu familia, y la contraseña antigua ya no funciona. ${nickname} puede poner otra con “Nueva contraseña” en el juego. Tú puedes conectar otra vez los teléfonos de los niños con un código nuevo. Si hay en tu familia algún adulto a quien no conoces, o si sabes algo más, contesta a esta carta, por favor.`,
    kid: (nickname) =>
      `El motivo: parece que otra persona usaba esta cuenta. Para protegerte cerramos la sesión en sus teléfonos. Contesta a esta carta, por favor; después conectas otra vez el teléfono de ${nickname} con un código nuevo.`,
    family: () =>
      'El motivo: parece que otra persona usaba las cuentas de tu familia. Para protegerte cerramos la sesión en todos los teléfonos, y las contraseñas antiguas ya no funcionan. Elige “Nueva contraseña” en el juego para poner otra y después contesta a esta carta. Luego conectas otra vez los teléfonos de los niños con un código nuevo. ¿Hay en tu familia algún adulto a quien no conoces? Cuéntanoslo también.',
  },
};
const MEANWHILE = {
  en: 'Until this is cleared up, nothing is saved on our server, and gifts, trades, friends and purchases have to wait. You can still log in, download your data and delete the account.',
  es: 'Hasta que se aclare no se guarda nada en nuestro servidor, y los regalos, los intercambios, las amistades y las compras tienen que esperar. Mientras tanto puedes entrar, descargar tus datos y borrar la cuenta.',
};
const YOUR_TURN = {
  en: 'A person has decided this, not a machine, and people can be wrong. You see it differently? Just answer this letter. Somebody looks at it again, and you get an answer within 14 days.',
  es: 'Lo decidió una persona, no una máquina, y las personas pueden equivocarse. ¿Lo ves de otra manera? Solo tienes que contestar a esta carta. Alguien lo mirará otra vez, y tendrás una respuesta en un plazo de 14 días.',
};

/**
 * Our terms promise it (section 7): a person decides, we write and say why, and there is an answer. Never a word about who
 * has told us something, about another family, a sign or a colleague, and never what the colleague has written for the log.
 * `nickname` as nameFor() gives it to this reader.
 */
export const pausedMail = letter<{
  nickname: string;
  why: ToldReason;
  who: PausedWho;
  /** Somebody else of the family is not paused. */
  othersPlay?: boolean;
}>({
  en: ({ nickname, why, who, othersPlay }) => ({
    subject:
      who === 'family' ? `We have paused your ${brand.game} family` : `We have paused the account of ${nickname}`,
    body: [
      who === 'family'
        ? 'We have paused the accounts of everybody in your family. Nothing is deleted: creatures, albums and everything that you bought are still there.'
        : `We have paused the account of ${nickname}. Nothing is deleted: creatures, album and everything that you bought are still there.${othersPlay ? ' The rest of the family plays on.' : ''}`,
      why === 'takenOver' ? GOT_IN.en[who](nickname) : WHY.en[why],
      MEANWHILE.en,
      YOUR_TURN.en,
    ],
  }),
  es: ({ nickname, why, who, othersPlay }) => ({
    subject:
      who === 'family'
        ? `Pusimos en pausa las cuentas de tu familia de ${brand.game}`
        : `Pusimos en pausa la cuenta de ${nickname}`,
    body: [
      who === 'family'
        ? 'Pusimos en pausa las cuentas de toda tu familia. No se borra nada: las criaturas, los álbumes y todo lo que compraste siguen ahí.'
        : `Pusimos en pausa la cuenta de ${nickname}. No se borra nada: las criaturas, el álbum y todo lo que compraste siguen ahí.${othersPlay ? ' El resto de la familia sigue jugando.' : ''}`,
      why === 'takenOver' ? GOT_IN.es[who](nickname) : WHY.es[why],
      MEANWHILE.es,
      YOUR_TURN.es,
    ],
  }),
});

/**
 * Only for whoever has read the first letter. Without a name it is for the whole family, and `stillPaused` names whoever has
 * a pause of the own that goes on.
 */
export const playsAgainMail = letter<{ nickname?: string; stillPaused?: readonly string[] }>({
  en: ({ nickname, stillPaused = [] }) => ({
    subject: nickname === undefined ? `Your ${brand.game} family can play again` : `${nickname} can play again`,
    body: [
      nickname === undefined
        ? 'The pause of your family is over: the accounts work as before, with everything that was there.'
        : 'The pause is over: the account works as before, with everything that was there.',
      ...stillPaused.map((name) => `Only the account of ${name} stays paused, for the reason in our other letter.`),
      'Thank you for your patience. If it was our mistake, we are sorry.',
    ],
  }),
  es: ({ nickname, stillPaused = [] }) => ({
    subject:
      nickname === undefined ? `Tu familia de ${brand.game} puede volver a jugar` : `${nickname} puede volver a jugar`,
    body: [
      nickname === undefined
        ? 'La pausa de tu familia terminó: las cuentas funcionan como antes, con todo lo que había.'
        : 'La pausa terminó: la cuenta funciona como antes, con todo lo que había.',
      ...stillPaused.map(
        (name) => `La cuenta de ${name} sigue en pausa, por el motivo que te explicamos en otra carta.`,
      ),
      'Gracias por tu paciencia. Si fue un error nuestro, lo sentimos.',
    ],
  }),
});
