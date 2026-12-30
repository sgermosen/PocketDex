/** Short mails about the account itself, in plain text. The templates with buttons are in src/mail. */
import brand from '../../../../brand.json' with { type: 'json' };
import type { Mail } from '../adapters.ts';
import { mailDay, mailLanguage } from '../mail/texts.ts';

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
      'The other members of your family keep everything.',
      `We will do that on ${day(deleteAfter)}. Until then you can log in and choose "Keep my account". This was not you? Then log in, keep the account and change your password.`,
    ],
  }),
  es: ({ deleteAfter }, day) => ({
    subject: `Tu acceso se borrará el ${day(deleteAfter)}`,
    body: [
      'Nos pediste borrar tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección de correo.',
      'Las demás personas de tu familia lo conservan todo.',
      `Lo haremos el ${day(deleteAfter)}. Hasta entonces puedes entrar y elegir “Conservar mi cuenta”. ¿No fuiste tú? Entonces entra, conserva la cuenta y cambia tu contraseña.`,
    ],
  }),
});

/**
 * The day has come and nothing is left. `family`: the last grown-up has left. `othersStay`: somebody plays on for sure.
 * Neither of them when two leave together and this one goes first, or when we may still forget the other one.
 */
export const goneMail = letter<{ family: boolean; othersStay: boolean }>({
  en: ({ family, othersStay }) => ({
    subject: family ? 'Everything is deleted' : 'Your access is deleted',
    body: [
      ...(family
        ? ['We have deleted your family account today: profiles, creatures, albums and this address.']
        : ['We have deleted your own access today: your profile, your creatures, your album and this address.']),
      ...(othersStay ? ['The others in your family keep everything.'] : []),
      'The encrypted safety copies forget it within 14 days. Bills stay as long as the tax law wants, without any link to you.',
      'You are welcome at any time.',
    ],
  }),
  es: ({ family, othersStay }) => ({
    subject: family ? 'Todo está borrado' : 'Tu acceso está borrado',
    body: [
      ...(family
        ? ['Hoy borramos tu cuenta familiar: perfiles, criaturas, álbumes y esta dirección.']
        : ['Hoy borramos tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección.']),
      ...(othersStay ? ['Las demás personas de tu familia lo conservan todo.'] : []),
      'Las copias de seguridad cifradas lo olvidan en un máximo de 14 días. Los recibos se quedan el tiempo que pide la ley fiscal, sin ninguna relación contigo.',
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

/** Somebody tried to register with an address that has an account. Usually the owner, who forgot about it. */
export const knownAddressMail = letter<Record<string, never>>({
  en: () => ({
    subject: `You already have a ${brand.game} account`,
    body: [
      'Somebody, probably you, tried to make a new account with this email address. There already is one, so nothing has changed.',
      'Just log in. If you do not remember your password, choose "New password" in the game.',
      'This was not you? Then you do not have to do anything.',
    ],
  }),
  es: () => ({
    subject: `Ya tienes una cuenta de ${brand.game}`,
    body: [
      'Alguien, seguramente tú, intentó crear una cuenta nueva con esta dirección de correo. Ya existe una, así que no cambió nada.',
      'Entra con ella. Si no recuerdas tu contraseña, elige “Nueva contraseña” en el juego.',
      '¿No fuiste tú? Entonces no tienes que hacer nada.',
    ],
  }),
});
