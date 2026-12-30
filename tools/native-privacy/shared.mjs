/** What the checks of both finished apps have in common. The rules themselves are data: apps/mobile/privacy-rules.json. */

export const CONFIGURATION = 'apps/mobile/app.config.ts';
export const TAKE_IT_OUT = 'take out the library that brings it along (docs/COMPLIANCE.md, section 5.4)';

/** What stands before the :// of our own links. game: its name out of brand.json. The same as `scheme` in the configuration. */
export const schemeOf = (game) => game.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** A number or a word that somebody has decided on. where: what sets it. */
export const decided = (what, found, { value, reason }, where) =>
  String(found) === String(value) ? [] : [`${what} ${found ?? '(nothing)'} instead of ${value} (${reason}): ${where}`];

/**
 * "Nothing forbidden was found" counts only where something was found that is always there. Otherwise the day on which an app is packed in a new way would
 * make us blind, and every build would be green.
 */
export const unread = (text, always, where) =>
  text.includes(always)
    ? []
    : [
        `shows no ${always} in ${where}, so nothing forbidden would be found there either: tools/native-privacy cannot read it`,
      ];

/** Parts of the tests and of the workshop in the JavaScript of the app. It is packed for speed, but every text in it stays readable. */
export function leftovers(script, file, neverInside) {
  if (!script) return [`contains no game: ${file} is missing or empty`];
  return [
    // with this the game asks for the invitation that has started it
    ...unread(script, 'getInitialURL', file),
    ...Object.entries(neverInside)
      .filter(([word]) => script.includes(word))
      .map(([word, why]) => `contains "${word}", ${why}`),
  ];
}
