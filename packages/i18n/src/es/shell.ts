/** Spanish texts around all screens: tab bar, HUD, story bubbles, small notes, the page after a stumble. */
import type { shell as source } from '../en/shell.ts';
import type { Translation } from '../types.ts';

export const shell = {
  tabs: {
    garden: 'Jardín',
    album: 'Álbum',
    globe: 'Globo',
    saga: 'Viaje',
    family: 'Familia',
  },
  hud: {
    keeper: '{name}, nivel de Guardafarol {level}',
    light: 'Luz: {have} de {need}',
  },
  story: {
    readAloud: 'Léemelo',
  },
  door: {
    stillHere: 'Pasaron cinco minutos. ¿Sigue aquí una persona adulta? En esta página no se pierde nada.',
  },
  outside: {
    title: 'Este teléfono no puede abrirlo. Esta es la dirección:',
  },
  tripped: {
    title: 'Me tropecé. ¿Probamos otra vez?',
    text: 'Todo lo que encontraste está a salvo.',
    code: 'Para tu adulto: código {code}',
  },
  note: {
    levelUp: '¡Nivel de Guardafarol {level}!',
    creatureLevel: '{name}: nivel {level}',
    heart: '{name} te quiere un poquito más',
    joined: '{name} se muda a tu jardín',
    potReady: 'Algo se mueve en la maceta de sueños',
    walkGoal: 'Tus pies se ganaron un regalito',
    questDone: 'Hecho: {quest}',
    stageDone: 'Hecho: {stage}',
    stageStar: 'Una nueva estrella para {stage}',
    charm: 'Tu encanto de {element} creció',
    chime: 'La campanilla está cantando',
    dusk: 'El sol está bajando. Hora de volver a casa.',
    sleepy: 'Buenas noches, pequeño globo',
  },
} as const satisfies Translation<typeof source>;
