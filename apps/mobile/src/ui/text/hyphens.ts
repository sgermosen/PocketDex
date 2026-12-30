/**
 * "grown-up" is one word: a line does not end behind its hyphen. Pure.
 *
 * A phone reads that from a sign without a width behind the hyphen, U+2060. The hyphen that never breaks, U+2011, is in neither of our fonts, so a
 * phone would borrow it from another one. A browser has a style for it, and there the text stays exactly what is written in packages/i18n.
 */
import type { ReactElement, ReactNode } from 'react';
import { cloneElement, isValidElement } from 'react';

export const JOINER = '\u2060';

const HYPHENATED = /[\p{L}\p{M}\p{N}’']+(?:-[\p{L}\p{M}\p{N}’']+)+/gu;
/** Addresses are long, and may end a line where they like. */
const BEFORE = /[/@.]$/;
const AFTER = /^(?:[/@]|\.[\p{L}\p{N}])/u;

/** The text in pieces: every second one, from the second on, is a word with a hyphen. A single piece = there is none. */
export function pieces(text: string): string[] {
  const found: string[] = [];
  let from = 0;
  if (!text.includes('-')) return [text];
  for (const { 0: word, index } of text.matchAll(HYPHENATED)) {
    const to = index + word.length;
    if (BEFORE.test(text.slice(0, index)) || AFTER.test(text.slice(to, to + 2))) continue;
    found.push(text.slice(from, index), word);
    from = to;
  }
  return [...found, text.slice(from)];
}

/** What was written side by side needs no keys, but a list of it does. */
const keyed = (one: ReactNode, i: number): ReactNode =>
  isValidElement(one) && one.key === null ? cloneElement(one, { key: i }) : one;

/** Goes through what stands in a <Words>, also through words in it that are bold or lead somewhere. Without any hyphen it gives back the very same. */
export function inWords(children: ReactNode, change: (text: string) => ReactNode): ReactNode {
  if (typeof children === 'string') return change(children);
  if (Array.isArray(children)) {
    const next = children.map((one: ReactNode) => inWords(one, change));
    return next.some((one, i) => one !== children[i]) ? next.map(keyed) : children;
  }
  if (!isValidElement(children)) return children;
  const element = children as ReactElement<{ children?: ReactNode }>;
  const inside = element.props.children;
  const next = inWords(inside, change);
  return next === inside ? children : cloneElement(element, undefined, next);
}
