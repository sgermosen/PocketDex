/**
 * Texts for the page on which a grown-up says yes or no to a child. Same keys in src/es/approvals.ts.
 * The title is the one of the door that leads here: `parents.door.questions`. Yes and no weigh the same.
 */
export const approvals = {
  friend: '{kid} would like to be friends with {other}.',
  trade: '{kid} would like to trade with {other}.',
  /** A question of a newer game: only the server knows what it is about. */
  newer: 'After an update this phone can show what {kid} would like.',
  /** Above the two of a trade. */
  moves: { out: 'Moves to {name}', in: 'Moves to {name}' },
  know: 'Only say yes when you know this family.',
  yes: 'Yes',
  no: 'No',

  saidYes: 'Done. {kid} sees it right away.',
  saidNo: 'Tell {kid} why. It sounds better from you.',
  answered: 'Somebody has already answered.',

  nobody: 'No question is waiting.',
  nobodyText: 'When a child asks for something, it is here.',
  onPhone: 'This works on the phone of a grown-up.',
} as const;
