/**
 * Texts for Cheer-Offs. Same keys in src/es/match.ts. Nobody is hit, hurt or out: a guest is moved until it sits down and smiles,
 * and a friend that is tired takes a break.
 */
export const match = {
  team: {
    /** Said above the chairs. */
    ask: 'Who comes along?',
    /** Said before the guests of the Cheer-Off, for whoever only hears the page. */
    guests: 'The guests, and what they need',
    /** Said for a guest, after its name. */
    needs: '{name} needs {first} and {second}',
    seat: '{name} sits here. Touch to get up.',
    free: 'A free chair',
    friend: '{name}, level {level}, {element}',
    /** Said after a friend. */
    soft: 'Just right for somebody here',
    prickly: 'Makes somebody here grumble',
    advice: 'Wick, who fits?',
    right: '{friend} is just what {guest} needs.',
    strong: 'I would take these ones.',
    friends: 'Your friends',
  },
  play: {
    /** Before the two pictures of what the guest needs. */
    needs: 'needs',
    courage: '{name}: {percent} courage',
    cheer: 'Cheer',
    special: 'Special',
    /** Said for the special as long as it waits for its sparks. */
    sparks: 'Special, {have} of {need} sparks',
    team: 'Friends',
    snack: 'Snack',
    snackLeft: 'A snack for {name}. Still there: {count}',
    /** Said for a friend in the tray. */
    soft: 'Just right here',
    prickly: 'Makes the guest grumble',
    /** What the hand shows with the first ring. */
    ring: 'Touch when the ring is closed.',
    now: 'Now!',
    puff: 'Hug the wind',
    whirl: 'Hug the big wind',
    /** What the wind does to this friend. Said, and shown as a picture. */
    windSoft: 'This wind goes right to the heart.',
    windPrickly: 'This wind only tickles.',
    still: 'Stand still for a moment',
  },
  say: {
    soft: 'A soft cheer. That counts too.',
    happy: '{name} is happy now.',
    /** Its ribbon is half rolled in. */
    warms: '{name} begins to smile.',
    comes: 'And here is {name}.',
    /** Instead of it for the last guest of a globe. */
    guardian: '{name} looks after this globe.',
    pause: '{name} needs a break.',
    swap: 'Your turn, {name}!',
    snack: 'Mmm! That was good, {name}.',
    /** For a good cheer, in turn, so that it does not sound like a machine. */
    grade: {
      nice: { a: 'Lovely!', b: 'That sounds good!', c: 'How kind!' },
      great: { a: 'Beautiful!', b: 'What a cheer!', c: 'That was warm!' },
      perfect: { a: 'It shines!', b: 'Everybody joins in!', c: 'Like a song!' },
    },
    hug: {
      nice: { a: 'Hugged!', b: 'Got it!', c: 'A little hug!' },
      great: { a: 'What a hug!', b: 'Held tight!', c: 'A big hug!' },
      perfect: { a: 'The very best hug!', b: 'Now it is only a breeze!', c: 'As soft as a pillow!' },
    },
  },
  leave: { ask: 'Stop cheering?', text: 'Nothing is lost.', yes: 'Stop', no: 'Go on cheering' },
  end: {
    won: 'Everybody is sitting and smiling',
    presents: 'For you',
    guardian: '{name} is waiting for you on the next walk.',
    goOn: 'Go on',
    lost: 'They are not tired yet.',
    helps: '{name} would love to help.',
    sooner: 'They liked it. Next time they will sit down a little sooner.',
    later: 'Later',
  },
  empty: {
    friends: {
      title: 'A Cheer-Off needs a friend',
      text: 'Somebody is waiting for you in your globe.',
      go: 'To the globe',
    },
    closed: { title: 'First the other goals', text: 'Then the guests will be here.' },
  },
} as const;
