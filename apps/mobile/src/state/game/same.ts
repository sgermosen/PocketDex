/** Do two plain JSON values say the same? Sums of metres may differ in the last digits because they were added in another order. */
const EPSILON = 1e-6;

export function same(a: unknown, b: unknown, ignore?: ReadonlySet<string>): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= EPSILON;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const one = a as Record<string, unknown>;
  const two = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(one), ...Object.keys(two)])) {
    if (!ignore?.has(key) && !same(one[key], two[key])) return false;
  }
  return true;
}

/** Change with every command, whatever it did. */
const BOOKS: ReadonlySet<string> = new Set(['seq', 'updatedAt']);
/** Is a player the same apart from the bookkeeping? */
export const samePlayer = (a: object, b: object): boolean => same(a, b, BOOKS);
