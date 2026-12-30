/** Reads a screen like somebody who speaks only Spanish, and names everything on it that is still English. */
import { rawContent, rawContentIn } from '@game/content';
import { NICKNAME_FIRST, NICKNAME_SECOND } from '@game/core';
import { en } from '../../packages/i18n/src/en/index.ts';
import { es } from '../../packages/i18n/src/es/index.ts';
import { flatten } from '../../packages/i18n/src/translator.ts';
import type { Game } from './game.ts';

/** Words that no Spanish sentence has. They find what somebody has written into a component. */
const ENGLISH =
  /\b(the|and|you|your|we|with|of|is|are|was|it|this|that|what|who|where|how|when|walk|here|there|they|for|from|friend|light|home|today|say|go|not|my|our|its|have|been)\b/i;
/** A player has an English pair on the server and a Spanish one on the screen. */
const NICKNAME = new RegExp(`\\b(${NICKNAME_FIRST.join('|')}) (${NICKNAME_SECOND.join('|')})\\b`);

/** 'Keeper level {level}!' finds every level. A text that is only a number or a name says nothing about its language. */
const pattern = (text: string): string | null =>
  /\p{L}{3}/u.test(text.replace(/\{\w+\}/g, ''))
    ? text.replace(/[.*+?^$()[\]|\\]/g, '\\$&').replace(/\{\w+\}/g, '.+')
    : null;
const formsIn = (tree: object): string[] =>
  [...flatten(tree).values()].flatMap((leaf) => (typeof leaf === 'string' ? [leaf] : [leaf.one, leaf.other]));
const wholly = (texts: readonly string[]): RegExp =>
  new RegExp(`^(${texts.flatMap((text) => pattern(text) ?? []).join('|')})$`, 'u');
const [IN_ENGLISH, IN_SPANISH] = [wholly(formsIn(en)), wholly(formsIn(es))];

/** Names, moments, questions, stories: every text of the content that has another one in Spanish. */
const WRITTEN = new Set<string>();
(function compare(source: unknown, translated: unknown): void {
  if (typeof source === 'string' && typeof translated === 'string') {
    if (source !== translated) WRITTEN.add(source);
  } else if (source && translated && typeof source === 'object' && typeof translated === 'object')
    for (const [key, value] of Object.entries(source)) compare(value, (translated as Record<string, unknown>)[key]);
})(rawContent, rawContentIn('es'));

export const isEnglish = (text: string): boolean =>
  WRITTEN.has(text) || NICKNAME.test(text) || (!IN_SPANISH.test(text) && (IN_ENGLISH.test(text) || ENGLISH.test(text)));

/** Everything on the screen that is English, for an eye and for an ear. */
export async function englishOn({ page }: Game): Promise<string[]> {
  const texts = await page.evaluate(() => {
    const seen = (element: Element | null) => element?.checkVisibility({ visibilityProperty: true }) ?? false;
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      if (seen(node.parentElement) && !node.parentElement!.closest('script, style'))
        found.add(node.textContent!.trim());
    for (const element of document.querySelectorAll('[aria-label]'))
      if (seen(element)) found.add(element.getAttribute('aria-label')!.trim());
    return [...found].filter(Boolean);
  });
  return texts.filter(isEnglish);
}
