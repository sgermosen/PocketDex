/**
 * Texts for sign-up, log-in, the first letter, the page about the account, export and deletion. Same keys in src/es/account.ts.
 * *Account*, *Delete* and *Keep my account* are quoted in docs/legal/en/delete-your-account.md and in our letters: change all of them or none.
 */
export const account = {
  title: 'Account',

  /** A guest looks around. */
  choose: {
    title: 'A family account?',
    text: 'Without an account everything works, and the game lives only on this phone.',
    make: 'Make a family account',
    makeText: 'The game comes back when a phone breaks.',
    have: 'We have one already',
    haveText: 'Sign in with your email address.',
    join: 'Join a family with a code',
    joinText: 'Somebody of your family shows it to you.',
    forget: 'Delete the game on this phone',
  },
  forget: {
    ask: 'Delete the game on this phone?',
    text: 'All friends, the album and the place of the globe go away. They are nowhere else, so nobody can bring them back.',
    yes: 'Delete',
  },

  register: {
    title: 'A new account',
    /** For the ear: the row of dots above the page. */
    step: 'Page {have} of {need}',
    make: 'Make the account',
    /** Page 1. */
    why: 'What it is good for',
    whyBreaks: 'A phone breaks or gets lost, and your friends are still there.',
    whyPhones: 'Everybody in the family plays on their own phone.',
    whyTogether: 'Friends, trades and purchases become possible.',
    stored: 'What we store',
    storedAddress: 'Your email address. It is locked away, and we write only when it matters.',
    storedPassword: 'Your password, in a form that nobody can read.',
    storedGame: 'Your game: Brumigos, album, metres and minutes. Never where you walk.',
    chair: 'You take a chair in the family that gave you this code.',
    /** Page 2. Neutral on purpose: nothing says which answer is the right one. */
    yearTitle: 'When were you born?',
    yearText: 'We look at it once and do not store it.',
    year: 'Year of birth',
    yearWrong: 'Four digits, please.',
    yearNever: 'That year cannot be right. Have another look.',
    /** Page 3. */
    addressTitle: 'How do you sign in?',
    /** Page 4. */
    termsTitle: 'One last thing',
    termsText: 'You can read both right here, in plain words.',
    /** Under 18. The only way from here leads back into the game. */
    noTitle: 'This one is for a grown-up',
    noText: 'A grown-up has to do this. The game goes on without an account.',
    noBack: 'Back to the game',
  },
  terms: {
    box: 'I have read the {terms} and the {privacy}.',
    terms: 'terms of use',
    privacy: 'privacy notice',
  },
  field: {
    email: 'Email address',
    emailWrong: 'Something is missing here. It looks like name@example.com.',
    password: 'Password',
    passwordHint: 'At least {min} signs. Three words that make you laugh are easy to remember.',
    passwordShort: {
      one: '{count} more sign and it is long enough.',
      other: '{count} more signs and it is long enough.',
    },
    passwordLong: 'That is long enough.',
    show: 'Show the password',
    hide: 'Hide the password',
    /** Before something that cannot be undone. */
    passwordAgain: 'Your password',
    passwordWrong: 'That is not the password of this account. Have another look.',
  },

  letter: {
    title: 'A letter for you',
    text: 'We have written to you. Open the link, tap the button there, and come back.',
    textTo: 'We have written to {email}. Open the link, tap the button there, and come back.',
    waits: 'What waits for it',
    waitsText: 'Friends, trades, children and purchases start after that. Playing works already.',
    forgets: 'If nobody opens the link, we forget the address after 14 days.',
    opened: 'I have opened it',
    again: 'Send it again',
    sent: 'A new letter is on its way.',
    /** Opening the page is not enough: the filter of a company opens every link, too. */
    notYet: 'The link has not arrived with us yet. Tap the button on its page. No letter? Look among the advertising.',
    more: 'More about this account',
    done: 'Thank you! Your address is confirmed.',
  },

  login: {
    title: 'Sign in',
    welcome: 'Good to see you',
    /** There is a guest with friends on this phone. */
    replaces: 'The game of the account comes to this phone. What was found here without it goes away.',
    keep: 'To keep it, make a new account instead.',
    keepButton: 'Make a new account',
    /** The session is over: nothing was lost. */
    sameAddress: 'Use the same address as before, and everything comes back.',
    /** Below a refusal then. The server never says whether it knows an address, so this is said to everybody. */
    forgotten:
      'If nobody has opened the link in our letter, we have forgotten the address, as the letter said. Play on without the account, or make a new one: the game on this phone comes along.',
    go: 'Sign in',
    forgot: 'New password',
    forgotFirst: 'Write your address here first. Then we know where the letter has to go.',
    forgotTitle: 'Look into your mail',
    /** The same words for every address, known or not. */
    forgotSent: 'If this address has an account, a letter is on its way. Its link works for one hour.',
    /** On the globe, for whoever comes back with a new password and finds this phone signed out. */
    backTitle: 'Sign in with the new password?',
    backText: 'This phone is not connected any more. Sign in, and you can go on.',
    /** The page "Delete" waits behind the login, and the address is filled in already. */
    newPassword: 'Now the new password, and you are back where you were.',
    doneTitle: 'Welcome back, {name}!',
    doneText: 'Everything from your account is on this phone now.',
  },

  manage: {
    family: 'Family',
    name: 'Name of the family',
    nameChange: 'Change the name',
    nameKeep: 'Keep it',
    nameHint: 'No real names, please. Others in the family see it.',
    nameWrong: 'Letters, digits and simple signs, up to {max} of them.',
    address: 'Your address',
    letter: 'Our letter is waiting',
    letterText: 'Open the link in it, then children, friends and purchases can start.',
    children: 'Children',
    addChild: 'Add a child',
    addChildText: 'It gets its own chair at the table.',
    noPhone: 'No phone at the table',
    phones: 'Phones',
    ios: 'iPhone',
    android: 'Android phone',
    web: 'Phone',
    thisPhone: 'This phone',
    lastUsed: 'last used on {date}',
    signOut: 'Sign out',
    have: 'What we have',
    export: 'Export',
    exportText: 'Everything that we know about your family, as a file.',
    exportNo: 'This phone cannot hand over files. Try it on another one.',
    privacy: 'Privacy notice',
    terms: 'Terms of use',
    leave: 'Leave',
    signOutHere: 'Sign out on this phone',
    signOutHereText: 'The game waits in the account.',
    delete: 'Delete',
    deleteText: 'Your account and everything in it.',
    deleteAsked: 'We delete everything on {date}.',
    /** The calm line on top while the 14 days run. */
    ends: 'This account ends on {date}.',
    endsText: 'Until then everything works as always, and you can change your mind.',
    keep: 'Keep my account',
    kept: 'Your account stays. Nothing was lost.',
  },
  child: {
    rules: 'Rules',
    rulesText: 'Age, minutes, quiet hours, friends and trades.',
    figure: 'Name and figure',
    figureText: 'Another name, other hair or another favourite colour.',
    figureDone: 'Done! {name} sees it on their own phone, too.',
    code: 'Show a code',
    codeText: 'Brings one more phone of {name} to the table.',
    deleteText: 'Everything about {name}, at once.',
  },

  /** Another phone of the family. */
  other: {
    ask: 'Sign out this phone?',
    text: 'The game of {name} stays in the account. The phone can come back at any time.',
  },
  out: {
    ask: 'Sign out on this phone?',
    text: 'The game waits in the account. Sign in again and everything is back.',
    unsent: 'The last things from this phone have not reached the account yet. Sign out anyway?',
    yes: 'Sign out',
    done: 'See you soon!',
    doneText: 'The game waits in the account. Sign in whenever you like.',
  },

  /** Nothing here argues, and no sad creature looks on. */
  leave: {
    title: 'Delete the account',
    titleChild: 'Delete {name}',
    whatGoes: 'What goes away',
    family: 'Your whole family: all players, their Brumigos, albums, friends and phones, and your email address.',
    me: 'Your own part: your keeper, your Brumigos, your album, your friends and your email address.',
    others: 'The others keep everything, as long as one of them has confirmed the email address.',
    child: 'The player {name}: all Brumigos, the album, the friends, the walks and the phones.',
    when: 'When',
    whenDay: 'On {date}, in 14 days. You also get a letter.',
    whenChange: 'Until that day everything works as always. You change your mind? Choose “Keep my account”.',
    whenNow: 'At once. There are no 14 days, and nobody can bring it back.',
    stays: 'What stays',
    staysBills: 'Receipts of purchases, because the tax law wants it. They no longer lead to you.',
    staysPhone: 'What is on the phone of {name} stays there until you delete the app.',
    type: 'To make sure that it is you, we ask for your password.',
    /** It is forgotten. Said before the letter goes out: a new password ends every session of this grown-up, and nobody else's. */
    forgotAsk: 'A new password?',
    forgotText: 'We send a letter to {email}. A new password signs you out on all your phones, this one too.',
    forgotYes: 'Send the letter',
    /** On its way, never "there": nobody knows that. */
    forgotSent:
      'A letter is on its way. Its link works for one hour. Then sign in here with the new password, and this page opens again.',
    button: 'Delete',
    goneChild: 'Everything about {name} is deleted.',
  },

  /** The phone of a child. */
  kid: {
    title: 'Who plays here',
    text: 'The account belongs to your grown-ups.',
    leave: 'Take this phone from the table',
    ask: 'Take this phone from the table?',
    askText: 'The game waits in the family. A new code of a grown-up brings it back.',
    doneText: 'The game waits in the family. A code of a grown-up brings it back.',
  },
  again: {
    title: 'Come back to the table',
    text: 'This phone is not connected any more. Everything on it is still there.',
    adult: 'Sign in with the same address and go on.',
    kid: 'A new code of your grown-up brings it back to the table.',
    signIn: 'Sign in again',
    join: 'Read a new code',
    /** The other way: quiet, and it never says who has ended what. The phone does not know it. */
    playOn: 'Play on without the account',
    playOnAsk: 'Play on without the account?',
    playOnText:
      'Everything on this phone stays. It no longer belongs to the family table. If you connect it again later, the game of the account counts.',
    playOnYes: 'Play on',
    playOnDone: 'Here you go on, with everybody who is here.',
  },
  /** The account has played before, so the game of this phone stayed outside. */
  refused: { title: 'Two games met', yes: 'Understood' },
} as const;
