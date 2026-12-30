/**
 * Texts for the eight soothing games. Same keys in src/es/games.ts. Wick says the sentences, nobody is ever told off. They have at most two
 * lines on the smallest phone; \u00a0 keeps the last words together, so that none of them stands alone.
 */
export const games = {
  enough: 'That is enough',
  again: 'Show me again',
  slowly: 'Slowly... very\u00a0slowly...',

  /** Grumpy: breathe with the paper lantern. */
  'big-breaths': {
    say: 'Hold while it\u00a0grows,\nlet go as it shrinks.',
    in: 'Breathe in',
    out: 'Breathe out',
    /** For screen readers. */
    pad: 'Hold here to breathe in',
  },
  /** Gloomy: rub a cold little heart. */
  'warm-heart': {
    say: 'Rub the little heart\u00a0warm.',
    heart: 'A cold little heart. Rub it warm.',
  },
  /** Shy: it peeks out as long as nothing moves. */
  statue: {
    say: 'Rest a finger here.\nNow be very still...',
    look: 'Hands off... Who\u00a0is\u00a0peeking?',
    hand: 'Rest a finger here and keep still',
  },
  /** Scared: lanterns light up, one after the other. */
  'night-lights': {
    say: 'Watch which one lights up...',
    turn: 'Now you!\nIn the same order.',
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
    say: 'Pop the bubbles that\u00a0laugh!',
    laughs: 'A laughing bubble',
    sneezes: 'A bubble with a cold',
  },
  /** Jumpy: hop when the ring meets the feet. */
  'tippy-tap': {
    say: 'When the ring fits...\u00a0tap!',
    dots: 'One, two, three... and\u00a0tap!',
    feet: 'Two feet that want to hop',
  },
  /** Curious: repeat its little dance. */
  copycat: {
    say: 'Watch the dance...',
    turn: 'And now you dance it!',
    up: 'Up',
    right: 'Right',
    down: 'Down',
    left: 'Left',
  },
  /** Sleepy: rock the moon. */
  lullaby: {
    say: 'Rock the moon, very\u00a0slowly.',
    cradle: 'A moon that wants to be rocked',
    moon: 'Rock to the moon',
    star: 'Rock to the star',
  },
} as const;
