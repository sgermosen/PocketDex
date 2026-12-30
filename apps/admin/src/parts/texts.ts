/** Words of the parts that several pages share. */
import type { PauseReason } from '@game/core';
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

  pauseWhy: 'What do we write to the family?',
  pauseChoose: 'Please choose',
  pauseWhyMissing: 'Please choose what we write.',
  pauseReasons: {
    robot: 'Play that no person can do',
    app: 'A changed app',
    receipt: 'A receipt of another purchase',
    contact: 'A question about contact with another family',
    takenOver: 'Somebody else got into the account',
    danger: 'No letter: somebody could be in danger',
  } satisfies Record<PauseReason, string>,
  /** The same reasons where they stand behind a name, in a list or in the log. */
  pauseUnknown: 'not written down',
  pauseHints: {
    none: 'Every grown-up of the family with a confirmed address gets a letter with this reason, and can answer it.',
    letter: {
      adult: 'The letter says this reason and nothing else. It never says who has told us something.',
      kid: 'The grown-ups get the letter. It says this reason and nothing else, and never who has told us something.',
      family:
        'One letter for the whole family. It says this reason and nothing else, and never who has told us something.',
    },
    takenOver: {
      adult:
        'Also logs out all phones of this player and those of the children, and forgets the password. Only somebody who can read the mailbox gets in again, with a new password. Look first, on the page of the player, which grown-ups have joined the family since then. Nobody knows one of them? Pause that one alone, and then the whole family. Otherwise the stranger stays inside.',
      kid: 'Also logs out the phones of this child. The grown-ups connect them again with a new code after the pause.',
      family:
        'Also logs out every phone of the family and forgets all passwords. Only somebody who can read the mailbox gets in again, with a new password. A grown-up whom nobody knows has an own mailbox: pause that one alone first, and that pause goes on when the others play again.',
    },
    contactAlone:
      'Whoever has a second profile goes on with that one: the page of the player can pause the whole family.',
    danger: 'Nobody gets a letter. Only when a letter could harm somebody. Write down who decided it.',
  },
  pauseLogOnly:
    'Goes into the audit log together with your name. These words stay out of the export of the family, and so do the days on which we have looked.',
  letters: (n: number): string => (n === 1 ? '1 letter is on its way.' : `${n} letters are on their way.`),
  lettersNone: 'Nobody gets a letter, as you have chosen.',
  lettersNobody: 'Nobody got a letter: no grown-up of this family has confirmed an address.',
} as const;
