/** All pages of the console, in the order of the navigation, with the route that decides who may see them. */
import type { GuardedRoute } from '../api/context.tsx';
import type { PageName } from '../hooks/use-route.ts';
import type { IconName } from '../ui/icon.tsx';

export interface NavPage {
  page: PageName;
  label: string;
  icon: IconName;
  needs: GuardedRoute;
}
export interface NavGroup {
  /** Left out for the first one, which has only one page. */
  title?: string;
  pages: readonly NavPage[];
}

export const NAV: readonly NavGroup[] = [
  {
    pages: [{ page: 'overview', label: 'Overview', icon: 'overview', needs: 'GET /admin/api/metrics' }],
  },
  {
    title: 'Families',
    pages: [
      { page: 'players', label: 'Players', icon: 'players', needs: 'GET /admin/api/players' },
      { page: 'grants', label: 'Grants', icon: 'gift', needs: 'GET /admin/api/grants' },
      { page: 'risk', label: 'Risk queue', icon: 'shield', needs: 'GET /admin/api/risk' },
      { page: 'orders', label: 'Orders', icon: 'receipt', needs: 'GET /admin/api/orders' },
    ],
  },
  {
    title: 'The game',
    pages: [
      { page: 'live', label: 'Live', icon: 'live', needs: 'GET /admin/api/live' },
      { page: 'content', label: 'Content', icon: 'book', needs: 'GET /admin/api/me' },
      { page: 'assets', label: 'Assets', icon: 'package', needs: 'GET /admin/api/assets' },
    ],
  },
  {
    title: 'The team',
    pages: [
      { page: 'audit', label: 'Audit log', icon: 'history', needs: 'GET /admin/api/audit' },
      { page: 'staff', label: 'Staff', icon: 'badge', needs: 'GET /admin/api/staff' },
    ],
  },
];
