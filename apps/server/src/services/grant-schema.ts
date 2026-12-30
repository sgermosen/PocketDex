/** The exact form of a reward that comes from the console: a gift of the support team, or what an offer or a festival brings. */
import type { Grant } from '@game/core';
import { BALANCE } from '@game/core';
import { z } from 'zod';

type Kind = Grant['type'];

/** Whether something with this id exists is decided by the rules. */
const id = z.string().min(1).max(80);
const count = z.number().int().min(1).max(BALANCE.limits.grantMax);
const object = <K extends Kind, S extends z.ZodRawShape>(type: K, shape: S) =>
  z.strictObject({ type: z.literal(type), ...shape });

/** A new kind in core does not compile here until it has its form. */
const forms = {
  item: object('item', { id, qty: count }),
  buttons: object('buttons', { amount: count }),
  thread: object('thread', { amount: count }),
  light: object('light', { amount: count }),
  xp: object('xp', { amount: count }),
  cosmetic: object('cosmetic', { id }),
  creature: object('creature', { speciesId: id }),
  meet: object('meet', { speciesId: id }),
  seed: object('seed', { speciesId: id, meters: count }),
  pot: object('pot', {}),
  pass: object('pass', { days: count }),
} satisfies { [K in Kind]: z.ZodType<Extract<Grant, { type: K }>> };
type Form = (typeof forms)[Kind];

export const grantSchema = z.discriminatedUnion(
  'type',
  Object.values(forms) as [Form, ...Form[]],
) satisfies z.ZodType<Grant>;
