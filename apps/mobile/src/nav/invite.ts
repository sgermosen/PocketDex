import brand from '../../../../brand.json';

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
