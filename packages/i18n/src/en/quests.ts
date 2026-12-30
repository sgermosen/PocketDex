/**
 * Texts for the board with the quests that wait. The names of the quests are content; the title of the board is home.side.quests.
 * No day, no clock, no hurry: a quest waits for as long as it takes. Same keys in src/es/quests.ts.
 */
export const quests = {
  waiting: 'They wait for you.',
  forTwo: 'For two',
  /** The big button. One touch, one quest. */
  collect: 'Collect',
  swap: {
    /** Said for the small arrow on a card. */
    label: 'Something else instead of {quest}',
    /** Asked when the quest has been started already. */
    title: 'Something else instead?',
    text: 'The start you made stays with the old one.',
    yes: 'Something else',
  },
  /** The card on which every third quest of one's own sews the last button. */
  card: '{have} of {need} buttons on the card',
  /** Said together with `card`: what the card is good for. */
  fullCard: 'A full card brings a present.',
  family: 'All of us together',
  /** Door to the page of the family, where the same quest stands as a jar. */
  table: 'To the kitchen table',
  allDone: 'All done. The next ones come along with the next walk.',
} as const;
