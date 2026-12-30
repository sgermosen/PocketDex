/** What both checks of a finished app share. The rules themselves are data: apps/mobile/privacy-rules.json. */

/** A number or word that somebody has decided. where: the place that sets it. */
export const decided = (what, is, { value, reason }, where) =>
  String(is) === String(value) ? [] : [`${what} ${is ?? 'unknown'}, decided was ${value} (${reason}): ${where}`];

/** The JavaScript of the app as text. Its engine keeps words as they are, so what belongs to tests and developers can be found by its name. */
export function leftovers(script, file, neverInside) {
  if (!script) return [`has no game in it: ${file} is missing or empty`];
  return Object.entries(neverInside)
    .filter(([name]) => script.includes(name))
    .map(([name, why]) => `contains "${name}", ${why}`);
}
