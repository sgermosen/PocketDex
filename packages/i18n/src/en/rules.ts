/**
 * Texts for the rules that a grown-up sets for each player: one plain sentence for every rule, exactly as it is set now. Same keys in
 * src/es/rules.ts. *Rules*, *Purchases* and *Gentle mode* are quoted in docs/legal: change all of them or none.
 */
export const rules = {
  title: 'Rules',
  atOnce: 'Every change counts at once.',
  /** Spoken, for the row of faces on top. */
  whose: 'Whose rules?',
  /** The phone of a child: the same page, only to read. */
  child: 'Your grown-ups decide this. You may ask them.',
  on: 'On',
  off: 'Off',

  time: {
    title: 'Time',
    day: 'Time for one day',
    dayText: 'After {time} the sun of the globe sets. Garden and album stay open.',
    dayNone: 'No limit',
    dayNoneText: 'As many outings as you like. Each one still ends at the campfire.',
    outing: 'Time for one outing',
    /** An outing that has already begun keeps its length. */
    outingText: 'Every new outing: {time}, then the campfire. A grown-up can add {more} on the way.',
  },
  quiet: {
    title: 'Quiet hours',
    text: 'From {from} to {to} the globe sleeps.',
    none: 'The globe is awake all day and all night.',
    from: 'From',
    to: 'To',
    earlierFrom: 'Begin earlier',
    laterFrom: 'Begin later',
    earlierTo: 'End earlier',
    laterTo: 'End later',
  },
  place: {
    title: 'Where, and with whom',
    size: 'Size of the globe',
    sizeText: 'The world of {name} ends after {distance}, about {minutes} on foot.',
    two: 'Start with two',
    twoOn: 'Every outing starts when a big and a small finger press together.',
    twoOff: 'An outing can also start with one finger.',
    trading: 'Trading',
    family: 'Family',
    familyText: 'Only in the family.',
    approved: 'Friends',
    approvedText: 'With the family, and with friends after a yes from both families.',
    none: 'Off',
    noneText: 'Nobody trades. Everybody keeps their own Brumigos.',
  },
  ways: {
    title: 'Ways to walk',
    steps: 'Counts steps. Asks for nothing else.',
    stroll: 'Walks on the map with a finger, for rainy days.',
    gps: 'Shows where you walk. The position stays on this phone.',
    /** The live map of another grown-up. */
    gpsOther: 'Shows {name} the way. The position stays on that phone, and it asks on the next walk.',
    last: 'One way to walk always stays on.',
    gentle: 'Gentle mode',
    gentleText: 'For legs that need rest: the way on the map counts fully. Nobody asks why.',
    /** The phone has said no to the live map. */
    noPlace: 'The phone keeps its position to itself',
    noPlaceText: 'The live map needs it. You can allow it in the settings of the phone.',
  },

  usual: {
    button: 'Back to the usual rules',
    ask: 'Back to the usual rules for this age?',
    text: 'All rules of {name} go back to how they were at the beginning. Purchases stay as they are.',
    yes: 'Go back',
  },

  money: {
    title: 'Money, for the whole family',
    purchases: 'Purchases',
    onText: 'Only grown-ups can buy, and the phone asks them every time.',
    offText: 'Nobody can buy anything with real money.',
    ask: 'Up to how much a month?',
    askYes: 'Switch on',
    limit: 'Limit for one month',
    less: 'Less',
    more: 'More',
    /** The number above is in US dollars, like the limit that we store. */
    dollars: 'US dollars a month, for all of you together',
    /** What that is in the money of this app store, for example "MX$197". */
    about: 'Here that is about {price}.',
    /** A higher limit waits for one night. */
    tomorrow: 'From tomorrow, {time}. Until then the limit is {now}.',
    today: 'From today, {time}. Until then the limit is {now}.',
  },
} as const;
