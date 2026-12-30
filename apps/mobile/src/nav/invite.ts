import { MINUTE } from '@game/core';
import brand from '../../../../brand.json';
import type { LocalStorage } from '../contracts/services.ts';

/** The same address as `scheme` in app.config.ts. */
const SCHEME = brand.game.toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * The only link from outside that the app understands: an invitation into a family. It never joins anything by itself, it
 * only fills in the code after a grown-up has agreed. Everything else is ignored.
 */
const LINK = new RegExp(`^${SCHEME}:\\/\\/\\/?join\\/?\\?code=([^&#]{1,24})$`, 'i');
/** Alphabet and length of the server's codes (apps/server/src/lib/codes.ts). */
const CODE = /^[BCDFGHJKMNPQRSTVWXYZ2-9]{8}$/;

/** What somebody typed or scanned, without spaces and dashes. null = not a family code. */
export function familyCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, '');
  return CODE.test(code) ? code : null;
}

/** For the QR picture on the phone of the grown-up. Scanned by the camera of the phone it opens the app. */
export const inviteLink = (code: string): string => `${SCHEME}://join?code=${code}`;

/** Reads a link or the text of a scanned picture. null = not for us. */
export function codeFromLink(text: string): string | null {
  const link = LINK.exec(text.trim());
  return link ? familyCode(link[1]!) : null;
}

/** Then the server has forgotten the code (CODE_MS in apps/server/src/services/families.ts). */
const LIFE_MS = 10 * MINUTE;
const LAST = 'invitation';

/**
 * The code in the link that has started the app. An Android phone that fetches the app from its list of recent ones starts it with the old link
 * again, weeks later, too: nobody may be asked for a grown-up because of a code that has died long ago. null = nothing to ask.
 */
export async function startedWith(
  url: string | null | undefined,
  local: Pick<LocalStorage, 'get' | 'set'>,
  now: number,
): Promise<string | null> {
  const code = url && codeFromLink(url);
  if (!code) return null;
  const last = await local.get<{ code: string; at: number }>(LAST);
  if (last?.code === code) return now - last.at < LIFE_MS ? code : null;
  await local.set(LAST, { code, at: now });
  return code;
}
