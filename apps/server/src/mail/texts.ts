/** All words of our mails. Short, warm and plain; a mail never hurries anybody and never says what somebody missed. */
import type { ApprovalKind } from '@game/core';
import { MINUTE } from '@game/core';

export type MailLanguage = 'en' | 'es';

/** What one mail says. The same parts make the plain text and the HTML version. */
export interface MailText {
  subject: string;
  title: string;
  /** Paragraphs before the button. */
  body: string[];
  /** A list below them. */
  facts?: ReadonlyArray<readonly [label: string, text: string]>;
  /** Where to read more. */
  more?: { label: string; address: string };
  button?: string;
  /** Paragraphs after the button, smaller. */
  notes: string[];
}

export interface VerifyFacts {
  game: string;
  website: string;
  hours: number;
  /** Only when the server really does it. */
  forgetAfterDays?: number;
  /** Name, address, phone and email of whoever runs the game. */
  operator?: string;
  invited?: boolean;
}

/**
 * Anybody can type the address of somebody else beside an invitation. So whoever would become part of a family that was there
 * before reads it before the address is confirmed, and without a name: until then this may be the mailbox of a stranger.
 */
const INVITED: Record<MailLanguage, string> = {
  en: 'Somebody invited you into a family that is already here. Its grown-ups see and change everything about the children in it, also about a child that you add. You do not know them? Then do not use the link.',
  es: 'Alguien te invitó a una familia que ya existe. Sus adultos ven y cambian todo sobre los menores que hay en ella, también sobre un menor que añadas tú. ¿No los conoces? Entonces no uses el enlace.',
};

export interface ConsentFacts {
  website: string;
  nickname: string;
  /** The day of the yes. */
  date: string;
  /** Version of the text that was agreed to. */
  version: string;
  /** The reader said this yes. false: a grown-up did who has left the family since. */
  yours: boolean;
  /** That one has not left, but cannot decide at the moment. */
  stillThere?: boolean;
  operator?: string;
}

export interface MailWords {
  greeting: string;
  /** Below the button, for mail programs that do not show it. */
  copyLink: string;
  goodbye: string;
  signature: (game: string) => string;
  questions: (address: string) => string;
  verifyEmail: (d: VerifyFacts) => MailText;
  /** `invited`: a new password confirms the address as well. */
  resetPassword: (d: { minutes: number; invited?: boolean }) => MailText;
  approval: (d: { nickname: string; kind: ApprovalKind }) => MailText;
  consent: (d: ConsentFacts) => MailText;
  childDeleted: (d: { nickname: string; date: string }) => MailText;
  leave: (d: { hours: number }) => MailText;
  deletion: (d: { date: string }) => MailText;
}

