/**
 * Texts for the settings, the thank-you page and the pages with the legal texts. Same keys in src/es/settings.ts.
 * Every line says what a switch really does, nothing more. A word about privacy is a promise: it is the same as in docs/legal.
 */
export const settings = {
  me: {
    /** The name from before the dice comes back. */
    oldName: 'No, the old one',
    /** To the wardrobe. */
    clothes: 'Hats, coats and everything you carry.',
  },

  /** Three answers to one question. None of them is called easy or hard, and none is better. */
  help: {
    title: 'How much help?',
    /** Wick asks. */
    ask: 'A lot, a little, or when you ask me? I like all three.',
    when: 'It counts from the next meeting on.',
    little: { name: 'A lot', text: 'Less Mist, slower games, and Wick shows you what helps.' },
    classic: { name: 'A little', text: 'Wick lets you think first, and then gives you a hint.' },
    explorer: { name: 'When I ask', text: 'Five charms, a little more Mist, and Wick waits until you ask.' },
  },

  sound: {
    title: 'Sound',
    music: { title: 'Music', text: 'Every globe has its own song.' },
    sounds: { title: 'Sounds', text: 'Bells, buttons and the voices of the Brumigos.' },
    /** Only on an iPhone: when it is silent, the game is silent as well. */
    silent: 'No sound at all? Maybe the phone itself is set to silent.',
    /** The voice of the phone, as soon as it is switched on. */
    hello: 'From now on I read to you.',
  },

  comfort: {
    title: 'Comfortable',
    /** Instead of the sentence of a switch that the phone itself has turned on. */
    phoneAsks: 'Your phone asks for this.',
  },

  /** Every switch of the page. */
  switch: {
    haptics: { title: 'Vibration', text: 'The phone hums softly in your hand.' },
    readAloud: { title: 'Read to me', text: 'Your phone reads stories, questions and what Wick says.' },
    calmMotion: { title: 'Calm pictures', text: 'Less sparkle, and nothing shakes or flies about.' },
    bigButtons: { title: 'Big buttons', text: 'You press instead of drawing and pulling.' },
    leftHanded: { title: 'Left hand', text: 'What you touch most moves to the left.' },
    batterySaver: { title: 'Save battery', text: 'Fewer lights and shadows, for a longer walk.' },
    arEncounters: { title: 'Brumigos right here', text: 'On a walk the camera can show them where you stand.' },
  },

  language: {
    auto: 'Like the phone',
  },

  /** Where the other pages lead. Their titles come from the texts themselves. */
  know: {
    title: 'Good to know',
    'privacy-for-children': 'Eight pictures, eight sentences.',
    /** On the phone of a child. Word for word the fifth sentence of docs/legal/en/privacy-for-children.md, and the same four things as family.seen. */
    seen: 'Your grown-up can see how far and how long you walked, how many Brumigos you helped and how often you talked together.',
    'community-rules': 'Read it together. It is short.',
    'before-the-first-walk': 'One page, three minutes.',
    'privacy-notice': 'What is kept where, and for how long.',
    'terms-of-use': 'What we promise, and what we ask of you.',
    credits: 'Whose maps, letters and tools are inside.',
  },

  grownUps: {
    title: 'For grown-ups',
    text: 'Rules, walks and the place of the globe. First comes a question.',
  },

  /** Quiet, at the very end. */
  broken: {
    title: 'Something is broken?',
    text: 'Tell us what happened.',
    /** Below the last codes, with their days. */
    codes: 'Nothing of this is sent. If you write to us, tell us the code.',
    write: 'Write to us',
  },

  legal: {
    /** No lawyer has approved the text yet. */
    draft: 'Draft',
    /** On the button itself stands only the name of the language. */
    other: 'Read it in {language}',
    /** Instead of the name in the text that a grown-up agrees to. Here it is only to read. */
    child: 'your child',
    /** Before the grown-up has answered. */
    locked: 'This page is for grown-ups.',
  },

  credits: {
    title: 'Thank you',
    /** Wick says it. */
    hello: 'So many people let us use what they made: maps, letters, tools. Thank you!',
    code: 'Its code is open: everybody may read it and build on it.',
    /** Word for word, as OpenStreetMap wants to be named. */
    map: '© OpenStreetMap contributors',
    mapText: 'They draw the streets and the parks of the whole world.',
    lens: 'The magic lens',
    towns: 'The list of towns',
    /** GeoNames has to be named like this, and whoever changes something has to say so. */
    townsText: 'Towns: a selection of GeoNames, some in other spellings, CC\u00A0BY\u00A04.0',
    townsLicence: 'What everybody may do with the list of towns.',
    letters: 'The letters',
    lettersText: '{fonts}, free for everybody.',
    software: 'Other free software',
    softwareText: 'Who wrote it, and what everybody may do with it.',
    stuck: 'The list does not open.',
  },
} as const;
