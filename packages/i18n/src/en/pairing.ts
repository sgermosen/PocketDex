/**
 * Texts for bringing one more phone into the family. Same keys in src/es/pairing.ts. Grown-ups read them late in the evening with a phone in each
 * hand: one sentence, one thing to do. The consent itself stands in docs/legal/en/parental-consent.md and nowhere else; the names of its two
 * buttons come from there.
 */
export const pairing = {
  /** Over all pages of the grown-up's phone, and the word on the door that leads there. */
  title: 'Phones',

  account: {
    title: 'First you need a family account',
    text: 'Everybody gets a chair at its table, and plays on a phone of their own.',
  },
  /** Somebody has opened it on the phone of a child. */
  notHere: {
    title: 'This works on the phone of a grown-up',
    text: 'You find it there under {family}, {grownUps}, {phones}.',
  },

  /** Our first letter has not been opened. Its other words are those of the account. */
  letter: {
    title: 'Please open our letter first',
    /** Somebody comes back from the mails, and the rooms of the grown-ups have closed meanwhile. */
    onTitle: 'Go on with the other phone?',
    onText: 'Your address is confirmed. Now you can add a child, or invite another grown-up.',
  },

  who: {
    title: 'Who will play on the other phone?',
    text: 'We show you a code for it.',
    /** Somebody has read the consent and said "Not now". */
    without: 'Nothing was stored. The other phone can play right away: open the game there.',
    noPhone: 'No phone yet',
    phones: { one: 'Has {count} phone already', other: 'Has {count} phones already' },
    add: 'Add a child',
    addText: 'A new chair at the table.',
    addFull: 'All {count} chairs for children are taken.',
    invite: 'Invite another grown-up',
    inviteText: 'With their own email address.',
    inviteFull: 'All {count} chairs for grown-ups are taken.',
  },

  child: {
    age: 'How old is your child?',
    ageText: 'The first rules follow from this. You can change them at any time.',
    little: 'A voice reads everything, and the globe is small.',
    kid: 'A grown-up starts every outing.',
    tween: 'An outing can also start alone.',
    name: 'Name and face in the game',
    nameText: 'Nobody uses a real name here.',
    otherName: 'Another name',
    otherFace: 'Another face',
    later: '{name} can change both later, on their own phone.',
    agree: 'I agree',
    notNow: 'Not now, play without it',
    /** Why the first button sleeps. */
    both: 'First tick both boxes.',
    changed: 'This text has changed. Please update the game first.',
  },

  /** Before a code for a grown-up. Whoever comes in with it may do everything, so a phone that somebody has left on the table is not enough. */
  password: {
    title: 'First your password',
    /** On the smallest phones the field and the way to a new password have to fit below it. */
    text: 'Another grown-up sees and decides everything about the children, like\u00a0you.',
    show: 'Show the code',
    /** The letter for whoever has forgotten it. A new password ends every session of this account. */
    sent: 'A letter is on its way to the address of your account. Its link works for one hour. Then sign in again on this phone with the new password.',
    /** The code has got old. */
    again: 'A code works for ten minutes. For a new one we ask for your password once more.',
  },

  code: {
    child: 'A code for {name}',
    grownUp: 'A code for a grown-up',
    /** For the ear. */
    picture: 'The code as a picture, for the camera of the other phone',
    until: 'Works until {time}',
    other: 'On the other phone',
    open: 'Open the game, and wake the lantern.',
    already: 'Touch “{button}”.',
    /** For a phone on which somebody plays already. */
    inside: 'Somebody plays there already? Then {family}, {grownUps}, “{join}”.',
    hold: 'Hold it in front of this picture, or type the letters.',
    over: 'This code is asleep',
    overText: 'A code works for ten minutes. A new one is here at once.',
    again: 'New code',
    here: '{name} sits at the table',
    hereText: 'The other phone is connected. What is found on it is safe from now on.',
  },

  /** The phone that joins. The call to dinner stands over all of its pages. */
  join: {
    title: 'To the table!',
    who: 'Who will play on this phone?',
    child: 'A child',
    childText: 'With a code from a grown-up.',
    grownUp: 'A grown-up',
    grownUpText: 'With their own email address.',

    look: 'Now look at the other phone',
    where: 'The code is there under {family}, {grownUps}, {phones}.',
    /** Both in one sentence, for the smallest phones. */
    whereInShort: 'The code is on the other phone, under {family}, {grownUps}, {phones}.',
    /** A child whose session has ended. */
    again:
      'Everything on this phone is still there. It only needs a new code. On the other phone: {family}, {grownUps}, {phones}.',
    stays: 'Everything on this phone is still there.',
    hint: 'Hold it in front of the code',
    different: 'This is a different picture. Look for the one under “{phones}”.',
    /** The camera still points at the code that was refused. */
    refused: 'This code does not fit. Let the other phone show a new one.',
    /** Somebody has come back, and the camera still points at the code that has led on. "Next" stands below. */
    before: 'This is the code from before.',
    type: 'Or type the letters',
    /** The field on a page of its own, where nothing else explains it. */
    letters: 'The eight letters below the picture',
    stray: 'There is no {letter} in our codes. Have another look.',
    count: {
      one: 'A code has eight letters, and here is {count}.',
      other: 'A code has eight letters, and here are {count}.',
    },
    have: 'I have an account',

    check: 'Is this the code on the other phone?',
    /** The second half is the only case in which this game does not go on, so it is said before. It waits on the phone and comes back when nobody is signed in. */
    comes:
      'What was found here comes along. Only when this child already plays on another phone, that game goes on here, and this one waits.',
    yes: 'Join the family',
    other: 'Another code',
    wrong: 'This code does not fit',
    wrongText: 'It is older than ten minutes, or it is one for a grown-up. Let the other phone show a new one.',
    /** Somebody has typed it, and one misread letter is more likely than everything else. */
    wrongTyped:
      'Is every letter the same on the other phone? Then it is older than ten minutes, or one for a grown-up, and you need a new one.',
    typeAgain: 'Type again',

    atTable: 'This phone sits at the table of {family}',
    atATable: 'This phone sits at a table already',
    atTableText: 'The code is for the other phone.',
    account: 'To the account',

    face: 'Who do you want to be?',
    mine: 'From this phone',
    theirs: 'From the table',
    hello: 'Hello, {name}!',
    helloText: 'You sit at the table now. What you find is safe.',
    /** This player has a game already, on another phone. */
    helloAgain: 'You sit at the table now, and your own game goes on right here.',
  },
} as const;
