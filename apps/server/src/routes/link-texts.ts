/** Words of the small web pages behind the links in our mails. What {stands like this} is filled in by the page. */
import { PASSWORD_LENGTH } from '@game/core';
import brand from '../../../../brand.json' with { type: 'json' };
import { LEAVE_HOURS } from '../services/accounts.ts';
import { CONSENT_LINK_DAYS } from '../services/consents.ts';
import { GRACE_DAYS } from '../services/farewell.ts';

const { min } = PASSWORD_LENGTH;
const { game, supportEmail } = brand;

interface Step {
  title: string;
  text: string;
}

export interface LinkTexts {
  verify: { title: string; ask: string; button: string; done: Step };
  reset: { title: string; intro: string; label: string; button: string; done: Step; wrong: string };
  consent: {
    title: string;
    /** What a parent reads first. yours: the reader said this yes. theirs: another grown-up of the family did. */
    yours: Step & { fine: string; takeBack: string };
    theirs: Step & { fine: string; takeBack: string };
    thanks: string;
    /** Before anything is deleted. */
    sure: Step & { keep: string; erase: string };
    kept: string;
    done: string;
    old: string;
  };
  leave: {
    /** Without a link: whoever has no phone with the game asks for a letter here. */
    title: string;
    intro: string;
    label: string;
    button: string;
    wrong: string;
    slow: string;
    sent: Step;
    /** With the link out of the letter. */
    sure: Step & { keep: string; erase: string };
    kept: Step;
    done: Step;
    old: string;
  };
  wait: string;
  close: string;
  /** The page was loaded a second time, and it keeps no secret. */
  again: string;
  /** The link is wrong, used or too old. Two pages have a text of their own for it. */
  old: Step;
  weak: string;
  problem: string;
  retry: string;
  slow: string;
}

