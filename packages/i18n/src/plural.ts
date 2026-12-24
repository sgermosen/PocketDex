/** Which form of a plural fits a number. */
import type { Plural } from './types.ts';

type Rule = (count: number) => keyof Plural;

/** Good for English and Spanish, and the only rule on engines without Intl.PluralRules (Hermes). */
const simple: Rule = (count) => (Math.abs(count) === 1 ? 'one' : 'other');

export function pluralRule(tag: string): Rule {
  try {
    const rules = new Intl.PluralRules(tag);
    // some languages know more forms ("many" millions in Spanish); our texts only need two
    return (count) => (rules.select(count) === 'one' ? 'one' : 'other');
  } catch {
    return simple;
  }
}