const en: MailWords = {
  greeting: 'Hello!',
  copyLink: 'If the button does not work, copy this address into your browser:',
  goodbye: 'See you outside,',
  signature: (game) => `the people behind ${game}`,
  questions: (address) => `Questions? Just write to ${address}.`,

  // the law wants parents to read this before we store anything about a child: docs/legal/en/parental-consent.md, text 1
  verifyEmail: ({ game, website, hours, forgetAfterDays, operator, invited }) => ({
    subject: "Your yes or no for your child's game",
    title: 'Nice to meet you!',
    body: [
      `Somebody, hopefully you, made a ${game} family account with this email address. Before you can add a child, we need your permission. Without it we store nothing about your child, and your child can still play on the phone.`,
      ...(invited ? [INVITED.en] : []),
    ],
    facts: [
      [
        'What we would like to store',
        'an invented name, a figure, the age group, the language, a friend code, the saved game, walks, metres walked, minutes played and how often you talked together. A random number for the phone of your child. Gifts and trades inside your family. Friends outside your family only if you say yes to each one.',
      ],
      ['What for', 'to run the game, to keep it safe and to count how all families together play. For nothing else.'],
      ['Who gets it', 'nobody, except the companies that run our server and send our emails for us.'],
      ['Never', 'the real name, the birthday, photos, contacts, or where your child is.'],
    ],
    more: { label: 'The whole notice', address: `${website}/privacy` },
    button: invited ? 'This is my address, and I know this family' : 'This is my address. I want to add a child',
    notes: [
      `The link works for ${hours} hours. You can always ask for a new one in the game.`,
      ...(forgetAfterDays
        ? [`If you do nothing, we delete this email address after ${forgetAfterDays} days and do not write again.`]
        : ['You did not make an account? Then please ignore this message.']),
      ...(operator ? [operator] : []),
    ],
  }),

  resetPassword: ({ minutes, invited }) => ({
    subject: 'Choose a new password',
    title: 'A new password',
    body: [
      'Forgetting a password happens to the best of us.',
      'Here you can choose a new one. Your family, your friends and your album stay exactly as they are.',
      ...(invited ? [INVITED.en] : []),
    ],
    button: 'Choose a new password',
    notes: [
      `The link works once, within the next ${minutes} minutes.`,
      'You did not ask for this? Then you do not have to do anything. Your old password still works.',
    ],
  }),

  approval: ({ nickname, kind }) => {
    const wish = {
      friend: `${nickname} would like to add a new friend.`,
      trade: `${nickname} would like to trade a creature.`,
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

  // a day after the yes. The words of docs/legal/en/parental-consent.md, text 3. And text 4: whoever said it does not decide any more
  consent: ({ website, nickname, date, version, yours, stillThere, operator }) => {
    const theWay = `Open the button and choose "Delete", or simply answer this email. Then we delete the profile of ${nickname}. The child can go on playing on the phone, without an account.`;
    return {
      subject: yours ? `You said yes for ${nickname}` : `The yes for ${nickname}`,
      title: yours ? `Your yes for ${nickname}` : `The yes for ${nickname}`,
      body: [
        yours
          ? `On ${date} you allowed us to store the game of ${nickname}. This email makes sure that it was really you.`
          : stillThere
            ? `The grown-up who allowed us to store the game of ${nickname} cannot decide about it at the moment. Now you do.`
            : `The grown-up who allowed us to store the game of ${nickname} has left your family. Now you decide.`,
      ],
      facts: yours
        ? [
            ['It was you?', 'Then you do not have to do anything.'],
            [
              'It was not you, or you changed your mind?',
              `You can take back your yes now or on any other day. ${theWay}`,
            ],
          ]
        : [
            [`May ${nickname} play on?`, 'Then open the button and say yes yourself.'],
            ['You would rather not, now or on any other day?', theWay],
            ['You want to think about it?', 'Take your time. Until you decide, everything stays as it is.'],
          ],
      more: {
        label: yours ? 'The text that you agreed to' : 'The text that was agreed to',
        address: `${website}/consent/${version}`,
      },
      button: yours ? 'Look at it or take it back' : 'Look at it and decide',
      notes: operator ? [operator] : [],
    };
  },

  childDeleted: ({ nickname, date }) => ({
    subject: `The profile of ${nickname} is deleted`,
    title: 'The profile is deleted',
    body: [
      `On ${date} a grown-up of your family deleted the profile of ${nickname}: Brumigos, album and garden. Nobody can bring it back.`,
      `With it the yes for ${nickname} has ended. The child can go on playing on the phone, without an account.`,
    ],
    notes: [
      'The encrypted safety copies forget it within 14 days.',
      'It was you? Then you do not have to do anything. It was neither you nor another grown-up of your family? Then somebody knows a password or can read your emails: choose new passwords, for the game and for your mailbox.',
    ],
  }),

  leave: ({ hours }) => ({
    subject: 'Do you want to delete your account?',
    title: 'Goodbye, if you like',
    body: [
      'Somebody, probably you, wants to delete the account of this address.',
      'Open the link and choose “Delete my account”. Before that nothing happens.',
    ],
    button: 'Look at it and decide',
    notes: [`The link works for ${hours} hours.`, 'Was it not you? Then there is nothing to do.'],
  }),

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

  // docs/legal/es/parental-consent.md, text 1
  verifyEmail: ({ game, website, hours, forgetAfterDays, operator, invited }) => ({
    subject: 'Tu sí o tu no para que juegue tu hijo o hija',
    title: '¡Mucho gusto!',
    body: [
      `Alguien, esperamos que tú, creó una cuenta familiar de ${game} con esta dirección de correo. Antes de añadir a un menor necesitamos tu permiso. Sin él no guardamos nada sobre tu hijo o hija, y puede seguir jugando en el teléfono.`,
      ...(invited ? [INVITED.es] : []),
    ],
    facts: [
      [
        'Qué nos gustaría guardar',
        'un nombre inventado, una figura, el grupo de edad, el idioma, un código de amistad, la partida, los paseos, los metros caminados, los minutos de juego y cuántas veces conversaron. Un número al azar para el teléfono de tu hijo o hija. Regalos e intercambios dentro de tu familia. Amistades de fuera solo si dices que sí a cada una.',
      ],
      [
        'Para qué',
        'para que el juego funcione, para que sea seguro y para contar cómo juegan todas las familias juntas. Para nada más.',
      ],
      [
        'Quién lo recibe',
        'nadie, salvo las empresas que hacen funcionar nuestro servidor y envían nuestros correos por encargo nuestro.',
      ],
      ['Nunca', 'el nombre real, el cumpleaños, fotos, contactos ni dónde está el menor.'],
    ],
    more: { label: 'El aviso completo', address: `${website}/es/privacy` },
    button: invited ? 'Es mi dirección, y conozco a esta familia' : 'Es mi dirección. Quiero añadir a un menor',
    notes: [
      `El enlace funciona durante ${hours} horas. Siempre puedes pedir otro en el juego.`,
      ...(forgetAfterDays
        ? [
            `Si no haces nada, borramos esta dirección de correo a los ${forgetAfterDays} días y no volvemos a escribirte.`,
          ]
        : ['¿No creaste ninguna cuenta? Entonces ignora este mensaje.']),
      ...(operator ? [operator] : []),
    ],
  }),

  resetPassword: ({ minutes, invited }) => ({
    subject: 'Elige una contraseña nueva',
    title: 'Una contraseña nueva',
    body: [
      'Olvidar una contraseña le pasa a cualquiera.',
      'Aquí puedes elegir otra. Tu familia, tus amistades y tu álbum se quedan exactamente como están.',
      ...(invited ? [INVITED.es] : []),
    ],
    button: 'Elegir otra contraseña',
    notes: [
      `El enlace funciona una sola vez, durante los próximos ${minutes} minutos.`,
      '¿No lo pediste tú? Entonces no tienes que hacer nada. Tu contraseña de siempre sigue funcionando.',
    ],
  }),

  approval: ({ nickname, kind }) => {
    const wish = {
      friend: `${nickname} quiere hacer una nueva amistad.`,
      trade: `${nickname} quiere intercambiar una criatura.`,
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

  // docs/legal/es/parental-consent.md, texts 3 and 4
  consent: ({ website, nickname, date, version, yours, stillThere, operator }) => {
    const theWay = `Abre el botón y elige «Borrar», o simplemente contesta a este correo. Entonces borramos el perfil de ${nickname}. Podrá seguir jugando en el teléfono, sin cuenta.`;
    return {
      subject: yours ? `Dijiste que sí para ${nickname}` : `El sí para ${nickname}`,
      title: yours ? `Tu sí para ${nickname}` : `El sí para ${nickname}`,
      body: [
        yours
          ? `El ${date} nos permitiste guardar la partida de ${nickname}. Con este correo comprobamos que de verdad fuiste tú.`
          : stillThere
            ? `La persona adulta que nos permitió guardar la partida de ${nickname} no puede decidir sobre ella en este momento. Ahora decides tú.`
            : `La persona adulta que nos permitió guardar la partida de ${nickname} ya no está en tu familia. Ahora decides tú.`,
      ],
      facts: yours
        ? [
            ['¿Fuiste tú?', 'Entonces no tienes que hacer nada.'],
            ['¿No fuiste tú, o has cambiado de idea?', `Puedes retirar tu sí ahora o cualquier otro día. ${theWay}`],
          ]
        : [
            [`¿Puede ${nickname} seguir jugando?`, 'Entonces abre el botón y di que sí tú también.'],
            ['¿Prefieres que no, ahora o cualquier otro día?', theWay],
            ['¿Quieres pensarlo?', 'Tómate tu tiempo. Mientras no decidas, todo se queda como está.'],
          ],
      more: {
        label: yours ? 'El texto que aceptaste' : 'El texto que se aceptó',
        address: `${website}/es/consent/${version}`,
      },
      button: yours ? 'Verlo o retirar mi sí' : 'Verlo y decidir',
      notes: operator ? [operator] : [],
    };
  },

  childDeleted: ({ nickname, date }) => ({
    subject: `El perfil de ${nickname} está borrado`,
    title: 'El perfil está borrado',
    body: [
      `El ${date}, un adulto de tu familia borró el perfil de ${nickname}: Brumigos, álbum y jardín. Nadie puede traerlo de vuelta.`,
      `Con él terminó también el sí para ${nickname}. Podrá seguir jugando en el teléfono, sin cuenta.`,
    ],
    notes: [
      'Las copias de seguridad cifradas lo olvidan en un máximo de 14 días.',
      '¿Fuiste tú? Entonces no tienes que hacer nada. ¿No fuiste tú ni otro adulto de tu familia? Entonces alguien conoce una contraseña o puede leer tus correos: elige contraseñas nuevas, para el juego y para tu correo.',
    ],
  }),

  leave: ({ hours }) => ({
    subject: '¿Quieres borrar tu cuenta?',
    title: 'Adiós, si tú quieres',
    body: [
      'Alguien, seguramente tú, quiere borrar la cuenta de esta dirección.',
      'Abre el enlace y elige “Borrar mi cuenta”. Antes de eso no pasa nada.',
    ],
    button: 'Verlo y decidir',
    notes: [`El enlace funciona durante ${hours} horas.`, '¿No fuiste tú? Entonces no tienes que hacer nada.'],
  }),

  deletion: ({ date }) => ({
    subject: `Tu cuenta familiar se borrará el ${date}`,
    title: 'Adiós, si tú quieres',
    body: [
      'Nos pediste borrar tu cuenta familiar: todos los perfiles, criaturas, álbumes y esta dirección de correo.',
      `Lo haremos el ${date}. Hasta entonces puedes cambiar de idea: entra y elige “Conservar mi cuenta”.`,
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

/** The day where the reader lives, like in the app. In the evening, UTC would already name tomorrow to all of America. */
export const mailDay = (at: number, { locale, tz = 0 }: { locale?: string; tz?: number }): string =>
  new Intl.DateTimeFormat(mailLanguage(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(at + tz * MINUTE);
