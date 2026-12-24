/** Types that turn the English texts into typed keys and typed parameters. */
import type { en } from './en/index.ts';

/** A text that depends on a number. A group with exactly these two keys is always read as a plural. */
export interface Plural {
  one: string;
  other: string;
}
export type Leaf = string | Plural;

/** Every area with its English texts. English is the source of all keys. */
export type Texts = typeof en;

type KeysOf<T> = {
  [K in keyof T & string]: T[K] extends Leaf ? K : `${K}.${KeysOf<T[K]>}`;
}[keyof T & string];

/** 'common.button.ok', 'home.title' ... */
export type TextKey = KeysOf<Texts>;

type ValueAt<T, K extends string> = K extends `${infer Head}.${infer Rest}`
  ? Head extends keyof T
    ? ValueAt<T[Head], Rest>
    : never
  : K extends keyof T
    ? T[K]
    : never;

/** Names between braces: 'Hello {name}' -> 'name'. */
type NamesIn<S> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | NamesIn<Rest> : never;

type ParamNames<V> = V extends string
  ? NamesIn<V>
  : V extends Plural
    ? 'count' | NamesIn<V['one']> | NamesIn<V['other']>
    : never;

/** What a text wants to know. Numbers are written the way the language writes them. */
export type TextParams<K extends TextKey> = {
  [N in ParamNames<ValueAt<Texts, K>>]: N extends 'count' ? number : string | number;
};

/** No second argument for plain texts, a typed object for all others. */
export type TextArgs<K extends TextKey> = [ParamNames<ValueAt<Texts, K>>] extends [never]
  ? []
  : [params: TextParams<K>];

/**
 * The same tree in another language. Missing texts are allowed while somebody is still writing: the app shows
 * English instead, `npm run missing -w @game/i18n` lists them and the tests insist on them before a release.
 */
export type Translation<T> = {
  [K in keyof T]?: T[K] extends string ? string : T[K] extends Plural ? Plural : Translation<T[K]>;
};
