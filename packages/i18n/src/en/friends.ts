/**
 * Texts for friends in other families. Nobody is pulled here: a question without an answer simply stays in its place, and a no
 * needs no reason. Same keys in src/es/friends.ts.
 */
export const friends = {
  title: 'Friends',
  /** The own code, as a picture and as eight signs. It is held out to somebody who stands beside you. */
  card: {
    show: 'Show this to somebody you\u00a0know.',
    picture: 'Your picture. Its signs are {code}.',
  },
  /** While nobody is there yet. */
  nobody: 'Friends are people we know. A grown-up says yes to each\u00a0of\u00a0them.',

  asks: {
    /** Below the name of somebody who asks. */
    question: 'Would like to be friends. Do\u00a0you know each\u00a0other?',
    yes: 'Yes, please',
    no: 'No, thanks',
    /** They have taken it back, or their grown-up has. Nobody says who. */
    gone: 'This question is not here any\u00a0more.',
  },
  /** The yes of a child is one half. The other half is said by its grown-up. */
  waiting: 'Your grown-up still says yes\u00a0or\u00a0no.',
  asked: 'Your letter is on its\u00a0way.',
  takeBack: 'Take it back',

  find: {
    button: 'Find somebody you\u00a0know',
    title: 'Somebody you\u00a0know',
    hint: 'Hold the other phone in\u00a0front\u00a0of\u00a0it.',
    read: 'We have read it together',
    grownUpTypes: 'A grown-up can type the\u00a0code',
    field: 'The eight signs',
    short: 'A code has eight signs: letters and\u00a0numbers.',
    send: 'Send the letter',
    /** Why this code does not lead to somebody. */
    code: 'Nobody has this code. Look at the picture\u00a0again.',
    own: 'That is your own picture. Hold the other phone in\u00a0front\u00a0of\u00a0it.',
    stranger: 'That is another kind of picture. The right one is on this page of the\u00a0other\u00a0phone.',
    /** The invitation with which a phone joins a family looks the same. */
    familyKey:
      'That one is for joining a family. The picture for friends is on this page of the\u00a0other\u00a0phone.',
    open: '{count} letters are on their way already. Let one arrive first, or take one\u00a0back.',
    full: 'Your table is full: {count} friends.',
  },
  sent: {
    /** A child has asked, and a grown-up on each side decides. */
    both: 'Now a grown-up says yes on both\u00a0sides.',
    /** A grown-up has asked: this side is complete. */
    other: 'Now they say yes or no on the other\u00a0side.',
    made: '{name} sits at your table\u00a0now.',
    already: '{name} is your friend\u00a0already.',
    relative: '{name} belongs to your family\u00a0already.',
    lovely: 'Lovely!',
  },

  friend: {
    gift: 'Send a gift',
    end: 'End the friendship',
    ask: 'End the friendship with {name}?',
    /** Whoever wants to get rid of somebody must not be afraid of an answer. */
    text: 'Nobody gets a message. You can start again whenever both\u00a0want\u00a0to.',
    yes: 'End it',
    no: 'Stay friends',
    ended: 'The friendship has ended.',
  },

  /** On the phone of a grown-up. */
  child: {
    title: 'Friends of {name}',
    text: 'You can end each of these friendships at any time, just as easily as you said\u00a0yes.',
    nobody: '{name} has no friends in other families\u00a0yet.',
    waits: 'Needs your yes\u00a0or\u00a0no.',
    asks: 'Would like to be friends. {kid} has not answered\u00a0yet.',
    asked: '{kid} would like to be friends. Over there nobody has answered\u00a0yet.',
    answer: 'Answer',
    end: 'End',
    no: 'Say no',
    ask: 'End the friendship between {kid} and {name}?',
  },

  /** Friends and gifts need the server. */
  guest:
    'Friends and gifts come with a family account. A grown-up makes it, and you keep everything you\u00a0have\u00a0found.',
  /** A grown-up without a confirmed address cannot sign for anybody. */
  letter: 'To our letter',
} as const;
