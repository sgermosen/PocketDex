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
    misted: 'Alguien en la Bruma',
  },
  door: {
    stillHere: 'Pasaron cinco minutos. ¿Sigue aquí un adulto? Entonces todo queda como está.',
  },
  outside: {
    title: 'Este teléfono no puede abrirlo. Esta es la dirección:',
  },
  newer: {
    title: '¡Hay una Mirabrilla más nueva!',
    text: 'Está en la tienda de aplicaciones. Puedes seguir jugando: todo lo que encuentras se guarda en este teléfono.',
    show: 'Muéstraselo a tu adulto.',
    goOn: 'Seguir jugando',
    store: 'A la tienda de aplicaciones',
  },
  scan: {
    why: 'Para leer el código, este teléfono usa la cámara. No guarda ninguna imagen, y ninguna sale del teléfono.',
    open: 'Abrir la cámara',
    tip: 'Sostenlo a una mano de distancia.\nLa buena luz ayuda.',
    locked: 'La cámara está bloqueada para esta aplicación.',
    settings: 'Abrir los ajustes',
    stuck: 'La cámara no se abre en este\u00a0momento.',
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
    stageStar: 'Una estrella nueva para {stage}',
    charm: 'Tu encanto de {element} creció',
    chime: 'La campanilla está cantando',
    dusk: 'El sol está bajando. Hora de volver a casa.',
    sleepy: 'Buenas noches, pequeño globo',
    wentBack: {
      one: '{name} volvió al globo. ¡Nos vemos en un paseo!',
      other: '{count} Brumigos volvieron al globo. ¡Nos vemos en un paseo!',
    },
    wentBackClock: {
      one: 'El reloj estaba mal, así que {name} volvió al globo.',
      other: 'El reloj estaba mal, así que {count} Brumigos volvieron al globo.',
    },
  },
} as const satisfies Translation<typeof source>;
