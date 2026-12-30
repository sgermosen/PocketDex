/** Words of the parts that several pages share. */
import { BALANCE } from '@game/core';

export const t = {
  kind: 'What',
  item: 'Item',
  look: 'Outfit or look',
  creature: 'Creature',
  quantity: 'How many',
  metres: 'Metres to walk',
  days: 'Days',
  typeToSearch: 'Type to search',
  addLine: 'Add another',
  removeLine: 'Remove this line',
  potNote: `One more pot for the dream garden, or ${BALANCE.reward.potOverflowButtons} buttons when all pots are there.`,
  sameAsName: 'as the name says',

  deletedPlayer: 'deleted player',

  order: 'Order',
  offer: 'Offer',
  player: 'Player',
  price: 'Price',
  store: 'Paid in',
  status: 'Status',
  when: 'When',
  refund: 'Refund',
  ordersCaption: 'Orders, newest first',
  refundTitle: (offer: string): string => `Refund "${offer}"?`,
  refundEffects: {
    takeBack: (what: string): string =>
      `The game takes back what is still there: ${what}. Nothing ever goes below zero, and a look that another purchase has brought as well stays.`,
    notDelivered: 'Nothing was delivered yet, so the game takes nothing back.',
    playerGone: 'The player was deleted, so the game takes nothing back.',
    mark: 'The order is marked as refunded and leaves the revenue.',
    money: {
      apple: 'This does not move money. Apple pays back only what the family asks for at reportaproblem.apple.com.',
      google: 'This does not move money. Pay it back in the Google Play Console as well.',
      sandbox: 'This was a test purchase. No money is moved.',
    },
  },
  refundReason: 'Why is it refunded?',
  refundPlaceholder: 'Bought twice by accident',
  refundConfirm: (price: string): string => `Refund ${price}`,
  refunded: (offer: string): string => `"${offer}" is refunded.`,
} as const;
