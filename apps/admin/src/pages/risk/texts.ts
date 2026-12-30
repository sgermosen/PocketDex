export const t = {
  title: 'Risk queue',
  text: 'Accounts whose app did something that ours never does. Points never block anybody by themselves: look at the reasons and decide. Children get the benefit of the doubt.',
  emptyTitle: 'Nobody looks suspicious',
  emptyText: 'Accounts show up here when their app does things that ours never does.',
  roles: { adult: 'Grown-up', kid: 'Child' } as const,
  level: (n: number): string => `level ${n}`,
  since: (day: string): string => `since ${day}`,
  ofHundred: 'of 100 points',
  open: 'Look at the player',
  clear: 'Harmless',
  pause: 'Pause the account',

  clearTitle: (name: string): string => `Is ${name} harmless?`,
  clearEffects: {
    leaves: 'The account leaves this list and its points are forgotten.',
    again: 'New signals can bring it back.',
    nothing: 'Nothing changes for the player.',
  },
  clearNote: 'What explains the signals?',
  clearPlaceholder: 'Shared phone of a youth centre',
  clearConfirm: 'Mark as harmless',
  cleared: (name: string): string => `${name} is marked as harmless.`,

  pauseTitle: (name: string): string => `Pause ${name}?`,
  pauseEffects: {
    stops: 'Progress is no longer saved on the server. Trades, gifts and purchases are refused.',
    keeps: 'Nothing is deleted. The family can still export or delete the account.',
    person: 'Only this one player is paused. The page of the player has a button for the whole family.',
    back: 'You can take this back on the page of the player.',
  },
  pauseNote: 'Why is the account paused?',
  pausePlaceholder: 'Three accounts play in turns around the clock, none of them ever makes a mistake',
  paused: (name: string): string => `${name} is paused.`,

  pausedTitle: 'Paused accounts',
  /** Section 7 of our terms. */
  pausedText: 'The longest pause first. Whoever answers us gets a second look within 14 days.',
  name: 'Name',
  role: 'Role',
  pausedSince: 'Paused since',
  pausedWhy: 'Reason',
  pausedFamily: 'with the whole family',
} as const;
