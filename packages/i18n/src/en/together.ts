/**
 * Texts for family parties, Family Cheer-Off and picture messages. Same keys in src/es/together.ts. Nobody is told that others wait, how
 * long something takes or who cheered most.
 */
export const together = {
  title: 'Cheer together',
  /** Whoever plays without an account. */
  guest: {
    text: 'Everybody needs a phone, and the phones need to know each other. A grown-up can do that.',
    go: 'Connect the phones',
    login: 'Sign in again',
  },
  alone: 'Cheer alone',
  door: {
    ask: 'Do you lay the table, or does somebody else?',
    create: 'Lay the table',
    createText: 'You get four pictures. Show them to the others.',
    join: 'I know the four pictures',
    joinText: 'Touch the same ones, and you sit at the table.',
  },
  pad: {
    ask: 'Which four pictures?',
    /** One of the four empty places above the pictures. */
    slot: 'Place {number}',
    back: 'Take the last one away',
    knocks: 'Knock, knock...',
  },
  /** One picture for every sign of a code, for ever. The letter stands below it. */
  sign: {
    B: 'Balloon',
    C: 'Candle',
    D: 'Dice',
    F: 'Fireworks',
    G: 'Glasses',
    H: 'Hat',
    J: 'Jar',
    K: 'Key',
    M: 'Moon',
    N: 'Snowman',
    P: 'Paw',
    Q: 'Mug',
    R: 'Rocket',
    S: 'Sun',
    T: 'Camera',
    V: 'Envelope',
    W: 'Watch',
    X: 'Parcel',
    Y: 'Ice pop',
    Z: 'Pumpkin',
    '2': 'Umbrella',
    '3': 'Strawberry',
    '4': 'Cloud',
    '5': 'Drop',
    '6': 'Apple slice',
    '7': 'Crown',
    '8': 'Popcorn',
    '9': 'Sofa',
  },
  /** Codes of the live line. Whatever is not here gets common.network.problem. */
  problem: {
    code: 'Nobody has these pictures. Look at them once more.',
    forbidden: 'Only family and friends sit at this table. A grown-up can make you friends.',
    full: 'All four chairs are taken. Lay a second table.',
    slowDown: 'That was very quick. Take a breath and try again.',
    notReady: 'Somebody needs a moment longer.',
    notFound: 'There is no Cheer-Off here.',
    invalid: 'Choose your friends once more.',
  },
  table: {
    people: 'Who sits here',
    you: 'You',
    free: 'A free chair',
    host: '{name} has laid the table',
    ready: '{name} is ready',
    /** Before the names of the four pictures, for the ear. */
    code: 'The pictures of this table',
    sayCode: 'Say the pictures',
    show: 'Show somebody the four pictures.',
    guests: 'These guests come',
    choose: 'Whom do we cheer for?',
    waits: '{name} chooses the guests.',
    none: 'Whoever has a Cheer-Off open lays the table.',
    team: 'Your friends',
    change: 'Swap',
    changeTeam: 'Choose other friends',
    chosen: 'These come along',
    noTeam: 'First you need a friend. Somebody is waiting in your globe.',
    readyGo: 'We are ready',
    readyOn: 'Ready!',
    readyOff: 'Choose again',
    start: 'Start',
    says: '{name} says when it starts.',
    soon: 'When everybody has a check mark, you start.',
  },
  play: {
    /** While the own friends rest. */
    rest: 'Your friends take a break. Cheer the others on!',
    others: 'At the table',
  },
  emote: {
    open: 'Send a picture',
    close: 'Close the pictures',
    /** For the ear. */
    from: '{name}: {words}',
  },
  line: {
    looking: 'Wick is looking for the line...',
    away: 'The postman is asleep. The others go on, and you can come back.',
    home: 'Home',
    needs: 'This needs a connection. Alone it works without one.',
  },
  leave: {
    ask: 'Leave the table?',
    text: 'The others go on.',
    /** Nobody else has sat down yet. */
    alone: 'Then these four pictures are gone.',
    yes: 'Leave',
    no: 'Stay',
  },
  end: {
    won: 'Everybody is sitting and smiling',
    lost: 'They are not tired yet',
    /** It ended while the phone was in a tunnel. */
    over: 'The Cheer-Off is over',
    overText: 'Ask the others how it was!',
    presents: 'For you',
    guardian: '{name} is waiting for you on the next walk.',
    thanks: 'Thank you for helping',
    helps: '{name} would love to help.',
    sooner: 'They liked it. Try it again with other friends.',
    done: 'Done',
    again: 'One more together',
  },
} as const;
