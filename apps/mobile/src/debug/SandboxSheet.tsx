/** The pretend payment sheet of development and preview builds. Real builds show the one of the app store. */
import { storeProductId } from '@game/core';
import type { TextKey } from '@game/i18n';
import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Decision, SandboxQuestion } from '../services/harness/sandbox-store.ts';
import { sandboxTill } from '../services/harness/sandbox-store.ts';
import { useDevice, useGame } from '../state/index.ts';
import type { ButtonKind } from '../ui/controls/Button.tsx';
import { Button } from '../ui/controls/Button.tsx';
import { useText } from '../ui/text/useText.ts';
import { Words } from '../ui/text/Words.tsx';
import { colours } from '../ui/theme/colours.ts';
import { Ink, ThemeProvider } from '../ui/theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../ui/theme/tokens.ts';

const ANSWERS = [
  { decision: 'approve', label: 'harness.shop.pay', kind: 'primary' },
  { decision: 'decline', label: 'harness.shop.refused', kind: 'secondary' },
  { decision: 'later', label: 'harness.shop.later', kind: 'secondary' },
  { decision: 'cancel', label: 'common.button.cancel', kind: 'quiet' },
] as const satisfies ReadonlyArray<{ decision: Decision; label: TextKey; kind: ButtonKind }>;

export function SandboxSheet() {
  const question = useSyncExternalStore(sandboxTill.onChange, sandboxTill.question, sandboxTill.question);
  const language = useDevice((d) => d.locale);
  if (!question) return null;
  return (
    <ThemeProvider grownUp language={language}>
      <Till question={question} />
    </ThemeProvider>
  );
}

function Till({ question }: { question: SandboxQuestion }) {
  const t = useText();
  const offers = useGame((g) => g.content.offers);
  const offer = offers.find(({ id }) => storeProductId(id) === question.order.productId);
  return (
    <View style={[StyleSheet.absoluteFill, styles.front]} accessibilityViewIsModal aria-modal testID="sandbox-payment">
      <View style={styles.sheet}>
        <Ink value={colours.ink}>
          <Words kind="label" color="careful" align="center">
            {t('harness.shop.note')}
          </Words>
          <View style={styles.line}>
            <Words kind="heading" style={styles.name}>
              {offer?.name ?? question.name}
            </Words>
            <Words kind="heading">{question.price}</Words>
          </View>
          {ANSWERS.map(({ decision, label, kind }) => (
            <Button
              key={decision}
              label={t(label)}
              kind={kind}
              wide
              onPress={() => sandboxTill.decide(decision)}
              testID={`sandbox-${decision}`}
            />
          ))}
        </Ink>
      </View>
    </View>
  );
}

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
