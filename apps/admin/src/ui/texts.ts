/** Words that every page shares. */
import type { FailureKind } from '../api/failure.ts';

export const t = {
  optional: 'optional',
  used: (used: number, max: number) => `${used} of at most ${max} characters`,
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  close: 'Close',
  cancel: 'Cancel',
  copy: 'Copy',
  copied: 'Copied',
  retry: 'Try again',
  loading: 'Loading',
  previous: 'Previous',
  next: 'Next',
  page: (n: number) => `Page ${n}`,
  noMatch: 'Nothing matches',
  /** On the day of the launch: a chart has a place for each whole day. */
  noPlaces: 'The first whole day is not over yet.',
  showTable: 'Show as table',
  showChart: 'Show as chart',
  reason: 'Reason',
  reasonHint: 'Goes into the audit log together with your name.',
  /** For everything that is done for or with a player: the export of the account shows these words. */
  familyReads:
    'Goes into the audit log together with your name. The family can read these words in its export, but not who wrote them. So never write who told you something.',
  reasonShort: 'Please write a few words, at least 5 characters.',
  problems: 'Please look at this',
  staleTitle: 'These numbers may be old',
} as const;

/** What went wrong, in plain words, and what helps. */
export const failureTexts: Record<FailureKind, { title: string; text: string }> = {
  offline: {
    title: 'The server does not answer',
    text: 'Check your connection. If it is fine, the game server may be restarting.',
  },
  session: { title: 'Your session has ended', text: 'Please sign in again.' },
  forbidden: { title: 'Your role does not allow this', text: 'Ask an owner if you need it for your work.' },
  notFound: { title: 'This does not exist any more', text: 'It may have been deleted, or the address is wrong.' },
  conflict: { title: 'Somebody else was faster', text: 'Load the page again to see what has changed.' },
  tooMany: { title: 'Too many requests', text: 'Please wait a moment and try again.' },
  refused: { title: 'The server did not accept this', text: 'Check what you have entered.' },
  bug: {
    title: 'Something in this console is broken',
    text: 'Reload the page. If it happens again, please report it.',
  },
  server: {
    title: 'The server had a problem',
    text: 'Try again in a moment. If you were changing something, check first whether it has arrived.',
  },
};
