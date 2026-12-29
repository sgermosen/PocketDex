/** Texts for meeting a Brumigo: feeling, charms, ribbon, true colours. Same keys in src/es/encounter.ts. */
export const encounter = {
  meet: {
    somebody: 'Somebody is in there.',
  },

  feel: {
    ask: 'How does it feel?',
    /** For everybody who lets the phone read to them: the three words that stand below the faces. */
    askAloud: 'How does it feel? {first}, {second} or {third}?',
    /** For the grown-up beside the child. */
    how: 'Ask: how can you tell?',
    /** {mood} is one of common.mood. */
    found: 'Yes! {mood}.',
  },
  /** What its body says. Wick says it when a face did not fit, and a screen reader instead of the picture. */
  hint: {
    grumpy: 'Look: stomp, stomp, stomp. And now it shakes its head.',
    gloomy: 'Listen, such a long sigh. And its head hangs so low.',
    shy: 'It looks away. Then it peeks at you. Then it looks away again.',
    scared: 'Its eyes are so big. And look, it is trembling.',
    silly: 'It wobbles like jelly and makes funny faces.',
    jumpy: 'Can it keep still? No, not for one second.',
    curious: 'It leans this way, it leans that way. What is it looking for?',
    sleepy: 'Its head goes down, and down, and... oh! Up again.',
  },

  soothe: {
    ask: 'What does it need?',
    next: 'What else does it need?',
    /** One small lantern for every try. */
    round: 'Lantern {round} of {rounds}',
    help: 'A hint',
    /** A little row of treats. Nobody has to give one. */
    treats: 'With a treat?',
    treat: '{name}, {count} in your bag',
    favourite: 'Its favourite treat!',
  },

  ribbon: {
    draw: 'Draw along the light.',
    more: 'Go on from the light.',
    again: 'Lovely. Once more, slowly.',
    nearly: 'Almost. Slowly, along the light.',
    duet: 'One light for each of you.',
    half: 'And now the other half.',
    hold: 'Hold the button. The ribbon draws itself.',
    holdDuet: 'One button for each of you.',
    /** For a screen reader. {shape} is one of common.ribbon. */
    glass: 'Ribbon: {shape}. Draw along the light.',
    button: {
      together: 'Draw together',
      alone: 'On my own',
      hold: 'Hold',
      itself: 'Let it draw itself',
    },
  },

  card: {
    newPage: 'A new page in your album',
    again: 'How nice to see you again!',
    together: 'Drawn together',
    talked: 'We talked about it',
    heard: '{name} heard every word.',
    goOn: 'On we go',
  },

  /** It did not work out this time. Nobody did anything wrong. */
  walk: {
    /** {distance} is a common.count, for example "150 metres". */
    far: 'It needs a little walk. {distance}, and it will wait for you.',
    here: 'It needs a moment. It waits right here.',
  },

  leave: {
    later: 'Later',
    ask: 'Shall it wait here for you?',
    yes: 'Yes, see you soon',
    no: 'I’ll stay',
  },
} as const;
