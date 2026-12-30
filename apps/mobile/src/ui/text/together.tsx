/** Only for the test harness: there a style keeps "grown-up" in one line, so that a test finds the text as it is written. On phones together.native.ts takes the place of this file. */
import type { ReactNode } from 'react';
import type { TextStyle } from 'react-native';
import { Text } from 'react-native';
import { inWords, pieces } from './hyphens.ts';

const IN_ONE_LINE = { whiteSpace: 'nowrap' } as TextStyle;

const joined = (text: string): ReactNode => {
  const all = pieces(text);
  if (all.length === 1) return text;
  return all.map((piece, i) =>
    i % 2 ? (
      <Text key={i} style={IN_ONE_LINE}>
        {piece}
      </Text>
    ) : (
      piece
    ),
  );
};
/** What a text shows, with every word that has a hyphen in one piece. The very same thing = there is no such word. */
export const together = (children: ReactNode): ReactNode => inWords(children, joined);
