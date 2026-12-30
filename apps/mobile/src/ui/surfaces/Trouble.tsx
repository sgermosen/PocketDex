import { StyleSheet } from 'react-native';
import { Button } from '../controls/Button.tsx';
import { Icon } from '../icons/Icon.tsx';
import { helpsToTryAgain, problemText } from '../text/problem.ts';
import { useSaid } from '../text/useSaid.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { SPACE } from '../theme/tokens.ts';
import { Card } from './Card.tsx';

/** The newest question to the server found no answer. It lies above what was known before, which stays where it is. */
export function Trouble({ error, again }: { error: unknown; again(): void }) {
  const t = useText();
  const text = problemText(t, error);
  useSaid(text);
  return (
    <Card look="felt" colour={colours.sky} style={styles.trouble} testID="trouble">
      <Icon name="postman" size={56} />
      <Words kind="strong" accessibilityLiveRegion="polite" style={styles.words}>
        {text}
      </Words>
      {helpsToTryAgain(error) ? (
        <Button
          label={t('common.button.tryAgain')}
          icon="sign-again"
          kind="secondary"
          onPress={again}
          style={styles.again}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  trouble: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.medium,
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 180 },
  // a phone only looks for a second line when more than one thing in the row may shrink
  again: { flexShrink: 1 },
});
