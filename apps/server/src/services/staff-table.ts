/** Rows of the table `staff`, and how their sealed parts are opened. The rules are in staff.ts and staff-door.ts. */
import type { AdminRole, RouteReply } from '@game/core';
import type { Vault } from '../lib/crypto.ts';
import type { Base } from './base.ts';

export interface StaffRow {
  id: string;
  email_enc: string;
  role: AdminRole;
  password_hash: string;
  must_change: boolean;
  password_until: number | null;
  otp_enc: string | null;
  otp_new_enc: string | null;
  otp_step: number;
  recovery: string[];
  disabled: boolean;
  created_at: number;
}
export const STAFF_COLUMNS =
  'id, email_enc, role, password_hash, must_change, password_until, otp_enc, otp_new_enc, otp_step, recovery, disabled, created_at';

const emailContext = (id: string): string => `staff-email:${id}`;
export const otpContext = (id: string): string => `staff-otp:${id}`;
/** Another one than above: a secret counts only after its first code was right. */
export const newOtpContext = (id: string): string => `staff-new-otp:${id}`;

export const sealAddress = (vault: Vault, id: string, email: string): string => vault.seal(email, emailContext(id));
export const addressOf = (vault: Vault, { id, email_enc }: Pick<StaffRow, 'id' | 'email_enc'>): string =>
  vault.open(email_enc, emailContext(id));

/** The addresses of these colleagues by their id. Whoever has gone is missing. */
export async function addressesOf({ db, vault }: Base, ids: readonly string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await db.query<Pick<StaffRow, 'id' | 'email_enc'>>(
    'SELECT id, email_enc FROM staff WHERE id::TEXT = ANY($1::TEXT[])',
    [[...new Set(ids)]],
  );
  return new Map(rows.map((row) => [row.id, addressOf(vault, row)]));
}

/** What the page asks first. It takes a server that leaves out one of the two questions for an old one. */
export const aboutMe = (vault: Vault, row: StaffRow): Required<RouteReply<'GET /admin/api/me'>> => ({
  email: addressOf(vault, row),
  role: row.role,
  needsOtpSetup: row.otp_enc === null,
  needsPasswordChange: row.must_change,
});
