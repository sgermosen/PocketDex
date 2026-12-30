/** A friendship as it stands in the database (migrations/010_friends.sql), and what each of the two sides sees of it. */
import type { FriendInfo } from '@game/core';
import type { Tx } from '../db/index.ts';

export type Side = 'a' | 'b';
export const OTHER = { a: 'b', b: 'a' } as const satisfies Record<Side, Side>;

/** What one side has said. A grown-up is the own grown-up, so there both come together. */
export interface Voice {
  playerId: string;
  saidAt: number | null;
  okAt: number | null;
  okBy: string | null;
}
export interface Friendship {
  id: string;
  createdAt: number;
  /** All four said yes. */
  since: number | null;
  a: Voice;
  b: Voice;
}

export interface FriendshipRow {
  id: string;
  a_id: string;
  a_said_at: number | null;
  a_ok_at: number | null;
  a_ok_by: string | null;
  b_id: string;
  b_said_at: number | null;
  b_ok_at: number | null;
  b_ok_by: string | null;
  created_at: number;
  since: number | null;
}
/** Of `friendships f`. */
export const FRIENDSHIP_COLUMNS =
  'f.id, f.a_id, f.a_said_at, f.a_ok_at, f.a_ok_by, f.b_id, f.b_said_at, f.b_ok_at, f.b_ok_by, f.created_at, f.since';

export const readFriendship = (r: FriendshipRow): Friendship => ({
  id: r.id,
  createdAt: r.created_at,
  since: r.since,
  a: { playerId: r.a_id, saidAt: r.a_said_at, okAt: r.a_ok_at, okBy: r.a_ok_by },
  b: { playerId: r.b_id, saidAt: r.b_said_at, okAt: r.b_ok_at, okBy: r.b_ok_by },
});

export const silent = (playerId: string): Voice => ({ playerId, saidAt: null, okAt: null, okBy: null });
export const complete = (v: Voice): boolean => v.saidAt !== null && v.okAt !== null;

/** a_id, b_id. The order of the texts is the order of PostgreSQL, because all ids here are in lower case. */
export const inOrder = (one: string, two: string): [string, string] => (one < two ? [one, two] : [two, one]);

/**
 * What one side sees. null is nothing at all: the other side does not agree among itself yet, or the support team has
 * paused who asks. No answer of the server may tell the difference to "there is nobody".
 */
export function statusFor(f: Friendship | null, side: Side, othersPaused: boolean): FriendInfo['status'] | null {
  if (!f) return null;
  if (f.since !== null) return 'friend';
  if (f[side].saidAt !== null) return f[side].okAt === null ? 'waitingParent' : 'outgoing';
  return complete(f[OTHER[side]]) && !othersPaused ? 'incoming' : null;
}

/**
 * Since when one side sees the other one: since its own yes, or since the other side agrees. Lists go by this and never
 * by created_at, because that order would tell that the other one had asked before, unseen.
 */
export const seenSince = (f: Friendship, side: Side): number =>
  Math.min(f[side].saidAt ?? Number.POSITIVE_INFINITY, f[OTHER[side]].okAt ?? Number.POSITIVE_INFINITY);

/** `ids` as inOrder() gives them. */
export async function lockFriendship(t: Tx, ids: [string, string]): Promise<Friendship | null> {
  const [row] = await t.query<FriendshipRow>(
    `SELECT ${FRIENDSHIP_COLUMNS} FROM friendships f WHERE f.a_id = $1 AND f.b_id = $2 FOR UPDATE`,
    ids,
  );
  return row ? readFriendship(row) : null;
}

export async function saveFriendship(t: Tx, { id, createdAt, since, a, b }: Friendship): Promise<void> {
  await t.query(
    `INSERT INTO friendships (id, created_at, since, a_id, a_said_at, a_ok_at, a_ok_by, b_id, b_said_at, b_ok_at, b_ok_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (id) DO UPDATE SET since = EXCLUDED.since,
       a_said_at = EXCLUDED.a_said_at, a_ok_at = EXCLUDED.a_ok_at, a_ok_by = EXCLUDED.a_ok_by,
       b_said_at = EXCLUDED.b_said_at, b_ok_at = EXCLUDED.b_ok_at, b_ok_by = EXCLUDED.b_ok_by`,
    [id, createdAt, since, ...[a, b].flatMap(({ playerId, saidAt, okAt, okBy }) => [playerId, saidAt, okAt, okBy])],
  );
}

/** So that somebody can still be found who has bothered a child and then ended the friendship. For the support team only. */
export async function rememberEnded(
  t: Tx,
  { id, a, b, since, at, by }: { id: string; a: string; b: string; since: number; at: number; by: string },
): Promise<void> {
  await t.query(
    // a grown-up may be deleted in this very second
    `INSERT INTO ended_friendships (id, a_id, b_id, since, ended_at, ended_by)
     VALUES ($1, $2, $3, $4, $5, (SELECT p.id FROM players p WHERE p.id = $6 FOR KEY SHARE))`,
    [id, a, b, since, at, by],
  );
}
