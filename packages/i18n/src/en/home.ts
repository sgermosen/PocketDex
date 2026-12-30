/** Texts for the globe, the screen where a family is while it walks. Read in a second, in the middle of a street. Same keys in src/es/home.ts. */
export const home = {
  asleep: {
    hello: 'Shh, everybody is asleep. Shall we wake the lantern?',
    fullDay: 'That was a full day. Good night!',
    go: 'Start our walk',
    garden: 'To the garden',
  },
  walk: {
    /** Said instead of a sun on its way. Never minutes. */
    daylight: { much: 'Plenty of daylight', half: 'Half of the daylight is left', little: 'Little daylight is left' },
    live: 'The live map is on',
    campfire: 'To the campfire',
    goHome: 'Go home now? The light comes with us.',
  },
  near: {
    somebody: 'Somebody is there',
    away: 'about {distance} away',
    here: 'right beside you',
    hello: 'Say hello',
    closer: 'A few steps closer',
    goThere: 'Go there',
    nobody: 'Walk a little. Somebody always comes by.',
    wander: 'Wander a little',
    standStill: 'First we stand still. Then we play.',
    trail: '{name} waits {distance} further on',
    /** Nobody has seen it without its Mist yet, so nobody says its name. */
    trailInMist: 'It waits for you {distance} further on',
    /** Whoever has waited for this family: at the end of its trail, after "Later", after a Cheer-Off. */
    there: 'There it is!',
  },
  well: {
    title: 'A wishing well',
    open: 'Open the well',
    rests: 'It fills up. Ready at {time}',
    found: 'Look what came up!',
  },
  ways: {
    title: 'How shall we walk?',
    steps: 'The phone counts your steps. It does not know where you are.',
    gps: 'The map follows you through your real streets. Where you are stays on this phone.',
    stroll: 'Touch the map, and your Keeper walks. For rainy days.',
    locked: 'A grown-up can switch this on.',
  },
  /** For the grown-up: a nest, a building site, a bank that has broken away. Calm, and nobody has done anything wrong. */
  notHere: {
    ask: { title: 'Is a place here not safe?', text: 'A grown-up can keep everybody away from it.' },
    forget: { title: 'Forget my quiet places', text: 'Then somebody may wait there again.' },
    forgotten: 'Somebody may wait there again.',
    title: 'Who waits there?',
    hint: 'Choose who stands at the place. Then nobody waits there any more.',
    /** Distance, then where: "about 40 m, to the left". */
    where: 'about {distance}, {side}',
    side: { ahead: 'straight ahead', right: 'to the right', behind: 'behind you', left: 'to the left' },
    button: 'Nobody waits here',
    nobody: { title: 'Nobody waits close by', text: 'So nobody runs there. When you come closer, look again.' },
    done: { title: 'Done, on this phone', text: 'Tell us, too, then it is true for everybody.' },
    tell: 'Tell us',
    back: 'Back to our walk',
  },
  trouble: {
    tooFast: 'We wait until you walk again. Never play while riding or driving.',
    outside: 'Here our globe ends. Shall we turn round?',
    asking: 'The phone asks if I may feel your steps.',
    denied: 'I cannot feel your steps.',
    /** The same for the live map. */
    place: {
      asking: 'The phone asks if the map may see where we are.',
      denied: 'The map cannot see where we are.',
    },
    /** Somebody has said no, but the phone would show its question again. */
    askAgain: 'Ask once more',
    phoneSettings: 'Settings of the phone',
    noMap: 'We have no streets here on our map yet. So we count steps.',
    countSteps: 'Count steps',
    weak: 'I cannot see the sky well.',
    /** Said once, twenty minutes before the real sunset. Never a time. */
    dusk: 'Soon it gets dark. Shall we walk home?',
    /** Sentence 7 of docs/legal/SAFETY_CONCEPT.md. Once in a walk, and never a number. */
    battery: 'The battery is getting sleepy. Let us keep the rest for calling.',
    /** The account does not know this phone any more, and the days that it had from there are used up. Never why, and nobody did it. */
    thread: 'The thread to your family has come off. A grown-up can tie it on again.',
  },
  sunset: {
    home: 'Time to walk home. The light comes with us.',
    more: '15 more minutes',
  },
  tip: 'The map is a picture, not a guide. Take any safe path: friends turn up everywhere.',
  side: {
    quests: 'Quests',
    bag: 'Bag',
    letter: 'A letter for your grown-up',
  },
} as const;
