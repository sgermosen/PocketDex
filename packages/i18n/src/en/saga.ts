/**
 * Texts for the globe shelf, the path of stages and the postcard of a stage. Same keys in src/es/saga.ts.
 * Never how many stops are left, how long somebody was away or what others have reached.
 */
export const saga = {
  shelf: 'All globes',
  asleep: {
    /** Said for a globe on the shelf that cannot be opened yet. */
    label: '{globe}, still asleep',
    text: '{globe} is still asleep. It wakes up when {before} shines again.',
    alone: '{globe} is still asleep.',
  },
  /** Said for a globe on the shelf whose way was walked to the end. */
  shines: '{globe}, shines again',
  step: {
    /** To another globe. */
    travel: 'To {globe}',
    story: 'Listen to the story',
    /** On the button above the name of the stage, and the whole of it for a screen reader. */
    onward: 'Go on',
    onwardTo: 'Go on: {stage}',
  },
  /** Said for a stop on the way, after its name. */
  stop: {
    here: 'We are here',
    near: 'Comes later',
    present: 'A present waits here',
    story: 'Something new to hear',
  },
  mist: 'The way goes on in the Mist.',
  card: {
    rewards: 'For you',
    present: 'For three stars',
    presentOpen: 'Open the present',
    /** The stage that has to be done before this one. On the button above its name, and the whole of it for a screen reader. */
    first: 'First',
    firstTo: 'First: {stage}',
    cheerOff: 'To the Cheer-Off',
    together: 'Cheer together',
    /** The Cheer-Off with a guardian is won: now it can be met outside. */
    waits: '{name} is waiting for you on the next walk.',
  },
  key: {
    use: 'Use a Lantern Key',
    title: 'Open this gate with a Lantern Key?',
    text: 'It opens this gate as if you had walked. The metres count nowhere else.',
    yes: 'Open the gate',
  },
} as const;
