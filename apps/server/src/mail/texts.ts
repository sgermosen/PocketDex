/** All words of our mails. Short, warm and plain; a mail never hurries anybody and never says what somebody missed. */
import type { ApprovalKind } from '@game/core';

export type MailLanguage = 'en' | 'es';

/** What one mail says. The same parts make the plain text and the HTML version. */
export interface MailText {
  subject: string;
  title: string;
  /** Paragraphs before the button. */
  body: string[];
  button?: string;
  /** Paragraphs after the button, smaller. */
  notes: string[];
}

export interface MailWords {
  greeting: string;
  /** Below the button, for mail programs that do not show it. */
  copyLink: string;
  goodbye: string;
  signature: (game: string) => string;
  questions: (address: string) => string;
  verifyEmail: (d: { game: string; hours: number }) => MailText;
  resetPassword: (d: { minutes: number }) => MailText;
  approval: (d: { nickname: string; kind: ApprovalKind }) => MailText;
  deletion: (d: { date: string }) => MailText;
}

const en: MailWords = {
  greeting: 'Hello!',
  copyLink: 'If the button does not work, copy this address into your browser:',
  goodbye: 'See you outside,',
  signature: (game) => `the people behind ${game}`,
  questions: (address) => `Questions? Just write to ${address}.`,

  verifyEmail: ({ game, hours }) => ({
    subject: `Welcome to ${game}: please confirm your address`,
    title: 'Nice to meet you!',
    body: [
      `Somebody, hopefully you, made a ${game} family account with this email address.`,
      'Please confirm that it is yours. Then you can add your children, and everything you find together is kept safe.',
    ],
    button: 'Yes, this is my address',
    notes: [
      `The button works for ${hours} hours. You can always ask for a new one in the game.`,
      'You did not make an account? Then please ignore this message. We will not write again.',
    ],
  }),

  resetPassword: ({ minutes }) => ({
    subject: 'Choose a new password',
    title: 'A new password',
    body: [
      'Forgetting a password happens to the best of us.',
      'With this button you choose a new one. Your family, your friends and your album stay exactly as they are.',
    ],
    button: 'Choose a new password',
    notes: [
      `The button works once, within the next ${minutes} minutes.`,
      'You did not ask for this? Then you do not have to do anything. Your old password still works.',
    ],
  }),

  approval: ({ nickname, kind }) => {
    const wish = {
      friend: `${nickname} would like to add a new friend.`,
      trade: `${nickname} would like to trade a creature with a friend.`,
      purchase: `${nickname} would like something from the family store.`,
    }[kind];
    return {
      subject: `${nickname} is asking for your yes or no`,
      title: 'A question for you',
      body: [
        wish,
        'You will find the question in the game, in the area for grown-ups. Perhaps you want to look at it together.',
      ],
      button: 'Open the question',
      notes: ['Nothing happens until you decide. There is no hurry, and a no is fine too.'],
    };
  },

  deletion: ({ date }) => ({
    subject: `Your family account will be deleted on ${date}`,
    title: 'Goodbye, if you like',
    body: [
      'You asked us to delete your family account: all profiles, creatures, albums and this email address.',
      `We will do that on ${date}. Until then you can change your mind: log in and choose “Keep my account”.`,
    ],
    button: 'Keep my account',
    notes: [
      'After that day everything is gone for good, and we cannot bring it back.',
      'This was not you? Then log in, keep the account and change your password.',
    ],
  }),
};

/** Neutral Latin American Spanish, as everywhere in the game: see docs/guides/TRANSLATE.md. */
const es: MailWords = {
  greeting: '¡Hola!',
  copyLink: 'Si el botón no funciona, copia esta dirección en tu navegador:',
  goodbye: 'Nos vemos afuera,',
  signature: (game) => `el equipo de ${game}`,
  questions: (address) => `¿Preguntas? Escríbenos a ${address}.`,

  verifyEmail: ({ game, hours }) => ({
    subject: `Te damos la bienvenida a ${game}: confirma tu dirección`,
    title: '¡Mucho gusto!',
    body: [
      `Alguien, esperamos que tú, creó una cuenta familiar de ${game} con esta dirección de correo.`,
      'Confirma que es tuya. Después podrás añadir a tu familia, y todo lo que encuentren en sus paseos quedará bien guardado.',
    ],
    button: 'Sí, es mi dirección',
    notes: [
      `El botón funciona durante ${hours} horas. Siempre puedes pedir otro en el juego.`,
      '¿No creaste ninguna cuenta? Entonces ignora este mensaje. No volveremos a escribirte.',
    ],
  }),

  resetPassword: ({ minutes }) => ({
    subject: 'Elige una contraseña nueva',
    title: 'Una contraseña nueva',
    body: [
      'Olvidar una contraseña le pasa a cualquiera.',
      'Con este botón eliges otra. Tu familia, tus amistades y tu álbum se quedan exactamente como están.',
    ],
    button: 'Elegir otra contraseña',
    notes: [
      `El botón funciona una sola vez, durante los próximos ${minutes} minutos.`,
      '¿No lo pediste tú? Entonces no tienes que hacer nada. Tu contraseña de siempre sigue funcionando.',
    ],
  }),

  approval: ({ nickname, kind }) => {
    const wish = {
      friend: `${nickname} quiere hacer una nueva amistad.`,
      trade: `${nickname} quiere intercambiar una criatura con una amistad.`,
      purchase: `${nickname} quiere algo de la tienda familiar.`,
    }[kind];
    return {
      subject: `${nickname} te pide un sí o un no`,
      title: 'Una pregunta para ti',
      body: [
        wish,
        'Encontrarás la pregunta en el juego, en el espacio para los adultos de la familia. Quizá quieran verla juntos.',
      ],
      button: 'Abrir la pregunta',
      notes: ['No pasa nada hasta que tú decidas. No hay prisa, y un no también está bien.'],
    };
  },

  deletion: ({ date }) => ({
    subject: `Tu cuenta familiar se borrará el ${date}`,
    title: 'Adiós, si tú quieres',
    body: [
      'Nos pediste borrar tu cuenta familiar: todos los perfiles, criaturas, álbumes y esta dirección de correo.',
      `Lo haremos el ${date}. Hasta entonces puedes cambiar de idea: entra y elige «Conservar mi cuenta».`,
    ],
    button: 'Conservar mi cuenta',
    notes: [
      'Después de ese día todo desaparece para siempre y no podremos recuperarlo.',
      '¿No fuiste tú? Entonces entra, conserva la cuenta y cambia tu contraseña.',
    ],
  }),
};

export const MAIL_WORDS: Record<MailLanguage, MailWords> = { en, es };

/** 'es-MX' -> 'es'. Languages without own texts get English. */
export const mailLanguage = (locale: string | undefined): MailLanguage => (/^es\b/i.test(locale ?? '') ? 'es' : 'en');