export const LINK_TEXTS: Record<'en' | 'es', LinkTexts> = {
  en: {
    verify: {
      title: 'Your email address',
      ask: `Somebody, hopefully you, made a ${game} family account with this email address. Is it yours?\n\nIf it is not, simply close this page. Then nothing happens.`,
      button: 'This is my address',
      done: {
        title: 'Thank you! Your address is confirmed.',
        text: 'You can close this page and go back to the game.',
      },
    },
    reset: {
      title: 'Choose a new password',
      intro: `At least ${min} characters. Three or four random words are easy to remember and hard to guess.`,
      label: 'New password',
      button: 'Save password',
      done: {
        title: 'Your new password is saved.',
        text: 'For safety, all phones of this account were signed out. Go back to the game and log in.',
      },
      wrong: `Please use at least ${min} characters.`,
    },
    consent: {
      title: 'Your yes',
      yours: {
        title: 'You said yes for {nickname}',
        text: 'On {date} you allowed us to store the game of {nickname}.',
        fine: 'Everything is fine',
        takeBack: 'Take back my yes and delete',
      },
      theirs: {
        title: 'The yes for {nickname}',
        text: 'On {date} another grown-up of your family allowed us to store the game of {nickname}.',
        fine: 'Everything is fine',
        takeBack: 'Take back the yes and delete',
      },
      thanks: 'Thank you.',
      sure: {
        title: 'Take back the yes?',
        text: 'Then we delete the profile of {nickname} now: Brumigos, album and garden. Nobody can bring it back.\n\n{nickname} can go on playing on the phone, without an account.',
        keep: 'Keep it',
        erase: 'Delete the profile',
      },
      kept: 'Everything stays as it is.',
      done: 'The profile is deleted.',
      old: `This link is older than ${CONSENT_LINK_DAYS} days, or the profile is already deleted.\n\nIn the game: Family → Grown-ups → Account. Or simply answer our letter.`,
    },
    leave: {
      title: 'Delete your account',
      intro:
        'Type the email address of your account. We send you a letter with a link. Nothing is deleted before you open it and say so.',
      label: 'Email address',
      button: 'Send the letter',
      wrong: 'Please type the whole email address.',
      slow: 'That was a lot at once. If this address has an account, the newest letter still works. Otherwise please try again later.',
      sent: {
        title: 'Look into your mailbox',
        text: `If this address has an account, a letter is on its way. The link in it works for ${LEAVE_HOURS} hours.\n\nNothing there after some minutes? Look into the folder for unwanted mail, too. Or write to ${supportEmail} from the address of your account.`,
      },
      sure: {
        title: 'Delete your account?',
        text: `This goes away: your profile, your Brumigos, your album, your friends and this email address.\n\nIs there no other grown-up in your family? Then the profiles of the children go along. Otherwise the others keep everything, as long as one of them has confirmed the email address.\n\nReceipts of purchases stay, because the tax law wants it. They no longer lead to you.\n\nWe do it in ${GRACE_DAYS} days. Until then you can change your mind.`,
        keep: 'Keep my account',
        erase: 'Delete my account',
      },
      kept: {
        title: 'Nothing has changed.',
        text: 'You can close this page.\n\nYou had already asked us to delete the account? Then log in to the game and choose “Keep my account”.',
      },
      done: {
        title: 'We delete it on {date}.',
        text: 'Until then everything works as always. You change your mind? Then log in to the game and choose “Keep my account”.',
      },
      old: 'You can ask for a new one here.',
    },
    wait: 'One moment, please.',
    close: 'You can close this page.',
    again: 'Please open the link in our letter once more. This page does not remember it.',
    old: { title: 'This link does not work any more', text: 'You can ask for a new one in the game.' },
    weak: 'This password is too easy to guess. Please choose another one.',
    problem: 'That did not work. Please try again in a moment.',
    retry: 'Try again',
    slow: 'That was a lot at once. Please try again later.',
  },
  // neutral Latin American Spanish with "tú", as in the game: docs/guides/TRANSLATE.md
  es: {
    verify: {
      title: 'Tu dirección de correo',
      ask: `Alguien, esperamos que tú, creó una cuenta familiar de ${game} con esta dirección de correo. ¿Es tuya?\n\nSi no lo es, simplemente cierra esta página. Entonces no pasa nada.`,
      button: 'Es mi dirección',
      done: {
        title: '¡Gracias! Tu dirección está confirmada.',
        text: 'Puedes cerrar esta página y volver al juego.',
      },
    },
    reset: {
      title: 'Elige una contraseña nueva',
      intro: `Al menos ${min} caracteres. Tres o cuatro palabras al azar son fáciles de recordar y difíciles de adivinar.`,
      label: 'Contraseña nueva',
      button: 'Guardar contraseña',
      done: {
        title: 'Tu contraseña nueva está guardada.',
        text: 'Por seguridad cerramos la sesión en todos los teléfonos de esta cuenta. Vuelve al juego y entra.',
      },
      wrong: `Usa al menos ${min} caracteres.`,
    },
    consent: {
      title: 'Tu sí',
      yours: {
        title: 'Dijiste que sí para {nickname}',
        text: 'El {date} nos permitiste guardar la partida de {nickname}.',
        fine: 'Todo está bien',
        takeBack: 'Retirar mi sí y borrar',
      },
      theirs: {
        title: 'El sí para {nickname}',
        text: 'El {date}, otro adulto de tu familia nos permitió guardar la partida de {nickname}.',
        fine: 'Todo está bien',
        takeBack: 'Retirar el sí y borrar',
      },
      thanks: 'Gracias.',
      sure: {
        title: '¿Retirar el sí?',
        text: 'Entonces borramos ahora el perfil de {nickname}: Brumigos, álbum y jardín. Nadie puede traerlo de vuelta.\n\n{nickname} podrá seguir jugando en el teléfono, sin cuenta.',
        keep: 'Conservarlo',
        erase: 'Borrar el perfil',
      },
      kept: 'Todo se queda como está.',
      done: 'El perfil está borrado.',
      old: `Este enlace tiene más de ${CONSENT_LINK_DAYS} días, o el perfil ya está borrado.\n\nEn el juego: Familia → Personas adultas → Cuenta. O simplemente contesta a nuestro correo.`,
    },
    leave: {
      title: 'Borrar tu cuenta',
      intro:
        'Escribe la dirección de correo de tu cuenta. Te enviamos un correo con un enlace. No se borra nada hasta que lo abras y lo confirmes.',
      label: 'Dirección de correo',
      button: 'Enviar el correo',
      wrong: 'Escribe la dirección de correo completa.',
      slow: 'Eso fue mucho a la vez. Si esta dirección tiene una cuenta, el correo más nuevo todavía funciona. Si no, prueba otra vez más tarde.',
      sent: {
        title: 'Mira en tu buzón',
        text: `Si esta dirección tiene una cuenta, ya va un correo en camino. Su enlace funciona durante ${LEAVE_HOURS} horas.\n\n¿No hay nada después de unos minutos? Mira también en el correo no deseado. O escribe a ${supportEmail} desde la dirección de tu cuenta.`,
      },
      sure: {
        title: '¿Borrar tu cuenta?',
        text: `Esto se va: tu perfil, tus Brumigos, tu álbum, tus amistades y esta dirección de correo.\n\n¿No hay otro adulto en tu familia? Entonces se van también los perfiles de los menores. Si lo hay, los demás lo conservan todo, siempre que uno de ellos haya confirmado su dirección de correo.\n\nLos recibos de compras se quedan, porque lo pide la ley fiscal. Ya no llevan a ti.\n\nLo hacemos dentro de ${GRACE_DAYS} días. Hasta entonces puedes cambiar de idea.`,
        keep: 'Conservar mi cuenta',
        erase: 'Borrar mi cuenta',
      },
      kept: {
        title: 'No cambió nada.',
        text: 'Puedes cerrar esta página.\n\n¿Ya nos habías pedido borrar la cuenta? Entonces entra en el juego y elige “Conservar mi cuenta”.',
      },
      done: {
        title: 'La borramos el {date}.',
        text: 'Hasta entonces todo funciona como siempre. ¿Cambiaste de idea? Entonces entra en el juego y elige “Conservar mi cuenta”.',
      },
      old: 'Aquí puedes pedir otro.',
    },
    wait: 'Un momento, por favor.',
    close: 'Puedes cerrar esta página.',
    again: 'Abre otra vez el enlace de nuestro correo, por favor. Esta página no lo recuerda.',
    old: { title: 'Este enlace ya no funciona', text: 'Puedes pedir otro en el juego.' },
    weak: 'Esta contraseña es demasiado fácil de adivinar. Elige otra, por favor.',
    problem: 'Eso no funcionó. Prueba otra vez en un momento.',
    retry: 'Probar otra vez',
    slow: 'Eso fue mucho a la vez. Prueba otra vez más tarde.',
  },
};

/** Without the script a page can do nothing, and then a person helps. In both languages, because only the script knows which one. */
export const WITHOUT_SCRIPT = {
  en: `This page needs JavaScript. Or simply write to us: ${supportEmail}`,
  es: `Esta página necesita JavaScript. O simplemente escríbenos a ${supportEmail}`,
};
