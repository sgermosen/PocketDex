/**
 * Sends the mails that are due. The queue keeps its troubles to itself, because a request must not fail on a mail server.
 * Here somebody has to hear of them: a parent waits for the letter that lets a child play.
 */
import { MINUTE } from '@game/core';
import { spanOf } from '../lib/spans.ts';
import type { Base } from '../services/base.ts';
import type { Outbox } from '../services/outbox.ts';

/** A mail server that is started anew, or that wants to be asked twice, is back by then. */
const PATIENCE_MS = 30 * MINUTE;

export async function sendMails({ clock }: Base, outbox: Outbox): Promise<string> {
  await outbox.flush();
  const { count, since } = await outbox.waiting();
  if (since === undefined) return 'mail queue looked through';
  const waited = clock.now() - since;
  const says = `${count} ${count === 1 ? 'mail is' : 'mails are'} waiting, the oldest for ${spanOf(waited)}`;
  if (waited > PATIENCE_MS) throw new Error(says);
  return says;
}
