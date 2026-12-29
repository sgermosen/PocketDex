/** Texts for the eight soothing games. Same keys in src/es/games.ts. Wick says the sentences, nobody is ever told off. */
export const games = {
  enough: 'That is enough',
  again: 'Show me again',
  slowly: 'Slowly... very slowly...',

  /** Grumpy: breathe with the paper lantern. */
  'big-breaths': {
    say: 'Hold while it grows, let go as it shrinks.',
    in: 'Breathe in',
    out: 'Breathe out',
    /** For screen readers. */
    pad: 'Hold here to breathe in',
  },
  /** Gloomy: rub a cold little heart. */
  'warm-heart': {
    say: 'Rub the little heart until it glows.',
    heart: 'A cold little heart. Rub it warm.',
  },
  /** Shy: it peeks out as long as nothing moves. */
  statue: {
    say: 'Rest a finger here. Be very still...',
    look: 'Hands off, and look. Who is peeking?',
    hand: 'Rest a finger here and keep still',
  },
  /** Scared: lanterns light up, one after the other. */
  'night-lights': {
    say: 'Watch how the lanterns light up...',
    turn: 'Now you! In the same order.',
    lantern: {
      round: 'Round lantern',
      star: 'Star lantern',
      box: 'Square lantern',
      heart: 'Heart lantern',
      drop: 'Drop lantern',
      moon: 'Moon lantern',
      house: 'House lantern',
    },
  },
  /** Silly: pop the laughing bubbles, not the ones with a cold. */
  'tickle-bubbles': {
    say: 'Pop the bubbles that laugh!',
    laughs: 'A laughing bubble',
    sneezes: 'A bubble with a cold',
  },
  /** Jumpy: hop when the ring meets the feet. */
  'tippy-tap': {
    say: 'Tap when the ring meets the feet.',
    dots: 'One, two, three... and tap!',
    feet: 'Two feet that want to hop',
  },
  /** Curious: repeat its little dance. */
  copycat: {
    say: 'Watch the little dance...',
    turn: 'And now you dance it!',
    up: 'Up',
    right: 'Right',
    down: 'Down',
    left: 'Left',
  },
  /** Sleepy: rock the moon. */
  lullaby: {
    say: 'Rock the moon, slowly. There... and back.',
    cradle: 'A moon that wants to be rocked',
    moon: 'Rock to the moon',
    star: 'Rock to the star',
  },
} as const;
