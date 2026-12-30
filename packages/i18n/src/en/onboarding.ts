/** Texts for the first five minutes: lantern, language, look, first friend, first walk. Same keys in src/es/onboarding.ts. */
export const onboarding = {
  /** Where somebody is who hears the game instead of seeing it: one for each of the seven scenes. */
  scene: {
    lantern: 'In the attic',
    who: 'Who is playing?',
    keeper: 'Your keeper',
    story: 'The globe on the table',
    friends: 'Three friends in the Mist',
    meeting: 'The first meeting',
    door: 'At the door',
  },
  /** The small flame talks. It has been asleep for a very long time. */
  lantern: {
    wake: 'Wake the light',
    hello: 'Oh! Hello. Did you two wake me?',
    language: 'Language',
  },
  who: {
    ask: 'I’m Wick. And who is playing?',
    /** To the page where a phone joins a family. */
    already: 'We already play',
    /** To the privacy notice for children. */
    remember: 'What we remember',
  },
  keeper: {
    ask: 'Is this you? Tap to try!',
    /** The dice roll hair and colours, never the person. */
    surprise: 'Surprise me',
    name: 'Your name in the game: {name}',
    otherName: 'Another name',
    done: 'That’s me!',
  },
  /** The parts of a keeper. Seen as pictures; the words are for ears. */
  look: {
    /** For screen readers: the row of tabs for everything that follows. */
    all: 'What you look like',
    parts: {
      body: 'Size',
      skin: 'Skin',
      hair: 'Hair',
      hairColor: 'Hair colour',
      aid: 'Helpers',
      color: 'Favourite colour',
    },
    body: { small: 'Small', medium: 'Medium', tall: 'Tall' },
    skin: {
      s1: 'Very light',
      s2: 'Light',
      s3: 'Light brown',
      s4: 'Warm brown',
      s5: 'Brown',
      s6: 'Deep brown',
      s7: 'Dark',
      s8: 'Very dark',
    },
    hair: {
      short: 'Short hair',
      bob: 'Bob',
      long: 'Long hair',
      ponytail: 'Ponytail',
      braids: 'Braids',
      curly: 'Curls',
      afro: 'Afro',
      puffs: 'Two puffs',
      buzz: 'Very short hair',
      waves: 'Waves',
      bun: 'Bun',
      bald: 'No hair',
      headscarf: 'Headscarf',
    },
    hairColor: {
      black: 'Black',
      brown: 'Brown',
      chestnut: 'Chestnut',
      ginger: 'Ginger',
      blond: 'Blond',
      grey: 'Grey',
      white: 'White',
      pink: 'Pink',
      blue: 'Blue',
      mint: 'Mint',
    },
    aid: {
      none: 'Nothing',
      glasses: 'Glasses',
      'hearing-aid': 'Hearing aid',
      wheelchair: 'Wheelchair',
    },
    color: {
      orange: 'Orange',
      red: 'Red',
      pink: 'Pink',
      violet: 'Purple',
      navy: 'Dark blue',
      blue: 'Blue',
      sky: 'Light blue',
      teal: 'Turquoise',
      green: 'Green',
      yellow: 'Yellow',
      white: 'White',
      black: 'Black',
    },
  },
  friends: {
    ask: 'Who comes with you? Touch them!',
    somebody: 'Somebody in the Mist',
    come: 'Come with us!',
  },
  /** The first meeting, everybody at the same gentle pace. */
  meeting: {
    mist: 'Look, there is {name}, in the middle of the Mist.',
    nice: 'It likes that. Look, one of them is glowing.',
    joined: '{name} comes with you!',
  },
  /** Three pictures, word by word sentence 1 of docs/legal/SAFETY_CONCEPT.md, section 6. */
  door: {
    eyes: 'Eyes up.',
    hands: 'Hand in hand at the street.',
    still: 'Stand still to play.',
    walk: 'Shall we go for a walk?',
    notToday: 'Not today',
    /** Late in the evening nobody is asked for a walk. */
    late: 'The moon is up. The globe is asleep now.',
    /** Before breakfast: the child is awake, the globe is not. */
    early: 'It is very early. The globe is still asleep.',
    goodNight: 'Good night',
    /** Opens the page "Before the first walk". */
    read: 'Before the first walk',
  },
} as const;
