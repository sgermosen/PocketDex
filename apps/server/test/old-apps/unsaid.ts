/** Finds the fields of a form that no example has. Without this a new field would be left out of what we keep of a version, and nobody would notice. */
import { z } from 'zod';

/** The few words of JSON Schema that our forms use. */
interface Shape {
  const?: unknown;
  properties?: Record<string, Shape>;
  items?: Shape;
  oneOf?: Shape[];
  anyOf?: Shape[];
}
type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;

/** `kind: 'wild'` and other words with only one possible value tell which kind somebody means. */
const fixedWords = (shape: Shape): Fields =>
  Object.fromEntries(
    Object.entries(shape.properties ?? {}).flatMap(([key, inner]) => ('const' in inner ? [[key, inner.const]] : [])),
  );

function missing(shape: Shape, said: unknown[], at: string): string[] {
  if (!said.length) return [at];
  // texts and numbers have no fields, whatever they may be
  const kinds = (shape.oneOf ?? shape.anyOf)?.filter((kind) => kind.properties);
  if (kinds)
    return kinds.flatMap((kind) => {
      const words = Object.entries(fixedWords(kind));
      const those = said.filter((one) => isObject(one) && words.every(([key, word]) => one[key] === word));
      return missing(kind, those, `${at} ${words.map(([, word]) => word).join(' ')}`);
    });
  if (shape.items) return missing(shape.items, said.flat(), at);
  return Object.entries(shape.properties ?? {}).flatMap(([key, inner]) =>
    missing(
      inner,
      said.filter(isObject).flatMap((one) => (key in one ? [one[key]] : [])),
      `${at} ${key}`,
    ),
  );
}

/** The path of every field and every kind that `form` knows and nobody uses. */
export const unsaid = (form: z.ZodType, said: unknown[], at: string): string[] =>
  missing(z.toJSONSchema(form, { io: 'input', unrepresentable: 'any' }) as Shape, said, at);
