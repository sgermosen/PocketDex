/**
 * Texts for the page of one friend and for its Glow-Up. Same keys in src/es/creature.ts.
 * Nobody here is hungry or sad and nobody waits: treats, levels and Glow-Ups are offers, never duties.
 */
export const creature = {
  hearts: '{have} of {need} hearts',
  /** Said for the shape beside the hearts, the way to the card of the Glow-Up. */
  next: 'What it can grow into',
  /** Said for the round button with the trick on it. */
  trick: 'Its trick: {name}',
  right: 'Exactly right as it is',

  buddy: {
    make: 'Make it your buddy',
    stop: 'It is your buddy. Let it stay at home',
    on: '{name} comes along on your walks.',
    off: '{name} stays at home and plays.',
    /** Once, for the very first buddy. */
    tip: 'A buddy walks beside you, and walking together fills its hearts.',
  },
  team: {
    join: 'Put it on your team',
    leave: 'It is on your team. Let it take a break',
    on: '{name} is on your team for the next Cheer-Off.',
    off: '{name} takes a break.',
    full: 'Who takes a break?',
    fullText: 'Three friends make a team. Touch the one who sits down, and {name} takes the place.',
    /** For the ear, on the picture of each of the three. */
    swap: '{name} takes a break',
  },

  treats: {
    title: 'Something tasty?',
    plate: '{name}, {count} in the bag',
    favourite: '{name}, {count} in the bag. Its favourite',
    /** Said for the three little plates. */
    eaten: '{have} of {need} treats eaten today',
    full: 'Full and happy.',
    allHearts: 'All five hearts are full. It still loves a treat.',
    none: 'No treats in the bag. Wishing wells like to give some.',
  },

  level: {
    up: 'To level {level}',
    keeper: 'It grows on when you are keeper level {level}.',
    thread: '{thread} more thread. Every Brumigo you help brings some.',
    buttons: {
      one: '{count} more button. Every Brumigo you help brings some.',
      other: '{count} more buttons. Every Brumigo you help brings some.',
    },
    both: '{thread} more thread and {buttons} more buttons. Every Brumigo you help brings some.',
    most: 'It cannot shine any brighter.',
  },

  glow: {
    go: 'Glow-Up!',
    /** Said for the picture of the next form while nobody has met it. */
    surprise: 'Somebody you will meet one day',
    rightText: 'Some Brumigos never change. This one likes itself just like this.',
    step: {
      hearts: { one: '{count} heart', other: '{count} hearts' },
      day: 'By daylight',
      night: 'In the evening',
      together: 'The two of you',
      walked1km: '{distance} side by side',
    },
    how: {
      hearts: 'Treats and walks as your buddy fill them.',
      thread: 'Every Brumigo you help brings some.',
      item: 'Wishing wells hide it sometimes.',
      day: 'From early morning until five o’clock.',
      night: 'From five o’clock. It works at home, too.',
      together: 'Two thumbs: yours and somebody you love.',
      walked1km: 'It counts while it is your buddy.',
    },
    /** For the ear, behind the name of a line that is finished. */
    there: 'It is there',
  },

  more: {
    title: 'More about {name}',
    name: 'Its name',
    favourite: 'Close to my heart',
    favouriteText: 'It stays with you and never moves out.',
    photo: 'Take a picture',
    page: 'Its album page',
    home: 'Send home',
    homeText: 'To the garden of memories',
    stays: {
      favourite: 'It is close to your heart, so it stays.',
      buddy: 'Your buddy stays with you.',
      team: 'It is on your team, so it stays.',
      last: 'Somebody has to stay with you.',
    },
    ask: 'Send {name} home?',
    askText:
      '{name} moves into the garden of memories, with a suitcase full of good moments. Its album page stays for ever. You get {count} thread.',
    gone: '{name} has moved into the garden of memories.',
  },

  naming: {
    title: 'What is its name?',
    own: 'Its own name',
    dice: 'Surprise me',
    keep: 'That is its name',
    done: 'Hello, {name}!',
  },
  /** 48 names for a friend. One text: they are split at the commas. Own ones in every language, at most 14 letters each. */
  names:
    'Biscuit, Noodle, Button, Pickle, Pebble, Muffin, Waffle, Pancake, Dumpling, Crumpet, Pepper, Ginger, Olive, Peanut, Cocoa, Maple, Clover, Poppy, Daisy, Fern, Acorn, Hazel, Moss, Juniper, Cricket, Bumble, Robin, Comet, Sunny, Twinkle, Snowdrop, Puddle, Breezy, Mitten, Tassel, Patch, Doodle, Ziggy, Jellybean, Marble, Pumpkin, Snuggle, Rumble, Captain Sock, Lady Teacup, Sir Snores, Doctor Nap, Miss Moonbeam',

  glowUp: {
    ready: 'Ready, {name}?',
    two: 'Two thumbs: yours and somebody you love.',
    one: 'One thumb is there. Now the other one!',
    both: 'Hold on, both of you...',
    /** Names of the two places. */
    thumb: { big: 'One thumb', small: 'And one more' },
    hello: 'Hello, {name}!',
    newPage: 'A new page',
  },

  /** Somebody who lives somewhere else now: it was traded, or it has moved out. */
  gone: {
    title: 'It lives somewhere else now',
    text: 'Let’s see who is in the garden.',
  },
} as const;
