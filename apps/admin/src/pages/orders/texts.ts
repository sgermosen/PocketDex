export const t = {
  title: 'Orders',
  text: 'Everything that families have bought in the family store. The server has checked each receipt with the store.',
  status: 'Status',
  all: 'All',
  emptyTitle: 'No orders',
  emptyText: 'Nobody has bought anything yet. The store is switched off for every family until a grown-up opens it.',
  noneTitle: (status: string): string => `No order is "${status}"`,
  noneText: 'Choose another status to see more.',
} as const;
