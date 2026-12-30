/** Texts around all screens: tab bar, HUD, story bubbles, small notes, the page after a stumble. Same keys in src/es/shell.ts. */
export const shell = {
  tabs: {
    garden: 'Garden',
    album: 'Album',
    globe: 'Globe',
    saga: 'Journey',
    family: 'Family',
  },
  hud: {
    keeper: '{name}, Keeper level {level}',
    light: 'Light: {have} of {need}',
  },
  story: {
    readAloud: 'Read it to me',
    /** Instead of the name of a Brumigo that has not found its way out of the Mist yet. */
    misted: 'Somebody in the Mist',
  },
  /** The rooms of the grown-ups close after a while. Shown above the question that only a grown-up can answer. */
  door: {
    stillHere: 'Five minutes are over. Is a grown-up still here? Then everything stays as it is.',
  },
  /** A page or a letter that nothing on this phone can open. Below it stands the address. */
  outside: {
    title: 'This phone cannot open it. Here is the address:',
  },
  /** The camera looks for a code: an invitation, a friend, a shared globe. */
  scan: {
    why: 'To read the code this phone looks through its camera. No picture is kept, and none leaves the phone.',
    open: 'Open the camera',
    /** After a while without a code. */
    tip: 'Hold it a hand’s width away.\nBright light helps.',
    locked: 'The camera is locked for this app.',
    settings: 'Open the settings',
    stuck: 'The camera does not open right\u00a0now.',
  },
  /** Something in the app went wrong. Nothing the player did. */
  tripped: {
    title: 'I tripped. Again?',
    text: 'Everything you found is safe.',
    code: 'For your grown-up: code {code}',
  },
  /** Small notes that drop in from above. One short sentence. */
  note: {
    levelUp: 'Keeper level {level}!',
    creatureLevel: '{name}: level {level}',
    heart: '{name} likes you a little more',
    joined: '{name} moves into your garden',
    potReady: 'Something is moving in the dream pot',
    walkGoal: 'Your feet have earned a little present',
    questDone: 'Done: {quest}',
    stageDone: 'Done: {stage}',
    stageStar: 'A new star for {stage}',
    charm: 'Your {element} charm has grown',
    chime: 'The wind chime is singing',
    dusk: 'The sun is getting low. Time for the way home.',
    sleepy: 'Good night, little globe',
    /** They were met without a network, and the server could not count them. Nobody is lost: they live in the globe. */
    wentBack: {
      one: '{name} has gone back into the globe. You can meet again on a walk.',
      other: '{count} Brumigos have gone back into the globe. You can meet again on a walk.',
    },
    wentBackClock: {
      one: 'The clock was wrong, so {name} has gone back into the globe. You can meet again on a walk.',
      other: 'The clock was wrong, so {count} Brumigos have gone back into the globe. You can meet again on a walk.',
    },
  },
} as const;
