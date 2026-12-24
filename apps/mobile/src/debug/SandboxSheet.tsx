/** The pretend payment sheet of development builds. Real builds show the one of the App Store or of Google Play. */
import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Decision } from '../services/harness/sandbox-store.ts';
import { sandboxTill } from '../services/harness/sandbox-store.ts';
import { Button } from '../ui/controls/Button.tsx';
import { Words } from '../ui/text/Words.tsx';
import { colours } from '../ui/theme/colours.ts';
import { Ink, ThemeProvider } from '../ui/theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../ui/theme/tokens.ts';

const ANSWERS: ReadonlyArray<{ decision: Decision; label: string; kind: 'primary' | 'secondary' | 'quiet' }> = [
  { decision: 'approve', label: 'Pay', kind: 'primary' },
  { decision: 'decline', label: 'Card is refused', kind: 'secondary' },
  { decision: 'later', label: 'Needs approval first', kind: 'secondary' },
  { decision: 'cancel', label: 'Cancel', kind: 'quiet' },
];

export function SandboxSheet() {
  const question = useSyncExternalStore(sandboxTill.onChange, sandboxTill.question, sandboxTill.question);
  if (!question) return null;
  return (
    <ThemeProvider grownUp>
      <View
        style={[StyleSheet.absoluteFill, styles.front]}
        accessibilityViewIsModal
        aria-modal
        testID="sandbox-payment"
      >
        <View style={styles.sheet}>
          <Ink value={colours.ink}>
            <Words kind="label" color="careful" align="center">
              {NOTE}
            </Words>
            <View style={styles.line}>
              <Words kind="heading" style={styles.name}>
                {question.name}
              </Words>
              <Words kind="heading">{question.price}</Words>
            </View>
            {ANSWERS.map(({ decision, label, kind }) => (
              <Button
                key={decision}
                label={label}
                kind={kind}
                wide
                onPress={() => sandboxTill.decide(decision)}
                testID={`sandbox-${decision}`}
              />
            ))}
          </Ink>
        </View>
      </View>
    </ThemeProvider>
  );
}

const NOTE = 'Development store. No money moves.';

const styles = StyleSheet.create({
  front: { zIndex: 1100, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: colours.veil },
  sheet: {
    width: '100%',
    maxWidth: 480,
    gap: SPACE.medium,
    padding: SPACE.large,
    backgroundColor: colours.paperLight,
    borderTopLeftRadius: ROUND.large,
    borderTopRightRadius: ROUND.large,
    boxShadow: SHADOW.high,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACE.normal, paddingVertical: SPACE.small },
  name: { flexShrink: 1 },
});
