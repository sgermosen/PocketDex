/**
 * Texts for the page on which a grown-up says yes or no to a child. Same keys in src/es/approvals.ts.
 * The title is the one of the door that leads here: `parents.door.questions`. Yes and no weigh the same.
 */
export const approvals = {
  friend: '{kid} would like to be friends\u00a0with {other}.',
  trade: '{kid} would like to trade\u00a0with {other}.',
  /** The grown-up who is asked is the one on the other side, too. */
  tradeWithYou: '{kid} would like to trade with\u00a0you.',
  /** A question of a newer game: only the server knows what it is about. */
  newer: 'After an update this phone can show what {kid} would like.',
  /** Beside each of the two in a trade. */
  moves: 'Moves to {name}',
  movesToYou: 'Moves to you',
  /** Below it, when somebody loses a part of its level there. */
  begins: 'Begins at level {level}',
  /** Somebody of another family who is a friend already. */
  know: 'Only say yes when you know this\u00a0family.',
  /** Somebody new. The name is an invented one, so nobody can see from it who it is. The letter of the server says the same. */
  knowFirst: 'Only say yes when you know this family. Ask them first: is {other}\u00a0yours?',
  /** What this yes opens for everybody at both tables. */
  cheer: 'Then both families can also cheer together,\u00a0live.',
  yes: 'Yes',
  no: 'No',

  saidYes: 'Done. {kid} sees it right\u00a0away.',
  saidNo: 'Tell {kid} why. It sounds better from\u00a0you.',
  answered: 'Somebody has already answered.',

  nobody: 'No question is waiting.',
  nobodyText: 'When a child asks for something, it\u00a0is\u00a0here.',
  onPhone: 'This works on the phone of\u00a0a\u00a0grown-up.',
} as const;
