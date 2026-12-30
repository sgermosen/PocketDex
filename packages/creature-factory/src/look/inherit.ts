import type { Look, PartSpec } from './types.ts';

/**
 * Evolutions and festival variants are written as differences: {"extends": "candelina", ...changes}.
 *
 * - Objects are merged key by key; null removes a key; lists and plain values are replaced.
 * - Parts are matched by "id" (kit parts without one by their kit name). A known id changes that part in
 *   place, {"id": "...", "gone": true} removes it, a new id is added at the end.
 */
export function inherit(look: Look, find: (id: string) => Look | undefined, seen: readonly string[] = []): Look {
  if (!look.extends) return look;
  if (seen.includes(look.extends)) throw new Error(`"${look.id}" extends itself`);
  const base = find(look.extends);
  if (!base) throw new Error(`"${look.id}" extends the unknown recipe "${look.extends}"`);
  const { extends: from, parts = [], ...changes } = look;
  // the level of detail and what somebody has decided about the warnings belong to one recipe
  const { parts: old, detail: _detail, meant: _meant, ...rest } = inherit(base, find, [...seen, from as string]);
  return { ...(merge(rest, changes) as unknown as Look), parts: mergeParts(old, parts) };
}

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => x !== null && typeof x === 'object' && !Array.isArray(x);
const keyOf = (part: PartSpec): string | undefined => part.id ?? part.use;

function merge(base: object, changes: object): Json {
  const out = { ...base } as Json;
  for (const [key, value] of Object.entries(changes)) {
    const old = out[key];
    if (value === null) delete out[key];
    else out[key] = isObject(value) && isObject(old) ? merge(old, value) : value;
  }
  return out;
}

function mergeParts(base: readonly PartSpec[], changes: readonly PartSpec[]): PartSpec[] {
  const out = [...base];
  for (const part of changes) {
    const key = keyOf(part);
    const i = key === undefined ? -1 : out.findIndex((p) => keyOf(p) === key);
    if (part.gone) {
      if (i < 0) throw new Error(`There is no part "${key}" to remove`);
      out.splice(i, 1);
    } else if (i < 0) out.push(part);
    // another shape shares nothing with the old one but its name
    else out[i] = part.shape && part.shape !== out[i].shape ? part : (merge(out[i], part) as PartSpec);
  }
  return out;
}
