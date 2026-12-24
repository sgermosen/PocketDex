import type { Band, ColorRef, ColorSpec, Move, PaintLayer, PartSpec } from './types.ts';

/**
 * Every kit part and every paint declares its arguments once. The same table gives the defaults, the
 * TypeScript types, the messages of the recipe checker and the reference in the artists' README.
 */
export interface ArgumentTypes {
  number: number;
  numbers: number[];
  size: number | number[];
  points: number[][];
  text: string;
  texts: string[];
  color: ColorRef;
  fade: ColorSpec;
  colors: ColorRef[];
  flag: boolean;
  finish: string;
  paint: PaintLayer[];
  bands: Band[];
  move: Move | Move[];
  parts: PartSpec[];
  /** Something with a structure of its own. */
  data: unknown;
}
export type ArgumentKind = keyof ArgumentTypes;

export interface Argument<K extends ArgumentKind = ArgumentKind, Given extends boolean = boolean> {
  kind: K;
  about: string;
  fallback?: ArgumentTypes[K];
  choices?: readonly string[];
  /** Only for types: true when the argument always has a value. */
  given?: Given;
}
export type Arguments = Record<string, Argument>;

export type Values<A extends Arguments> = {
  [N in keyof A as A[N] extends Argument<ArgumentKind, true> ? N : never]: ArgumentTypes[A[N]['kind']];
} & {
  [N in keyof A as A[N] extends Argument<ArgumentKind, true> ? never : N]?: ArgumentTypes[A[N]['kind']];
};

const withDefault =
  <K extends ArgumentKind>(kind: K) =>
  (fallback: ArgumentTypes[K], about: string): Argument<K, true> => ({ kind, about, fallback });

const optional =
  <K extends ArgumentKind>(kind: K) =>
  (about: string): Argument<K, false> => ({ kind, about });

/** Arguments that always have a value. */
export const number = withDefault('number');
export const numbers = withDefault('numbers');
export const size = withDefault('size');
export const points = withDefault('points');
export const color = withDefault('color');
export const fade = withDefault('fade');
export const colors = withDefault('colors');
export const flag = withDefault('flag');
export const finish = withDefault('finish');
export const texts = withDefault('texts');
export const choice = (fallback: string, choices: readonly string[], about: string): Argument<'text', true> => ({
  kind: 'text',
  about,
  fallback,
  choices,
});

/** Arguments that may be left out; the part then follows its own rule. */
export const maybe = {
  number: optional('number'),
  numbers: optional('numbers'),
  size: optional('size'),
  points: optional('points'),
  text: optional('text'),
  texts: optional('texts'),
  color: optional('color'),
  fade: optional('fade'),
  colors: optional('colors'),
  finish: optional('finish'),
  paint: optional('paint'),
  bands: optional('bands'),
  move: optional('move'),
  parts: optional('parts'),
  flag: optional('flag'),
  data: optional('data'),
};

/** Loaders list the exports of a file in different orders; the guide for artists needs one. */
export const byName = <T>(words: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(words).sort(([a], [b]) => (a < b ? -1 : 1)));

export function withDefaults<A extends Arguments>(declared: A, given: Record<string, unknown>): Values<A> {
  const out: Record<string, unknown> = { ...given };
  for (const [name, argument] of Object.entries(declared)) {
    if (out[name] === undefined && argument.fallback !== undefined) out[name] = argument.fallback;
  }
  return out as Values<A>;
}
