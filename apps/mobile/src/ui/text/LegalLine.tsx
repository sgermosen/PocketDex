import { StyleSheet, Text } from 'react-native';
import type { LegalWord, LegalWords } from '../../contracts/legal.ts';
// an iPhone has another file for this one, so the import has no ending
import { SLANTED } from '../theme/fonts';
import { TYPE } from '../theme/type.ts';
import type { WordsProps } from './Words.tsx';
import { Words } from './Words.tsx';

export interface LegalLineProps extends Omit<WordsProps, 'children'> {
  words: LegalWords;
  /** Left out where the whole line already is something to touch. */
  onFollow?: ((word: LegalWord) => void) | undefined;
}

/** Letters that are not heavy already. */
const LIGHT: ReadonlySet<LegalLineProps['kind']> = new Set([undefined, 'body']);

/** One line of a legal text. The words that lead somewhere are underlined; the way for thumbs and switches is the button below the block. */
export const LegalLine = ({ words, onFollow, ...rest }: LegalLineProps) => (
  <Words {...rest}>
    {words.map((word, i) => {
      const leads = word.document !== undefined || word.link !== undefined;
      const bold = word.bold && LIGHT.has(rest.kind);
      if (!bold && !word.italic && !leads) return word.text;
      return (
        <Text
          key={i}
          style={[word.italic && SLANTED, bold && styles.bold, leads && styles.leads]}
          {...(leads && onFollow ? { onPress: () => onFollow(word) } : {})}
        >
          {word.text}
        </Text>
      );
    })}
  </Words>
);

const styles = StyleSheet.create({
  bold: { fontFamily: TYPE.strong.fontFamily },
  leads: { textDecorationLine: 'underline' },
});
