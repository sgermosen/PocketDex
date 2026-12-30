/** Texts for the market stall of Nana Mira. Same keys in src/es/shop.ts. */
export const shop = {
  title: 'Nana’s stall',
  shelves: 'Shelves',
  shelf: {
    treats: 'Treats',
    helpers: 'Helpers',
    garden: 'Garden',
    clothes: 'Clothes',
  },
  /** What Nana Mira says when a shelf is opened. Never about money, never about hurry. Three lines on the smallest phone: the keeper stands below. */
  nana: {
    treats: 'Guess who loves popcorn!',
    helpers: 'I never go for a walk without one of these.',
    garden: 'One more pot is one more dream.',
    clothes: 'Try it on, dear. Looking costs nothing.',
    /** Something to wear was just bought. */
    suitsYou: 'It suits you.',
    /** The same for what nobody wears: a lantern, a ribbon, footprints, the glass of the globe. */
    lovely: 'Oh, how lovely.',
  },
  /** For the ear: "Sun Hat, 220 buttons". */
  plate: {
    price: '{name}, {price}',
    yours: '{name}. This is yours',
    asleep: '{name}. Wakes up when you are keeper level {level}',
  },
  buy: 'Buy',
  putOn: 'Put it on',
  /** For a lantern, a ribbon, footprints and the glass of the globe. */
  useIt: 'Use this one',
  toGarden: 'To the garden',
  line: {
    missing: {
      one: '{count} more button. A walk brings some.',
      other: '{count} more buttons. A walk brings some.',
    },
    far: 'Every Brumigo you help brings some.',
    asleep: 'Wakes up when you are keeper level {level}',
    yours: 'This is yours',
    /** For a moment, right after buying. */
    inBag: 'It is in your bag now.',
    inGarden: 'It is in your garden now.',
  },
} as const;
