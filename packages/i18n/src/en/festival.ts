/**
 * Texts for the poster of a festival. Name, story and tasks of a festival are content. A poster makes people look forward: it says when a
 * festival is and that it comes back, never how many days are left or what was missed. Same keys in src/es/festival.ts.
 */
export const festival = {
  dates: 'From {from}\nto {to}',
  /** A festival of one day. */
  day: 'On {date}',
  yearly: 'Comes back every year',
  /** On the poster of the next one, while no festival is on. */
  begins: 'Begins on\n{date}',
  /** The small button beside the story. */
  listen: 'Read aloud',
  /** Said for a patch on the path, after its name and how far it is. */
  present: 'A present is waiting.',
  /** At the gate at the end of the path. */
  gate: {
    somebody: 'Somebody waits at the end of the path',
    path: '{name} waits at the end of the path',
    waiting: '{name} is waiting for you on the next walk',
    been: '{name} was happy to see you',
  },
  /** Above the Brumigos that come for this festival. */
  guests: 'They come for the festival',
  /** What there is a little more of while it is on. Without a number: it is a mood, not a discount. */
  bonus: {
    buttons: 'More buttons these days',
    thread: 'More thread these days',
    light: 'More Light from walking these days',
    hearts: 'Hearts grow more these days',
    xp: 'Keepers learn more these days',
  },
  allDone: 'All done. The festival goes on, and so do the Brumigos.',
  /** A way to the bag, only for those who have such a lantern. */
  memory: 'With a {lantern} somebody from a festival comes at any time of the year',
} as const;
