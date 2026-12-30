/**
 * When a call to the server does not work out: what that means for whoever reads it, and what to do now. The keys are codes, and
 * problemText() in apps/mobile/src/ui picks the right one. What the rules refuse has its sentences in common.error.
 * Same keys in src/es/problems.ts.
 */
export const problems = {
  offline: 'The postman is asleep. Try again when there is a connection.',
  timeout: 'The postman is very slow right now. Try again when the connection is better.',
  slowDown: 'That was a lot at once. Wait {time} and try again.',
  busy: 'There is a lot going on right now. Wait {time} and try again.',
  /** Stands for {time} when nobody knows it, or when it is less than a minute. */
  moment: 'a moment',
  notFound: 'That is not there any more.',
  conflict: 'That has changed in the meantime. This is how it looks now.',

  guest: 'This needs a family account. A grown-up can make one.',
  session: 'This phone is not connected with the family any more. Everything on it is still here.',
  suspended: 'Our support team has paused this profile. A grown-up can write to {email}.',
  /** This app is too old for our server. Most of the game goes on without it, and everything is kept: only this one thing does not. */
  outdated: 'This needs a newer Mirabrilla. A grown-up can look for it in the app store.',
  /** The game of the phone is kept, see forget() in apps/mobile/src/state/game/store.ts. */
  importRefused:
    'The game on this phone could not move into the account, so the account goes on with its own. This one waits here and comes back when you sign out.',

  clockWrong: 'The clock of this phone is not right. Switch on the automatic time in its settings, then try again.',
  /** The phone did not get through one of our checks. Most often a new start is enough. */
  notGenuine: 'This phone could not show that it has the real app. Close the app, open it again and try once more.',

  credentials: 'The email address or the password is not right. Have another look.',
  notAdult: 'Only a grown-up can open a family account.',
  /** Never a fact about somebody: anybody can type any address. */
  emailTaken: 'This address cannot be used. Perhaps it already has an account.',
  weakPassword: 'That password is too easy to guess. Take a longer one, without anything from your address.',
  emailUnverified: 'Confirm your email address first. The link is in the letter that we sent\u00a0you.',
  token: 'This link does not work any more. You can ask for a new one.',

  /** Codes of a family. Friend codes never get old and have their own words. */
  code: 'This code is not right, or it is too old. A code works for ten minutes.',
  familyFull: 'There is no free chair left. A family has room for four grown-ups and eight children.',

  purchasesOff: 'Purchases are switched off for this family. The switch is in Rules.',
  monthlyCap: 'That is more than your limit for this month.',
  offerUnavailable: 'This is not on sale right now, or you already have it.',
  /** We do not know whether money has moved, so we never say that it has not. */
  receiptRefused: 'The app store does not confirm this payment. If it took money, write to {email}.',
  receiptPending: 'The app store is still checking this payment. What you bought arrives here by itself.',
} as const;
