import { plural } from '../lib/format.ts';

export const t = {
  console: 'Console',
  skip: 'Skip to the content',
  demoTitle: 'About this demo',
  demo: 'Demo: all families, numbers and orders are made up, and changes are forgotten when the server restarts.',
  menu: 'Open the menu',
  closeMenu: 'Close the menu',
  navigation: 'Main navigation',
  account: 'My account',
  signOut: 'Sign out',
  waiting: (page: string, count: number): string =>
    page === 'live' ? `${plural(count, 'change')} not published yet` : `${count} waiting for a decision`,
  notFoundTitle: 'This page does not exist',
  notFoundText: 'The address may be old or mistyped.',
  notAllowedTitle: 'This page is not for your role',
  notAllowedText: 'Ask an owner if you need it for your work.',
  toOverview: 'Go to the overview',
  brokenTitle: 'This page has a problem',
  brokenText: (message: string): string => `Reload it. If that does not help, please report this message: ${message}`,
  reload: 'Reload',
} as const;
