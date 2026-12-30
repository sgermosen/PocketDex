/** Texts for augmented reality: finding a floor, safety, photo. Same keys in src/es/ar.ts. */
export const ar = {
  button: {
    enter: 'See it right here',
    room: 'In our room',
    table: 'On our table',
    open: 'Open the camera',
    leave: 'Close the camera',
  },
  safety: {
    title: 'First we look around',
    /** Word for word as in docs/legal/STORE_FORMS.md, section 6. The stores have read these sentences. */
    words: 'Play with your grown-up. Look around you first: steps, tables, streets, other people. Then stand still.',
    ready: 'All clear',
  },
  /** Somebody is walking. */
  stand: 'First we stand still. Then we play.',
  /** Somebody is faster than a child can run. */
  fast: 'We wait until you walk again. Never play while riding or driving.',
  camera: {
    title: 'May I look through the camera?',
    words: 'Then your Brumigos stand right in front of you. What I see stays on this phone, and I keep no pictures.',
    offTitle: 'The camera is switched off',
    offWords:
      'A grown-up can switch it on in the settings of this phone. Until then we play with the picture. It is just as lovely.',
  },
  /** For grown-ups, only on Android, before the first time. */
  google: {
    title: 'For grown-ups: Google helps here',
    /** Word for word: Google asks every app for this sentence. */
    words:
      'This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the Google Privacy Policy.',
    install: 'If it is not on this phone yet, Google asks to install it.',
    link: 'Google Privacy Policy',
  },
  /** Wick says these while the phone looks for a floor. */
  sign: {
    search: 'Look at the floor and move me slowly to and fro.',
    slower: 'Slowly, slowly. I am getting dizzy.',
    bare: 'I see too little here. Look at a carpet or a patterned floor.',
    dark: 'It is too dark for my eyes. Some light, please.',
    nothing: 'I cannot find a floor. Shall we go on with the picture?',
    lost: 'Where are we? Show me the floor once more.',
    tap: 'Tap the floor, and it comes over.',
    tapMany: 'Tap the floor, and they come over.',
    table: 'Show me a table or a free spot on the floor.',
    /** Nothing there for a while. The way back is the globe on the screen. */
    noTable: 'I cannot find a good spot. Shall we go back to our globe?',
    snow: 'Tap the glass.',
  },
  broken: {
    title: 'It does not work right now',
    words: 'We simply go on with the picture.',
  },
} as const;
