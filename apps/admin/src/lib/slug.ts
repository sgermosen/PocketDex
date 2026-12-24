/** 'Back to school!' -> 'back-to-school' */
export const slug = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

/** `base`, or `base-2`, `base-3` ... when it is taken. */
export function freeId(base: string, taken: readonly string[]): string {
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

export const isId = (text: string): boolean => /^[a-z0-9][a-z0-9-]*$/.test(text);
