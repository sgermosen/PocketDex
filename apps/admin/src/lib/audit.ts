/** Audit rows in words. Actions and details that are not known here are still shown, as they were stored. */
import type { AdminRole, AuditRow, Grant, PauseReason } from '@game/core';
import { t as words } from '../parts/texts.ts';
import type { IconName } from '../ui/icon.tsx';
import { describeGrants } from './grants.ts';
import { spaced } from './ledger.ts';
import { ROLE_NAMES } from './names.ts';

const ACTIONS: Record<string, readonly [IconName, string]> = {
  login: ['key', 'Signed in'],
  'login.failed': ['warning', 'Failed to sign in'],
  logout: ['signOut', 'Signed out'],
  'password.changed': ['lock', 'Changed the own password'],
  'otp.linked': ['phone', 'Linked an authenticator app'],
  'player.view': ['eye', 'Looked at a player'],
  'list.players': ['eye', 'Looked through the list of players'],
  'list.orders': ['eye', 'Looked through the list of orders'],
  'list.risk': ['eye', 'Looked at the risk queue'],
  'player.grant': ['gift', 'Gave something to a player'],
  'player.suspend': ['stop', 'Paused a player'],
  'player.resume': ['done', 'Let a player continue'],
  'family.suspend': ['stop', 'Paused a player with the whole family'],
  'family.resume': ['done', 'Let a player continue with the whole family'],
  'grant.approve': ['done', 'Agreed to a grant'],
  'grant.reject': ['close', 'Turned down a grant'],
  'risk.clear': ['done', 'Cleared a player in the risk queue'],
  'risk.suspend': ['stop', 'Paused a player in the risk queue'],
  'order.refund': ['receipt', 'Refunded an order'],
  'live.publish': ['live', 'Published live changes'],
  'staff.create': ['badge', 'Added somebody to the team'],
  'staff.change': ['badge', 'Changed an account of the team'],
};

export const actionIcon = (action: string): IconName => ACTIONS[action]?.[0] ?? 'dot';
export const actionName = (action: string): string => ACTIONS[action]?.[1] ?? spaced(action);

export type TargetKind = 'player' | 'order' | 'staff' | 'other';
export function targetKind({ action, target }: Pick<AuditRow, 'action' | 'target'>): TargetKind | undefined {
  if (!target) return undefined;
  const area = action.split('.')[0];
  if (area === 'player' || area === 'family' || area === 'grant' || area === 'risk') return 'player';
  if (area === 'order' || area === 'staff') return area;
  return area === 'live' || area === 'list' ? undefined : 'other';
}

/** One detail in words, or undefined when it says nothing new. */
function describe(key: string, value: unknown): string | undefined {
  switch (key) {
    case 'reason':
    case 'note':
      return `"${String(value)}"`;
    case 'grants':
      return Array.isArray(value) ? describeGrants(value as Grant[]) : String(value);
    case 'status':
      return value === 'pending' ? 'Waits for a second person' : undefined;
    case 'version':
      return `Version ${String(value)}`;
    case 'role':
      return `Role: ${ROLE_NAMES[value as AdminRole] ?? String(value)}`;
    case 'email':
      return String(value);
    case 'disabled':
      return value ? 'Account switched off' : 'Account switched on';
    case 'resetOtp':
      return value ? 'Authenticator app unlinked' : undefined;
    case 'newPassword':
      return value ? 'New one-time password' : undefined;
    case 'why':
      return `Reason: ${words.pauseReasons[value as PauseReason] ?? String(value)}`;
    case 'letters':
      return value === 1 ? '1 letter' : `${String(value)} letters`;
    case 'loggedOut':
      return value ? 'Logged out of all phones, password forgotten' : undefined;
    case 'family':
      // only so that the export keeps silent, see services/pauses.ts of the server
      return undefined;
    case 'requestedBy':
      return `Asked for by ${String(value)}`;
    default:
      return `${spaced(key)}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`;
  }
}

const FAILED_PART: Record<string, string> = {
  password: 'Wrong password',
  code: 'Wrong one-time code',
  locked: 'Account was locked',
};

export function describeDetail({ action, detail }: Pick<AuditRow, 'action' | 'detail'>): string[] {
  if (detail === undefined || detail === null) return [];
  if (typeof detail !== 'object') return [String(detail)];
  return Object.entries(detail).flatMap(([key, value]) => {
    if (action === 'login.failed' && key === 'reason') return [FAILED_PART[String(value)] ?? String(value)];
    return describe(key, value) ?? [];
  });
}
