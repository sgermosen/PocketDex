import type { ReactNode } from 'react';
import { inWords, JOINER, pieces } from './hyphens.ts';

export const joined = (text: string): string =>
  pieces(text)
    .map((piece, i) => (i % 2 ? piece.replaceAll('-', `-${JOINER}`) : piece))
    .join('');
/** What a text shows, with every word that has a hyphen in one piece. The very same thing = there is no such word. */
export const together = (children: ReactNode): ReactNode => inWords(children, joined);
