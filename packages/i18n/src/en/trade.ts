/**
 * Texts for trades. Same keys in src/es/trade.ts.
 * Nobody is hurried, nobody has to explain a no, and no word says what somebody is worth: no "good trade", no comparison.
 */
export const trade = {
  title: 'Trade',
  begin: 'Trade',
  /** One line for each table on the list. The faces stand beside it. */
  line: {
    answer: '{name} shows you\u00a0somebody.',
    /** This player has just answered. */
    look: 'Do you both like\u00a0it?',
    nod: '{name} has answered. Look\u00a0who\u00a0is\u00a0there.',
    nodToo: '{name} has\u00a0nodded.',
    waitAnswer: '{name} is\u00a0choosing.',
    waitNod: '{name} is still\u00a0looking.',
    grownUp: 'Now a grown-up says yes\u00a0or\u00a0no.',
    done: '{species} lives with\u00a0you\u00a0now.',
    cancelled: 'Not this time. Everybody stayed\u00a0at\u00a0home.',
    expired: 'The trade has gone to sleep. Nobody has lost\u00a0anything.',
  },
  before: 'Before',
  /** For the ear, after the name of whoever sits there. */
  empty: 'The hand is still empty.',
  nodded: 'Has nodded.',

  whom: 'With whom?',
  choose: 'Who may move?',
  stay: 'Your team, your buddy, favourites and your first friend always\u00a0stay.',
  show: 'Show it to {name}',
  /** On a narrow phone a long name would be cut, and the face on the button says the same. */
  showIt: 'Show it',
  /** Everybody who is at home belongs to those who stay. */
  nobodyFree: 'Everybody stays with\u00a0you.',

  /** Four lights above the table, in the order in which they go on. */
  light: { show: 'Show', answer: 'Answer', nod: 'Both nod', grownUp: 'Grown-up nods' },
  /** For the ear: "Answer, now". */
  lit: { on: 'done', now: 'now', off: 'later' },
  /** In place of "Level 18" below a Brumigo that this player cannot lead so far yet. */
  levelWithYou: 'Level {level} with you',
  wish: '{name} would like {species}.',
  until: 'On the table until {day}.',
  /** The big step on the table. */
  answer: 'Choose a Brumigo',
  nod: 'Nod',
  /** Only for a grown-up whose own child sits on the other side. It leads to the page with the question. */
  sign: 'Say yes or\u00a0no',
  notThisTime: 'Not this time',
  /** Before the nod. {mine} and {theirs} are species. */
  honest: {
    title: 'Do you both like\u00a0it?',
    text: '{mine} moves in with {name}. {theirs} moves in with you: without its name, and it gets to know you from the start. Your page in the album\u00a0stays.',
    /** The same when {theirs} loses a part of its level with this player, and when {mine} does with the other one. */
    less: '{mine} moves in with {name}. {theirs} moves in with you without its name. It begins at level {level} and gets to know you from the start. Your page in the album\u00a0stays.',
    lessThere:
      '{mine} moves in with {name} and begins at level {level} there. {theirs} moves in with you: without its name, and it gets to know you from the start. Your page in the album\u00a0stays.',
    notYet: 'Not yet',
  },
  changed: 'Look, there is somebody else on the table\u00a0now.',
  newer: 'Somebody from a newer game lies here. It shows its face after the next\u00a0update.',

  arrived: '{species} moves in with\u00a0you.',
  look: 'Look at it',
  lovely: 'Lovely!',

  off: 'Trading is switched\u00a0off.',
  offText: 'A grown-up can change it in\u00a0the\u00a0rules.',
  onlyFamily: 'You trade with your\u00a0family.',
  onlyFamilyText: 'Trades with friends outside the family: a grown-up can allow\u00a0them.',
  nobody: 'First somebody sits down at\u00a0your\u00a0table.',
  guest: 'Trades come with a family account. A grown-up makes it, and you keep everything you\u00a0have\u00a0found.',

  no: {
    busy: '{count} offers are on the table already. Take one back\u00a0first.',
    notReady: 'That is not possible with {name} right\u00a0now.',
    dailyCap: '{count} trades are enough for one\u00a0day.',
    taken: 'It lies on another table\u00a0already.',
    gone: 'Nobody sits at this table any\u00a0more.',
  },
} as const;
