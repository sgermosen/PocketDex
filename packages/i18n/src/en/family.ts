/**
 * Texts for the kitchen table: everybody who belongs to the family, and the jar that all of them fill together. The names and
 * sentences of the jars are content. A jar waits until it is full: no day, no week, nothing that runs out. Nobody here is told who
 * did how much, or that somebody has not been here. Same keys in src/es/family.ts.
 */
export const family = {
  /** For a guest, and until the name of the family is known. */
  title: 'Our table',
  /** The own place. */
  you: 'You',
  /** Said for the table: a list of names follows. */
  people: 'At the table',
  setting: 'We are setting the table.',

  jar: {
    /** The jar itself, before its goal is read. */
    ours: 'We fill it together.',
    full: 'It is full! You filled it together.',
    open: 'Open the jar',
    /** After it was opened. The next one comes by itself. */
    opened: 'Hooray for all of you!',
    next: 'A new jar will stand here soon.',
  },

  /** Captions below pictures, one or two short words. */
  door: {
    gift: 'Gift',
    trade: 'Trade',
    cheer: 'Cheer together',
    friends: 'Friends',
  },

  /** The teacup leads to the page that is called parents.title. */
  grownUps: 'For grown-ups',
  /** Its title is home.side.letter. */
  letter: 'With a family account everybody can sit here, each on their own phone.',
  /**
   * For the phone of a child, always there. It promises exactly what the grown-ups see in the report (GET /v1/family/report):
   * metres, minutes, Brumigos, talks. If that list grows, this sentence grows, and with it settings.know.seen and the fifth picture for children.
   */
  seen: 'Your grown-ups can see how far and how long you walked, how many Brumigos you helped and how often you talked together. Never where.',

  /** The server does not know this phone any more. */
  away: 'This phone is not at the table any more. Everything on it is still there.',
  back: 'Back to the table',
} as const;
