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
  bag: '{treat}: into\u00a0your\u00a0bag',
  lovely: 'Lovely!',
  give: 'Give something',

  whom: 'For whom?',
  picture: 'Which picture?',
  treat: 'And a\u00a0treat?',
  noTreats: 'There is no treat in your bag right now. A picture alone is lovely,\u00a0too.',
  treatCount: '{treat}, {count} in your bag',
  onlyPicture: 'Only the picture',
  send: 'Off it goes!',
  onItsWay: 'On its way to {name}.',
  another: 'One more parcel',

  enough: 'One parcel a day for each person, and {count} in all. Tomorrow the postman comes\u00a0again.',
  eaten: 'That treat is not in your bag any more. Take another\u00a0one.',
  notThere: 'This parcel cannot go there. Choose somebody\u00a0else.',
  nobody: 'First somebody sits down at\u00a0your\u00a0table.',
  toFriends: 'To your friends',
} as const;
