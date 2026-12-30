/**
 * Texts for the sticker album and the page of one Brumigo. Same keys in src/es/album.ts.
 * Empty places make curious: never how many are missing, never "only until", and nobody is sent out.
 */
export const album = {
  // both stand in one line between the arrows of the smallest phone
  friends: { one: '{count} Brumigo lives here', other: '{count} Brumigos live here' },
  nobody: 'Room for all your friends',
  bookmarks: 'Bookmarks',
  festivals: 'Festivals',
  /** Of a festival that is switched off: its name is not in the content then. */
  someFestival: 'Festival friends',
  dates: '{from} to {to}',
  page: 'Page {page} of {pages}',
  turn: { back: 'Turn back', next: 'Turn the page' },
  asleep: {
    /** Said for the bookmark of a globe that cannot be opened yet. */
    label: '{globe}, still asleep',
    text: '{globe} wakes up when {before} shines again.',
    alone: '{globe} is still asleep.',
  },
  /** Said for a sticker that has no name yet. */
  sticker: { misted: 'Somebody in the Mist. {clue}', shape: 'Nobody here yet. {clue}' },
  loading: 'The colours are on their way',
  postman: 'The postman is asleep. The colours come later.',

  clue: {
    guardian: 'Guards {globe}. The journey leads to it.',
    legendAsleep: 'When {globe} shines again, it comes out at the edge of the globe.',
    legendAwake: 'Now and then it walks along the edge of {globe}.',
    festivalLegend: 'Waits at the end of the path of {festival}.',
    festival: '{festival}, from {from} to {to}. It comes back every year.',
    /** A festival of a single year. */
    festivalOnce: '{festival}, from {from} to {to}.',
    someFestival: 'It comes along with a festival.',
    grows: '{name} can grow into this one.',
    present: 'A present of the journey.',
    ring: {
      porch: 'It likes to be close to the porch.',
      meadow: 'It likes the meadow, a little way from home.',
      edge: 'It feels at home at the edge of the globe.',
    },
    /** More often then, not only then. */
    daypart: {
      dawn: 'Early morning is its favourite time.',
      day: 'The bright day is its favourite time.',
      dusk: 'The evening light is its favourite.',
      night: 'It loves the dark. Sometimes it is up by day, too.',
    },
  },

  species: {
    /** Title of the page of somebody who is no friend yet. */
    who: 'Who could this be?',
    number: 'No. {number}',
    listen: 'Read aloud',
    before: 'Before',
    today: 'Today',
    softSpots: 'Its soft spots',
    /** Below the soft spot that no other Brumigo has for this reason. */
    ownSpot: 'Only {name} has this one',
    treat: 'Favourite treat',
    home: 'Where it likes to be',
    clue: 'A little clue',
    family: 'Its family',
    /** Said for a member of the family that nobody has met. */
    somebody: 'Somebody you will meet one day',
    shimmer: 'Shimmering colours',
    own: 'Lives with you',
    talk: 'Talk about it',
    talked: 'We talked about it',
    after: 'You talked about it',
  },
  unknown: {
    title: 'This page is not in our album yet',
    text: 'It comes along with the next Mirabrilla.',
    back: 'Back to the album',
  },
} as const;
