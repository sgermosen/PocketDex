/** Spanish texts for the eight soothing games. */
import type { games as source } from '../en/games.ts';
import type { Translation } from '../types.ts';

export const games = {
  enough: 'Así está bien',
  again: 'Otra vez, por favor',
  slowly: 'Despacito... muy\u00a0despacito...',

  'big-breaths': {
    say: '¿Crece? Presiona.\n¿Se encoge? Suelta.',
    in: 'Inhala',
    out: 'Exhala',
    pad: 'Mantén presionado aquí para inhalar',
  },
  'warm-heart': {
    say: 'Frota el corazoncito hasta que\u00a0brille.',
    heart: 'Un corazoncito con frío. Frótalo para darle calor.',
  },
  statue: {
    say: 'Apoya un dedo\u00a0aquí.\nMuy, muy quieto...',
    look: 'Sin tocar... ¿Quién\u00a0se\u00a0asoma?',
    hand: 'Apoya un dedo aquí sin moverlo',
  },
  'night-lights': {
    say: 'Mira qué farol se\u00a0enciende...',
    turn: '¡Ahora tú!\nEn el mismo orden.',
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
    say: '¡Revienta las burbujas que\u00a0se\u00a0ríen!',
    laughs: 'Una burbuja que se ríe',
    sneezes: 'Una burbuja resfriada',
  },
  'tippy-tap': {
    say: 'Toca cuando el aro llegue a\u00a0los\u00a0pies.',
    dots: 'Uno, dos, tres... ¡y\u00a0toca!',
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
    say: 'Mece la luna, despacito...',
    cradle: 'Una luna que quiere que la mezan',
    moon: 'Mece hacia la luna',
    star: 'Mece hacia la estrella',
  },
} as const satisfies Translation<typeof source>;
