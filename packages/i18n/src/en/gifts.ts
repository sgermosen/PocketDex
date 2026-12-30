/**
 * Texts for gifts: one of twelve pictures and, if somebody likes, a treat. Nobody owes anything for a gift, so no sentence here
 * asks for an answer or counts what lies unopened. Same keys in src/es/gifts.ts.
 */
export const gifts = {
  title: 'Gifts',
  parcel: 'A parcel from {name}',
  from: 'From {name}',
  shake: 'Shake it!',
  again: 'Once more!',
  /** The button for big buttons and screen readers. */
  shakeButton: 'Shake',
  bag: '{treat}: into your bag',
  lovely: 'Lovely!',
  give: 'Give something',
  parcels: 'Your parcels',

  whom: 'For whom?',
  picture: 'Which picture?',
  treat: 'Something tasty with it?',
  noTreats: 'There is no treat in your bag right now. A picture alone is lovely, too.',
  /** What lies in the parcel so far. Touched, it can be changed. */
  change: '{thing}. Change it',
  treatCount: '{treat}, {count} in your bag',
  onlyPicture: 'Only the picture',
  send: 'Off it goes!',
  onItsWay: 'On its way to {name}.',
  another: 'One more parcel',

  enough: 'One parcel a day for each person, and {count} in all. Tomorrow the postman comes again.',
  eaten: 'That treat is not in your bag any more. Take another one.',
  notThere: 'This parcel cannot go there. Choose somebody else.',
  nobody: 'First somebody sits down at your table.',
  toFriends: 'To your friends',
} as const;
