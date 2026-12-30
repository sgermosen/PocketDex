/** Texts for the page on which a grown-up puts the globe over the own streets, and decides whether to trust us. Calm and exact. Same keys in src/es/placeGlobe.ts. */
export const placeGlobe = {
  title: 'Where the globe stands',

  first: {
    title: 'A globe over your streets',
    text: 'The streets inside the glass become the streets in\u00a0the\u00a0game.',
    promise: 'The place stays on this phone. We never get to know it.',
    here: 'Here, where we are',
    town: 'Find our town',
    copy: 'Copy from another phone',
  },
  /** Exactly what docs/legal/en/privacy-notice.md says, in fewer words. */
  leaves: {
    open: 'What is sent?',
    title: 'Never the place of\u00a0your\u00a0globe',
    text: 'To draw the streets, this phone asks our server for large squares of the map, each about 5 to 10 kilometres wide, and gives no name and no account. That says which town, not which street. An account only gets a number from 0 to 63: it says which creatures are common there.',
    more: 'Read all about it',
  },

  here: {
    title: 'Here, where we are',
    once: 'This phone looks once where it is, and then not\u00a0again.',
    stays: 'What it finds out stays in it. The map opens there, and you choose the exact\u00a0spot.',
    look: 'Look once',
    looking: 'Looking…',
    window: 'It is quicker by a window or outside.',
  },
  town: {
    title: 'Find our town',
    /** The question of the phone was answered with "no". */
    denied: 'No problem',
    deniedText: 'Your town is enough. Type its name.',
    lost: 'Not this time',
    lostText: 'This phone cannot tell where it is right now. Your town is enough.',
    settings: 'Allow it in the settings',
    field: 'The town, or a larger one close by',
    /** The list is inside of the app. */
    quiet: 'The list is on this phone. Nobody hears what\u00a0you\u00a0look\u00a0for.',
    near: '{country}, near {town}',
    nothing: 'It is not in our list',
    nothingText: 'Take the next larger town. From there you can move\u00a0the\u00a0map.',
  },

  map: {
    find: 'Now move the map until the middle is where you usually start. It does not have to be your\u00a0front\u00a0door.',
    stands: 'Here it stands. Move the map if it should stand somewhere\u00a0else.',
    /** For the ear. */
    picture: 'Map with the glass in the middle',
    north: 'Further north',
    east: 'Further east',
    south: 'Further south',
    west: 'Further west',
    coming: 'The streets are on their way.',
    missing: 'The streets are not here yet. You can place the globe all\u00a0the\u00a0same.',
    /** Not a matter of the connection: nobody has made it. */
    none: 'We have no map of this place yet. The globe can stand here all\u00a0the\u00a0same.',
    size: 'Size of the globe',
    reach: {
      one: '{distance}, about {count} minute to\u00a0the\u00a0edge',
      other: '{distance}, about {count} minutes to\u00a0the\u00a0edge',
    },
    /** On the map, at the line where the rules of a player end earlier than the globe. */
    own: '{name}: up\u00a0to\u00a0{distance}',
    /** Button, leads to the page where that can be changed. */
    rules: 'Rules of {name}',
    place: 'Place it here',
    leave: 'Leave it where it was',
    elsewhere: 'Put it somewhere else',
    show: 'Show the code',
    showText: 'So that another phone gets the same globe.',
  },

  stands: {
    title: 'Your globe stands.',
    text: 'Now your own streets are waiting.',
    meadow: 'The streets come as soon as there is a connection. Until then it\u00a0is\u00a0a\u00a0meadow.',
    none: 'We have no map of this place yet. Until then it\u00a0is\u00a0a\u00a0meadow.',
    /** Below it: why. */
    newCode: 'Show the new code',
    others: 'The other phones of the family still have the old globe.',
    go: 'To the globe',
  },
  /** The fourth move of a day. Nothing has changed. */
  enough: {
    title: 'It stays where it was',
    /** Three times placed and taken away: there is nothing that could stay. */
    none: 'Enough for today',
    text: 'The globe has moved three times today. Tomorrow it can move\u00a0again.',
  },

  code: {
    title: 'For another phone',
    careful: 'This code knows where your globe is. Only let phones of your family scan it, and take no photo of it.',
    how: 'The other phone opens the same page and touches “Copy from another\u00a0phone”.',
    /** For the ear. */
    label: 'Code with the place of your globe',
    covered: 'The code is covered, so that nobody scans it in\u00a0passing.',
    again: 'Show it again',
  },
  copy: {
    title: 'Copy from another phone',
    hint: 'Hold it over the code on the other\u00a0phone',
    where: 'The other phone opens the same page and touches “Show the code”.',
    not: 'This is not a globe.',
    ask: 'Put the same globe on this phone?',
    askText: 'Then both phones walk in the same streets and meet the same\u00a0Brumigos.',
    yes: 'Yes, the same one',
    without: 'Without a code',
  },

  away: {
    button: 'Take the globe away',
    ask: 'Take the globe away?',
    text: 'This phone forgets the place, and you play in the meadow. All\u00a0friends\u00a0stay.',
    yes: 'Take it away',
    title: 'Now you play in\u00a0the\u00a0meadow.',
    done: 'All friends stay.',
  },
} as const;
