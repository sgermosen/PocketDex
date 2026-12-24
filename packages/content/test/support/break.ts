/** Plants a mistake into a copy of the real data and reads what the check says about it. */
import type { RawContent } from '@game/core';
import type { ContentProblem } from '../../src/index.ts';
import { rawContent, validateContent } from '../../src/index.ts';

export type Break = (raw: RawContent) => unknown;

export function allProblemsAfter(breakIt: Break, language = 'en'): ContentProblem[] {
  const raw = structuredCopy(rawContent);
  breakIt(raw);
  return validateContent(raw, language);
}

export const problemsAfter = (breakIt: Break, language = 'en', level: ContentProblem['level'] = 'error'): string[] =>
  allProblemsAfter(breakIt, language)
    .filter((p) => p.level === level)
    .map((p) => `${p.where}: ${p.message}`);

export const structuredCopy = <T>(data: T): T => JSON.parse(JSON.stringify(data)) as T;

/** The first one that fits. The test fails loudly when the shipped content has no such thing any more. */
export function first<T>(list: readonly T[], fits: (x: T) => boolean = () => true): T {
  const found = list.find(fits);
  if (found === undefined) throw new Error('The shipped content has no example for this test');
  return found;
}
