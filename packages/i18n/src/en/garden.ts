/**
 * Texts for the garden, its dream pots and the list of everybody. Same keys in src/es/garden.ts. Caring for one friend has a file of its own,
 * creature.ts. A pot waits for ever: metres are "another 400 m", never "only", and nobody calls.
 */
export const garden = {
  /** The big button: one kind thing that can be done next. */
  step: {
    open: 'Open the dream pot',
    glowUp: '{name} is ready to glow',
    plant: 'Plant a dream seed',
    care: 'Look after {name}',
  },
  /** Somebody was touched in the meadow. */
  visit: 'Visit {name}',
  hearts: '{have} of 5 hearts',
  back: 'Back to the garden',
  /** Round buttons. The same places stand in the picture. */
  side: { everybody: 'Everybody', shop: 'Nana’s stall', wardrobe: 'Wardrobe', photo: 'Photo spot' },
  /** Said for the small buttons below the pots. */
  pots: {
    empty: 'Empty dream pot',
    growing: 'Dream pot, another {distance}',
    ready: 'Dream pot, ready to open',
  },
  pot: {
    title: 'Dream pot',
    /** Below the name of a seed. */
    wants: 'wants to walk {distance}',
    inside: 'Somebody of these {number} is asleep inside.',
    named: '{name} is asleep inside.',
    who: 'Who may be inside',
    plant: 'Plant',
    seeds: 'Dream seeds',
    none: {
      title: 'Room for a dream',
      text: 'Wishing wells hide a dream seed sometimes.',
    },
    left: 'Another {distance}',
    counts: 'The pot counts your steps outside, not the sofa.',
    ready: 'Something is moving inside!',
  },
  hatched: {
    newPage: 'A new page in your album',
    hello: 'Hello, {name}!',
  },
  everybody: {
    title: 'Everybody',
    sort: 'Who stands in front',
    by: { newest: 'New', name: 'A to Z', globe: 'Globe' },
    festival: 'Festivals',
    empty: { title: 'Room for everybody', text: 'Whoever you help on a walk moves in here.' },
    /** Said for a friend that stays for sure. */
    tie: { favourite: 'favourite', buddy: 'buddy', team: 'team' },
    sendHome: 'Send home',
    /** Above the list, while friends are being chosen. */
    choose: 'Who moves into the garden of memories?',
    stays: {
      favourite: '{name} is a favourite and stays with you.',
      buddy: '{name} is your buddy and stays with you.',
      team: '{name} is in your team and stays with you.',
      last: 'Somebody has to stay with you.',
    },
    send: { one: 'Send {count} home', other: 'Send {count} home' },
    ask: { one: 'Say goodbye to {count} friend?', other: 'Say goodbye to {count} friends?' },
    /** thread = "48 thread". */
    memories: {
      one: 'It moves into the garden of memories. Its album page stays for ever. You get {thread}.',
      other: 'They move into the garden of memories. Their album pages stay for ever. You get {thread}.',
    },
    sent: 'Bye-bye! The good moments stay.',
  },
} as const;
