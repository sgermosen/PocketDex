/** Words of the two small web pages behind the links in our mails. */
import { PASSWORD_LENGTH } from '@game/core';

const { min } = PASSWORD_LENGTH;

export interface LinkTexts {
  verify: { title: string; wait: string; done: string; next: string };
  reset: { title: string; intro: string; label: string; button: string; done: string; next: string; short: string };
  /** The link is wrong, used or too old. */
  token: string;
  weak: string;
  problem: string;
}

export const LINK_TEXTS: Record<'en' | 'es', LinkTexts> = {
  en: {
    verify: {
      title: 'Your email address',
      wait: 'One moment, please.',
      done: 'Thank you! Your address is confirmed.',
      next: 'You can close this page and go back to the game.',
    },
    reset: {
      title: 'Choose a new password',
      intro: `At least ${min} characters. Three or four random words are easy to remember and hard to guess.`,
      label: 'New password',
      button: 'Save password',
      done: 'Your new password is saved.',
      next: 'For safety, all phones of this account were signed out. Go back to the game and log in.',
      short: `Please use at least ${min} characters.`,
    },
    token: 'This link does not work any more. You can ask for a new one in the game.',
    weak: 'This password is too easy to guess. Please choose another one.',
    problem: 'That did not work. Please try again in a moment.',
  },
  es: {
    verify: {
      title: 'Tu dirección de correo',
      wait: 'Un momento, por favor.',
      done: '¡Gracias! Tu dirección está confirmada.',
      next: 'Puedes cerrar esta página y volver al juego.',
    },
    reset: {
      title: 'Elige una contraseña nueva',
      intro: `Al menos ${min} caracteres. Tres o cuatro palabras al azar son fáciles de recordar y difíciles de adivinar.`,
      label: 'Contraseña nueva',
      button: 'Guardar contraseña',
      done: 'Tu contraseña nueva está guardada.',
      next: 'Por seguridad se ha cerrado la sesión en todos los teléfonos de esta cuenta. Vuelve al juego y entra.',
      short: `Usa al menos ${min} caracteres.`,
    },
    token: 'Este enlace ya no funciona. Puedes pedir otro en el juego.',
    weak: 'Esta contraseña es demasiado fácil de adivinar. Elige otra, por favor.',
    problem: 'No ha funcionado. Inténtalo de nuevo en un momento.',
  },
};
