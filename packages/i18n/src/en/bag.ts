/** Texts for the bag and what things do. The names of the things are content. Same keys in src/es/bag.ts. */
export const bag = {
  title: 'Your bag',
  /** What the things in it are good for. A picture stands beside it. */
  pocket: {
    lantern: 'For the lantern',
    walk: 'For the walk',
    rainy: 'For rainy days',
    treats: 'Treats',
    seeds: 'Dream seeds',
    keepsakes: 'Keepsakes',
  },
  /** Helpers at work. Never how long: a ribbon shows it, and nothing is lost when it ends. */
  running: {
    helps: '{name} is helping you',
    rests: 'It goes on with your next walk.',
  },
  /** The one big button. */
  use: 'Use',
  feed: 'Feed {name}',
  plant: 'Plant it',
  showTo: 'Show it to {name}',
  whoComes: 'Who shall come?',
  openGate: 'Open the gate',
  /** For the ear: the friends whose pictures stand beside the heart. */
  lovedBy: 'Loved by {names}',
  /** A seed that is no secret. */
  asleepInside: '{name} is asleep inside.',
  /** Why it stays in the bag for now. */
  why: {
    walk: 'First we go for a walk. Then it can help.',
    /** Things for a rainy day. */
    home: 'First we wake the lantern. We can stay at home.',
    full: 'Your lantern is full to the brim. Keep it for later.',
    gate: 'There is no gate to open right now. Keep it for another day.',
    visitors: 'Somebody is waiting for you already. Say hello first.',
    running: 'Another chime is still singing. One song at a time.',
    nobody: 'Soon you will meet somebody who loves this.',
    keepsake: 'It is safe in here until a very special Glow-Up.',
  },
  /** For a moment, right after it was used. */
  did: {
    light: 'Look how your lantern glows!',
    chime: 'Can you hear it? Now keep walking.',
    boost: 'Now it helps you.',
    finder: 'Now look around you!',
    gate: 'The gate is open!',
  },
  /** Three visitors, known before a Cloud Ride is used. */
  guests: {
    touch: 'Touch the one you would like to see.',
    friend: 'A friend',
    invite: 'Invite {name}',
    free: 'This ride is a present.',
  },
  key: {
    title: 'Open the gate?',
    text: 'It opens this gate as if you had walked {distance}. The metres count nowhere else.',
  },
  empty: {
    title: 'Still empty',
    text: 'Wishing wells like to fill it.',
  },
} as const;
