/**
 * What stays of a yes when the child has gone, or the grown-up who said it: enough to answer whoever writes "I never
 * agreed". A line holds a keyed hash of the address, which text it was, and two times. Not for which child, how many there
 * were or which family: nobody can put that together again. docs/legal/DATA_MAP.md, 3 A.
 */
import { DAY } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import type { Lookup } from '../lib/crypto.ts';
import { newId } from '../lib/ids.ts';
import { normalEmail } from './accounts.ts';

/**
 * Our proposal until a lawyer has answered L17 in docs/COMPLIANCE.md. With 0 no line is written, and all others go tonight:
 * then the sentences about it go as well, see docs/legal/README.md, section 3.
 */
export const PROOF_YEARS: number = 3;
const PROOF_DAYS = PROOF_YEARS * 365;

export interface ConsentProof {
  /** The text, as in /consent/<version> on our website. */
  version: string;
  at: number;
  endedAt: number;
  /** False: somebody else had said this yes and had left the family. This grown-up was still there when it ended. */
  own: boolean;
}

/** A kind of its own: from an account nobody finds its lines without the key, and from a line nobody finds an account. */
const hashOf = (lookup: Lookup, address: string): string => lookup.hash('consent', normalEmail(address));

export async function keepProof(t: Tx, lookup: Lookup, address: string, proof: ConsentProof): Promise<void> {
  await t.query('INSERT INTO consent_proofs (id, who, version, at, ended_at, own) VALUES ($1, $2, $3, $4, $5, $6)', [
    newId(),
    hashOf(lookup, address),
    proof.version,
    proof.at,
    proof.endedAt,
    proof.own,
  ]);
}

export const proofsOf = (db: Queryable, lookup: Lookup, address: string): Promise<ConsentProof[]> =>
  db.query<ConsentProof>(
    'SELECT version, at, ended_at AS "endedAt", own FROM consent_proofs WHERE who = $1 ORDER BY at, ended_at',
    [hashOf(lookup, address)],
  );

export async function forgetOldProofs(db: Queryable, now: number): Promise<number> {
  return (await db.query('DELETE FROM consent_proofs WHERE ended_at <= $1', [now - PROOF_DAYS * DAY])).count;
}
