/** Short mails about the account itself, in plain text. The templates with buttons are in src/mail. */
import brand from '../../../../brand.json' with { type: 'json' };
import type { Mail } from '../adapters.ts';
import { mailLanguage } from '../mail/texts.ts';

export interface Reader {
  to: string;
  locale: string;
}

interface Letter {
  subject: string;
  body: string[];
}
type Words<D> = Record<'en' | 'es', (d: D) => Letter>;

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

const date = (at: number, language: string): string =>
  new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(at);

function letter<D>(words: Words<D>): (reader: Reader, d: D) => Mail {
  return ({ to, locale }, d) => {
    const language = mailLanguage(locale);
    const { subject, body } = words[language](d);
    const { hello, questions, from } = GOODBYE[language];
    return { to, subject, text: `${[hello, ...body, questions, from].join('\n\n')}\n` };
  };
}

/** Nobody of the family has used the app for eleven months. */
export const inactivityMail = letter<{ deleteAfter: number }>({
  en: ({ deleteAfter }) => ({
    subject: `Shall we keep your ${brand.game} family?`,
    body: [
      'Nobody of your family has opened the game for a long time. That is perfectly fine.',
      `We do not keep data that nobody needs, so we will delete your family account on ${date(deleteAfter, 'en')}: profiles, creatures, albums and this address.`,
      'If you would like to keep everything, open the game once before that day. If not, there is nothing to do.',
    ],
  }),
  es: ({ deleteAfter }) => ({
    subject: `¿Guardamos tu familia de ${brand.game}?`,
    body: [
      'Hace mucho que nadie de tu familia abre el juego. No pasa nada.',
      `No guardamos datos que nadie necesita, así que borraremos tu cuenta familiar el ${date(deleteAfter, 'es')}: perfiles, criaturas, álbumes y esta dirección.`,
      'Si quieres conservarlo todo, abre el juego una vez antes de ese día. Si no, no tienes que hacer nada.',
    ],
  }),
});

/** One of two grown-ups leaves. The family stays. */
export const leavingMail = letter<{ deleteAfter: number }>({
  en: ({ deleteAfter }) => ({
    subject: `Your access will be deleted on ${date(deleteAfter, 'en')}`,
    body: [
      'You asked us to delete your own access: your profile, your creatures, your album and this email address.',
      'The other members of your family keep everything.',
      `We will do that on ${date(deleteAfter, 'en')}. Until then you can log in and choose "Keep my account". This was not you? Then log in, keep the account and change your password.`,
    ],
  }),
  es: ({ deleteAfter }) => ({
    subject: `Tu acceso se borrará el ${date(deleteAfter, 'es')}`,
    body: [
      'Nos has pedido borrar tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección de correo.',
      'Las demás personas de tu familia lo conservan todo.',
      `Lo haremos el ${date(deleteAfter, 'es')}. Hasta entonces puedes entrar y elegir «Conservar mi cuenta». ¿No has sido tú? Entonces entra, conserva la cuenta y cambia tu contraseña.`,
    ],
  }),
});

/** The day has come and nothing is left. `family`: the last grown-up has left, otherwise the others play on. */
export const goneMail = letter<{ family: boolean }>({
  en: ({ family }) => ({
    subject: family ? 'Everything is deleted' : 'Your access is deleted',
    body: [
      ...(family
        ? ['We have deleted your family account today: profiles, creatures, albums and this address.']
        : [
            'We have deleted your own access today: your profile, your creatures, your album and this address.',
            'The others in your family keep everything.',
          ]),
      'The encrypted safety copies forget it within 14 days. Bills stay as long as the tax law wants, without any link to you.',
      'You are welcome at any time.',
    ],
  }),
  es: ({ family }) => ({
    subject: family ? 'Todo está borrado' : 'Tu acceso está borrado',
    body: [
      ...(family
        ? ['Hoy hemos borrado tu cuenta familiar: perfiles, criaturas, álbumes y esta dirección.']
        : [
            'Hoy hemos borrado tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección.',
            'Las demás personas de tu familia lo conservan todo.',
          ]),
      'Las copias de seguridad cifradas lo olvidan en un máximo de 14 días. Los recibos se quedan el tiempo que pide la ley fiscal, sin ninguna relación contigo.',
      'Puedes volver cuando quieras.',
    ],
  }),
});

/** Somebody tried to register with an address that has an account. Usually the owner, who forgot about it. */
export const knownAddressMail = letter<Record<string, never>>({
  en: () => ({
    subject: `You already have a ${brand.game} account`,
    body: [
      'Somebody, probably you, tried to make a new account with this email address. There already is one, so nothing has changed.',
      'Just log in. If you do not remember your password, choose "Forgot password" in the game.',
      'This was not you? Then you do not have to do anything.',
    ],
  }),
  es: () => ({
    subject: `Ya tienes una cuenta de ${brand.game}`,
    body: [
      'Alguien, seguramente tú, ha intentado crear una cuenta nueva con esta dirección de correo. Ya existe una, así que no ha cambiado nada.',
      'Entra con ella. Si no recuerdas tu contraseña, elige «Olvidé mi contraseña» en el juego.',
      '¿No has sido tú? Entonces no tienes que hacer nada.',
    ],
  }),
});
