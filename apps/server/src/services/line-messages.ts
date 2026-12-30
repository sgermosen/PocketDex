/** What a phone may say on the open line. Every text and every list has an end, and a place is refused as in a body. */
import type { ClientMessage, MatchAction } from '@game/core';
import { BALANCE, EMOTES } from '@game/core';
import { z } from 'zod';
import { refuse } from '../http/errors.ts';
import type { KnownWord } from '../http/privacy.ts';
import { refusePlaces } from '../http/privacy.ts';
import { refuseBrokenTexts } from '../http/texts.ts';

const id = z.string().min(1).max(80);
const timing = z.number();
/** The server writes the lane of the sender into every move, so what stands here does not matter. */
const lane = z
  .number()
  .int()
  .min(0)
  .max(BALANCE.match.maxLanes - 1);

const move = z.discriminatedUnion('do', [
  z.strictObject({ lane, do: z.literal('cheer'), timing }),
  z.strictObject({ lane, do: z.literal('special'), timing }),
  z.strictObject({ lane, do: z.literal('swap'), to: z.number().int().min(0).max(5) }),
  z.strictObject({ lane, do: z.literal('snack') }),
  z.strictObject({ lane, do: z.literal('guard'), timing }),
]) satisfies z.ZodType<MatchAction>;

export const messageSchema = z.discriminatedUnion('t', [
  z.strictObject({
    t: z.literal('auth'),
    token: z.string().max(100),
    timestamp: z.string().max(20),
    nonce: z.string().max(64),
    signature: z.string().max(100),
  }),
  z.strictObject({ t: z.literal('ping') }),
  z.strictObject({ t: z.literal('party.create') }),
  z.strictObject({ t: z.literal('party.join'), code: z.string().min(1).max(20) }),
  z.strictObject({ t: z.literal('party.leave') }),
  z.strictObject({ t: z.literal('emote'), id: z.enum(EMOTES) }),
  z.strictObject({ t: z.literal('coop.open'), stage: id }),
  // how many friends somebody may bring is a rule of the table; this only stops nonsense
  z.strictObject({ t: z.literal('coop.ready'), uids: z.array(id).max(10) }),
  z.strictObject({ t: z.literal('coop.begin') }),
  z.strictObject({ t: z.literal('coop.act'), action: move }),
]) satisfies z.ZodType<ClientMessage>;

/** Compile-time alarm: names a message or a move that core has and this file forgot. */
type Forgotten =
  | Exclude<ClientMessage['t'], z.infer<typeof messageSchema>['t']>
  | Exclude<MatchAction['do'], z.infer<typeof move>['do']>;
const nothingForgotten: [Forgotten] extends [never] ? true : Forgotten = true;
void nothingForgotten;

/** Throws what the phone may hear about a message that cannot be read. */
export function readMessage(text: string, known: KnownWord): ClientMessage {
  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    throw refuse('invalid', 'This is not JSON');
  }
  refusePlaces(message, known);
  refuseBrokenTexts(message);
  return messageSchema.parse(message);
}
