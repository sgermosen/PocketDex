export const t = {
  title: 'Audit log',
  text: 'Who did what in this console, newest first. Nobody can change or delete these lines.',
  when: 'When',
  who: 'Who',
  what: 'What',
  about: 'About',
  detail: 'Details',
  player: 'Player',
  order: 'Order',
  zone: (zone: string): string => `Times are in your time zone (${zone}).`,
  empty: 'Nothing has happened yet',
  emptyText: 'Every sign-in and every change will appear here.',
} as const;
