/** What the checks of both finished apps have in common. The rules themselves are data: apps/mobile/privacy-rules.json. */

export const CONFIGURATION = 'apps/mobile/app.config.ts';
export const TAKE_IT_OUT = 'take out the library that brings it along (docs/COMPLIANCE.md, section 5.4)';

/** What stands before the :// of our own links. game: its name out of brand.json. The same as `scheme` in the configuration. */
export const schemeOf = (game) => game.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** A number or a word that somebody has decided on. where: what sets it. */
export const decided = (what, found, { value, reason }, where) =>
  String(found) === String(value) ? [] : [`${what} ${found ?? '(nothing)'} instead of ${value} (${reason}): ${where}`];

/** Parts of the tests and of the workshop in the JavaScript of the app. It is packed for speed, but every text in it stays readable. */
export function leftovers(script, file, neverInside) {
  if (!script) return [`contains no game: ${file} is missing or empty`];
  return Object.entries(neverInside)
    .filter(([word]) => script.includes(word))
    .map(([word, why]) => `contains "${word}", ${why}`);
}
