/**
 * Texts for the family store, the only place with real prices. Same keys in src/es/familyStore.ts. *Purchases and refunds* is the title of
 * docs/legal/en/refunds.md. Nothing here praises an offer, hurries anybody or asks twice, and "about" stands before every amount that is not a price.
 */
export const familyStore = {
  title: 'Family store',

  /** The first visit, and whenever purchases are off. */
  off: {
    title: 'The whole game is free',
    text: 'Nothing here makes anybody stronger. There is no subscription.',
  },
  /** Somebody who cannot buy anything on this phone. No price anywhere. */
  door: {
    account: {
      title: 'A family account first',
      text: 'Things that you buy belong to a family account, so that they are still there on a new phone.',
    },
    letter: { title: 'Our letter is waiting', button: 'To the letter' },
    child: { title: 'Not on this phone', text: 'This works on the phone of a grown-up.' },
  },
  silent: 'The store of this phone is not answering.',

  month: 'This month: about {spent} of {cap}',
  /** As long as the store does not say what a dollar is here. */
  monthDollars: 'This month: {spent} of {cap} US dollars',
  monthText: 'You change the limit in Rules.',

  who: 'For whom?',
  whoText: 'Everything here belongs to one person.',
  /** What an offer is not. */
  not: {
    look: 'Only something to look at. It changes nothing in the game.',
    pass: 'No subscription, and no extra Light: that still comes from walking. A second pass adds its days to the first.',
    ride: 'Never needed. One ride a week is free for everybody.',
  },
  /** The pass of whoever holds this phone. */
  passLeft: {
    one: 'The pass still has {count} day with a walk.',
    other: 'The pass still has {count} days with a walk.',
  },
  has: '{name} has this already.',
  /** Paid, and our server has not seen the receipt yet. */
  coming: 'Paid, and on its way to {name}.',
  enough: '{name} got this today. That is enough for one day.',

  /** What the phone shows while it asks for the grown-up. */
  reason: '{offer} for {name}: {price}',
  there: {
    title: 'It is there',
    look: '{name} finds it in the wardrobe.',
    pass: '{name} has more room in the lantern now, for {days} days with a walk.',
    ride: '{name} finds it in the bag.',
  },
  pending: { title: 'Somebody else has to agree first', text: 'Then it comes by itself.' },
  checking: { title: 'Paid', text: 'We are still waiting for the receipt. It comes by itself.' },
  /** The store has said no. Should it have taken money all the same, the payment is found and delivered by itself. */
  failed: {
    title: 'This did not work',
    text: 'It costs nothing. If the store took money all the same, what you bought comes by itself.',
  },
  /** Paid, and it can never arrive: somebody else has bought the same look, or the person has left meanwhile. `back` is one of the two sentences below. */
  needless: {
    title: 'This payment was not needed',
    text: 'It is there already, or {name} is not in your family any more. {back}',
    google: 'Google sends the money back by itself after three days.',
    apple: 'Ask Apple for the money: reportaproblem.apple.com',
  },
  /**
   * The same thing for the same person is not finished yet, and somebody touches the price once more. Perhaps it was the other grown-up who has
   * chosen it, and whoever reads this has not paid anything: every sentence has to be true for both.
   */
  again: {
    title: 'It is already on its way',
    text: 'Somebody in your family has chosen it. It comes to {name} by itself as soon as the payment is finished. If you pay now as well, your family pays twice.',
    /** The same, and the limit leaves no room for a second one either. Only an OK below it. */
    full: 'Somebody in your family has chosen it. It comes to {name} by itself as soon as the payment is finished. A second one would be more than your limit for this month.',
    yes: 'Pay anyway',
    no: 'I will wait',
  },
  /** Below every reason why nothing was bought. */
  nothingPaid: 'Nothing was paid.',
  limit: 'This would be more than your limit for this month.',
  rules: 'To the rules',
  notOnSale: 'Not on sale right now, or already there.',

  bought: {
    title: 'What we bought',
    line: '{name}, {date}',
    /** A player or an offer that is not there any more. */
    somebody: 'Somebody from before',
    something: 'Something from before',
    created: 'Not finished yet',
    paid: 'Paid, and on its way',
    needless: 'Not needed. {back}',
    granted: 'It is there',
    failed: 'This did not work',
    refunded: 'Money came back',
    all: 'Show all',
    missing: 'Is something missing?',
    asked: 'We have asked the store again. If something is still missing, write to {email}.',
  },
  refunds: 'Purchases and refunds',
  terms: 'Terms of use',
  switchOff: 'Switch purchases off',
} as const;
