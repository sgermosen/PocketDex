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

  /** First on the page, because the usual rules follow from it. Only the three ages of children are offered. */
  age: {
    title: 'Age group',
    text: 'The usual rules and the walking goals follow from it.',
    /** The phone of a guest who plays as a grown-up. */
    adult: 'A grown-up plays on this phone. Is it a child? Then choose the age here.',
    /** The question shows the figure of this age. */
    ask: '{age}?',
    askText:
      'The rules and the walking goals follow the new age. What you have set yourself stays when it is stricter.',
    /** For a child that is older than we thought. */
    askOlder:
      'The walking goals follow the new age. The rules stay as they are now, because nothing gets looser by itself. You can change each of them below.',
    /** There is no way back on this page: a child could take it as well. */
    askChild:
      'From then on a child plays on this phone, with the rules of this age. Only a family account makes it the phone of a grown-up again.',
    yes: 'Change it',
  },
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
    noPlace: 'The phone says no',
    noPlaceText: 'The live map needs the position. You can allow it in the settings of the phone.',
  },

  usual: {
    button: 'Back to the usual rules',
    ask: 'Back to the usual rules for this age?',
    text: 'All rules of {name} go back to how they were at the beginning. Purchases stay as they are.',
    yes: 'Yes, the usual rules',
  },

  money: {
    title: 'Money, for the whole family',
    purchases: 'Purchases',
    onText: 'Only grown-ups can buy, and the phone asks them every time.',
    offText: 'Nobody can buy anything with real money.',
    ask: 'Up to how much a month?',
    askYes: 'Allow purchases',
    limit: 'Limit for one month',
    upTo: 'Up to',
    less: 'Less',
    more: 'More',
    dollars: 'US dollars a month, for the whole family.',
    /** What that is in the money of this app store, for example "MX$197". */
    about: 'Here that is about {price}.',
    /** A higher limit waits for one night. */
    tomorrow: 'From tomorrow, {time}. Until then the limit is {now}.',
    today: 'From today, {time}. Until then the limit is {now}.',
  },
} as const;
