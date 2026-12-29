/** Spanish texts for the eight soothing games. */
import type { games as source } from '../en/games.ts';
import type { Translation } from '../types.ts';

export const games = {
  enough: 'Así está bien',
  again: 'Otra vez, por favor',
  slowly: 'Despacito... muy despacito...',

  'big-breaths': {
    say: 'Presiona si crece y suelta si se encoge.',
    in: 'Inhala',
    out: 'Exhala',
    pad: 'Mantén presionado aquí para inhalar',
  },
  'warm-heart': {
    say: 'Frota el corazoncito hasta que brille.',
    heart: 'Un corazoncito con frío. Frótalo para darle calor.',
  },
  statue: {
    say: 'Apoya un dedo aquí. Muy, muy quieto...',
    look: 'Ahora sin tocar, solo mirar. ¿Quién se asoma?',
    hand: 'Apoya un dedo aquí sin moverlo',
  },
  'night-lights': {
    say: 'Mira cómo se encienden los faroles...',
    turn: '¡Ahora tú! En el mismo orden.',
    lantern: {
      round: 'Farol redondo',
      star: 'Farol de estrella',
      box: 'Farol cuadrado',
      heart: 'Farol de corazón',
      drop: 'Farol de gota',
      moon: 'Farol de luna',
      house: 'Farol de casita',
    },
  },
  'tickle-bubbles': {
    say: '¡Revienta las burbujas que se ríen!',
    laughs: 'Una burbuja que se ríe',
    sneezes: 'Una burbuja resfriada',
  },
  'tippy-tap': {
    say: 'Toca cuando el aro llegue a los pies.',
    dots: 'Uno, dos, tres... ¡y toca!',
    feet: 'Dos pies que quieren saltar',
  },
  copycat: {
    say: 'Mira el bailecito...',
    turn: '¡Y ahora lo bailas tú!',
    up: 'Arriba',
    right: 'Derecha',
    down: 'Abajo',
    left: 'Izquierda',
  },
  lullaby: {
    say: 'Mece la luna, despacito. Va... y viene.',
    cradle: 'Una luna que quiere que la mezan',
    moon: 'Mece hacia la luna',
    star: 'Mece hacia la estrella',
  },
} as const satisfies Translation<typeof source>;
