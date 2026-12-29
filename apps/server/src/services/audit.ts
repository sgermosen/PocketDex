/**
 * Who did what in the operations console. A line is never changed, and it holds the id of a colleague instead of the
 * address: that is only put in while somebody reads it.
 */
import type { AuditRow, Page } from '@game/core';
import type { Queryable } from '../db/index.ts';
import { json } from '../db/index.ts';
import type { Base } from './base.ts';
import { addressesOf } from './staff-table.ts';

/** Somebody of the team, or the name of whatever else did it, such as "command line". */
export type Actor = { staff: string } | { name: string };

interface Row {
  id: number;
  at: number;
  staff_id: string | null;
  actor: string | null;
  action: string;
  target: string | null;
  detail: object | null;
}

const PAGE = 25;

/** Who had asked for what this line decides about. */
const askedBy = ({ detail }: Row): string | undefined => {
  const id = (detail as { requestedBy?: unknown } | null)?.requestedBy;
  return typeof id === 'string' ? id : undefined;
};

export class AuditLog {
  private readonly base: Base;

  constructor(base: Base) {
    this.base = base;
  }

  /**
   * With the transaction that changes something as `db`, nothing happens without its line and no line is wrong.
   * `target` and `detail` never hold an address, a secret, a code, or anything that was typed into the log-in.
   */
  async write(db: Queryable, who: Actor, action: string, target?: string, detail?: object): Promise<void> {
    await db.query('INSERT INTO audit (at, staff_id, actor, action, target, detail) VALUES ($1, $2, $3, $4, $5, $6)', [
      this.base.clock.now(),
      'staff' in who ? who.staff : null,
      'name' in who ? who.name : null,
      action,
      target ?? null,
      detail ? json(detail) : null,
    ]);
  }

  /** Newest first. `cursor` is the id of the last line that the page before has shown. */
  async page(cursor?: string): Promise<Page<AuditRow>> {
    const found = await this.base.db.query<Row>(
      `SELECT id, at, staff_id, actor, action, target, detail FROM audit
       WHERE $1::BIGINT IS NULL OR id < $1 ORDER BY id DESC LIMIT $2`,
      [cursor ?? null, PAGE + 1],
    );
    const rows = found.slice(0, PAGE);
    const ids = rows.flatMap((row) => [row.staff_id, askedBy(row)]).filter((id) => typeof id === 'string');
    const addresses = await addressesOf(this.base, ids);
    const last = rows.at(-1);
    return {
      rows: rows.map((row) => readable(row, addresses)),
      ...(last && found.length > PAGE ? { next: String(last.id) } : {}),
    };
  }
}

/** Somebody who has gone keeps the id: the line still says that it was the same person as before. */
function readable(row: Row, addresses: ReadonlyMap<string, string>): AuditRow {
  const { id, at, staff_id, actor, action, target, detail } = row;
  const asked = askedBy(row);
  return {
    id: String(id),
    at,
    actor: staff_id === null ? (actor ?? '') : (addresses.get(staff_id) ?? staff_id),
    action,
    ...(target === null ? {} : { target }),
    ...(detail === null
      ? {}
      : { detail: asked === undefined ? detail : { ...detail, requestedBy: addresses.get(asked) ?? asked } }),
  };
}
