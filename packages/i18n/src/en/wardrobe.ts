/** Texts for clothes, lanterns, ribbons, footprints and globes. Same keys in src/es/wardrobe.ts. */
export const wardrobe = {
  title: 'Wardrobe',
  /** For the ear: the row of round buttons. Seven of them have their names in common.slot. */
  drawers: 'Drawers',
  me: 'Me',
  dice: 'Surprise me',
  /** Brings back what was there before the dice. */
  undo: 'Like before',
  photo: 'Take a picture',
  /** Stands where the name of a thing would stand, as long as nothing in this drawer is worn. */
  idle: {
    tryOn: 'Tap one and try it on!',
    asleep: 'They are waiting out there. Tap one to see where.',
  },
  /** For the ear. */
  plate: {
    wearing: '{name}. You are wearing it',
    /** A lantern, a ribbon, footprints or the glass of the globe. */
    using: '{name}. It comes along',
  },
  /** For the ear, when something was taken off. */
  off: '{name}: back in the drawer.',
  /** Footprints and the glass of the globe cannot be seen on the keeper. */
  nextWalk: 'You will see it on your next walk.',
  /** Where something waits that nobody has here yet. */
  waits: {
    stall: 'At Nana’s stall',
    level: 'From keeper level {level}',
    stage: 'At the end of “{stage}” in {globe}',
    festival: 'Comes every year with “{festival}”',
  },
  toStall: 'To Nana’s stall',
} as const;
