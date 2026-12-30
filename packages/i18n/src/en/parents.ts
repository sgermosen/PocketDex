/**
 * Texts for the room of the grown-ups and the report. Same keys in src/es/parents.ts.
 * *Grown-ups, Report, Rules, Family store, Account* are quoted in docs/legal ("Family → Grown-ups → Report"): change both or neither.
 * Nothing here praises, warns or compares. Minutes are minutes on an outing, never "screen time" and never "time outside".
 */
export const parents = {
  title: 'Grown-ups',
  last: { today: 'Last walk: today', yesterday: 'Last walk: yesterday', day: 'Last walk: {day}' },

  /** What has to be decided. Mostly there is nothing. */
  news: {
    questions: { one: '{count} question for you', other: '{count} questions for you' },
    questionsFrom: 'From {names}',
    letter: 'Please open our letter',
    letterText: 'With the link in it, children, friends and purchases can start.',
    ending: 'This account ends on {date}',
    endingText: 'Until then everything works, and you can change your mind.',
    /** Below "This phone is not connected with the family any more". For a grown-up and for the phone of a child. */
    expiredText: 'Touch here to bring it back.',
  },
  /** The app on this phone and the one in the store. Never "you must": this one goes on, and nothing gets lost. */
  version: {
    /** One quiet row at the end of the page, as long as nothing is wrong with the one on this phone. */
    newer: 'A newer version',
    newerText: '{version} is in the app store. This one works as well.',
    /** A card, when our server does not understand the one on this phone any more. */
    inTheStore: 'Version {version} is in the app store',
    tooOld:
      'The one on this phone does not reach the family account any more. You can go on playing: everything is kept here and moves into the new one.',
    /** Somebody of the family plays with a newer one already, and we do not know yet that it is in the store of this phone. */
    needed: 'This phone needs a newer Mirabrilla',
    neededText:
      'Perhaps it is not in the app store yet. You can go on playing: everything is kept here and moves into the new one.',
    /** Below "needed", when somebody has just signed in here. Their game waits in the account. */
    signedIn: 'What is in the account comes here with it. Until then you can play on this phone as before.',
    /** The question before signing out: what waits on this phone cannot reach the account. */
    unsent:
      'What was found here lately is not in the account yet. It gets there with the newer Mirabrilla, and would be lost if you sign out now.',
    /** In the report, instead of the numbers. */
    noNumbers: 'The numbers come with the newer Mirabrilla.',
  },

  today: {
    /** "Today: 1.2 km, 34 min" */
    walk: 'Today: {numbers}',
    /** From the sofa: there are no metres. */
    minutes: 'Today: {minutes} on an outing',
    none: 'Not outside today',
  },
  /** Somebody has asked one of the questions of the Brumigos, and they talked about it. */
  talks: { one: '{count} talk together', other: '{count} talks together' },
  tonight: 'A question for tonight',
  tonightIs: 'A question for tonight: {question}',
  later: 'The numbers come when there is a connection again.',
  /** There are numbers on the page, from before. */
  older: 'These numbers are from before. New ones come with the connection.',

  /** On the phone of a child. */
  elsewhere: 'Everything else is on your own phone.',
  door: {
    questions: { title: 'Questions', text: 'What the children would like to do.' },
    report: { title: 'Report', text: 'The last days in a few numbers.' },
    reportToday: { title: 'Report', text: 'Today in a few numbers.' },
    rules: { title: 'Rules', text: 'Minutes, quiet hours and more.' },
    rulesToRead: { title: 'Rules', text: 'To look at. You change them on your own phone.' },
    globe: { title: 'Where the globe stands', text: 'Its place, and how far it reaches.' },
    phones: { title: 'Phones', text: 'Bring one more phone into the family.' },
    store: { title: 'Family store', text: 'Real prices, and your limit for the month.' },
    account: { title: 'Account', text: 'Children, phones, signing out.' },
    accountOfChild: { title: 'Account', text: 'Take this phone from the table.' },
    make: { title: 'Make a family account', text: 'The game comes back when a phone breaks.' },
    /** Quoted in docs/store/REVIEW_NOTES.md. */
    enter: { title: 'Sign in', text: 'You have a family account already.' },
    join: { title: 'Join a family with a code', text: 'Somebody of your family shows it to you.' },
    privacy: { title: 'Privacy', text: 'What we know, and what nobody knows.' },
  },
  /** One reminder of a walk, on the phone of a grown-up who has asked for it. */
  remind: {
    title: 'Remind me of a walk',
    off: 'Off',
    /** "Saturday and Sunday, 10:00 AM" */
    when: '{days}, {time}',
    /** What the phone says. Always this sentence: nobody asks, waits or misses anybody. */
    note: 'You asked me to remind you: a little walk together?',
    switch: 'Remind me',
    silent: 'Only on this phone. If nobody opens the game any more, it stops by itself.',
    days: 'Which days? One or two',
    hour: 'At what time?',
    earlier: 'Earlier',
    later: 'Later',
    school: 'Monday to Friday after school, from {time}.',
    how: 'This is what you will read',
    quiet: 'Your phone keeps us quiet. You can change that in its settings.',
  },
  /** Closes the room behind it. */
  giveBack: 'Done, give the phone back',

  report: {
    title: 'Report',
    /** Only for the ear: above the faces and the two switches. */
    who: 'Whose days?',
    span: 'How many days?',
    show: 'What do the bars show?',
    week: '7 days',
    month: '30 days',
    today: 'Today',
    /** Captions below a number. */
    meters: 'walked',
    minutes: 'on outings',
    purified: { one: 'Brumigo helped', other: 'Brumigos helped' },
    talks: { one: 'talk together', other: 'talks together' },
    measure: { meters: 'Metres', minutes: 'Minutes', talks: 'Talks' },
    /** "Sunday, December 27: 1.2 km, 34 min" */
    day: '{day}: {numbers}',
    noOuting: 'No outing',
    hint: {
      restDay: 'A quiet day. Rest counts too.',
      restWeek: 'A quiet week. Rest counts too.',
      restMonth: 'A quiet month. Rest counts too.',
      talk: 'An idea for next time: every Brumigo has a question for the two of you.',
      short: 'Short walks are good walks too. Next time, who chooses the way home?',
      fine: 'There were walks and there were talks. Nothing to do here.',
    },
    nobodyKnows: 'We know metres and minutes. Nobody knows where.',
    guest: 'With a family account the last weeks are kept here.',
  },
} as const;
