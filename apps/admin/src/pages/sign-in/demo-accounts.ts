/** Accounts of `npm run dev:demo`, shared by its in-memory server and its sign-in page. No real server knows them. */
import type { AdminRole } from '@game/core';

export interface DemoAccount {
  email: string;
  role: AdminRole;
  /** Has never signed in: goes through the first steps. */
  fresh?: boolean;
}

export const DEMO_PASSWORD = 'lanterns-glow-softly';
export const DEMO_CODE = '123456';
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { email: 'olive@example.com', role: 'owner' },
  { email: 'edda@example.com', role: 'editor' },
  { email: 'sami@example.com', role: 'support' },
  { email: 'vera@example.com', role: 'viewer' },
  { email: 'nils@example.com', role: 'support', fresh: true },
];
