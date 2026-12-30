/** Texts for the handshake and the campfire. Same keys in src/es/outing.ts. */
export const outing = {
  /** Two thumbs wake the lantern. Wick talks. */
  handshake: {
    both: 'Zzz... Two thumbs, please. One big, one small.',
    one: 'Ooh, one warm thumb! Where is the other one?',
    warm: 'Mmm... so warm...',
    again: 'Still sleepy... It takes three heartbeats.',
    awake: 'I’m awake! Come on, let’s go!',
    awakeAlone: 'Just you and me, then. Eyes up! I have the light.',
    big: 'Big thumb',
    small: 'Little thumb',
    beats: 'Heartbeat {have} of {need}',
    alone: 'I walk alone today',
    /** Once a week, for the grown-up. Sentence 5 of docs/legal/SAFETY_CONCEPT.md. */
    weather: 'How is the weather? Too hot, icy or stormy: today we play at home.',
    /** In the place of the weather, when the real sun would go down before everybody is home. Sentences 10 and 11. */
    evening: {
      soon: 'The sun goes down soon. A short round today?',
      // also right after sunset and early in the morning, when "it is night" would not be true
      dark: 'The sun is asleep. Only where the street is bright, and with something that shines.',
    },
  },

  campfire: {
    /** A length that a child can see in its head. The numbers are in features/outing/long-as.ts. */
    steps: {
      title: 'Our steps',
      little: 'It was a little walk today. Little ones count too.',
      elephant: { one: 'As long as {count} elephant', other: 'As long as {count} elephants, trunk to tail' },
      bus: { one: 'As long as {count} bus', other: 'As long as {count} buses in a row' },
      whale: { one: 'As long as {count} blue whale', other: 'As long as {count} blue whales in a row' },
      pitch: { one: 'As long as {count} football pitch', other: 'As long as {count} football pitches' },
      giraffe: { one: 'As high as {count} giraffe', other: 'As high as {count} giraffes on top of each other' },
    },
    friends: {
      title: 'Who we met',
      none: 'Nobody peeked out today. But the clouds were nice.',
    },
    talk: {
      title: 'Tell each other',
      /** Whoever has walked alone. */
      atHome: 'To tell at home',
      done: 'We talked about it',
      after: 'That was a good talk. {name} heard every word.',
    },
    /** When nobody new was met. One of them is picked. */
    ask: {
      funny: 'What was the funniest thing you saw today?',
      window: 'Which window would you like to look into?',
      smell: 'What did the air smell like?',
      sound: 'Which sound did you hear most often?',
      name: 'If our street had a secret name, what would it be?',
      far: 'What would you show a friend from far away?',
      smile: 'What made you smile today?',
    },
    /** Only when something has happened in the globe. One line is told on the card, a longer story opens. */
    story: {
      title: 'A story for tonight',
      more: 'And then?',
    },
    thanks: {
      title: 'Thank you',
      together: 'You two took good care of the light today.',
      alone: 'You took good care of the light today.',
      trail: 'Outing number {count} on your Family Trail',
    },
    /** The last picture before the phone goes away. */
    night: {
      title: 'Good night, phone.',
      text: 'The light stays with you.',
    },
  },
} as const;
