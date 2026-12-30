/** What the pages of this feature have in common. */
import { StyleSheet } from 'react-native';
import { nav } from '../../nav/index.ts';
import { Button, Card, colours, EmptyState, Icon, problemText, SPACE, useText, Words } from '../../ui/index.ts';

/** Friends live on the server. A guest finds one envelope for the grown-up here, and nothing that asks again. */
export function GuestLetter() {
  const t = useText();
  return (
    <EmptyState
      large
      icon="envelope"
      title={t('home.side.letter')}
      text={t('friends.guest')}
      {...(nav.has('account')
        ? {
            action: {
              label: t('common.button.askGrownUp'),
              icon: 'parents' as const,
              onPress: () => nav.push('account', { step: 'register' }),
              testID: 'guest-letter',
            },
          }
        : {})}
    />
  );
}

/** The newest question to the server found no answer. What was known before still stands below. */
export function Trouble({ error, again }: { error: unknown; again(): void }) {
  const t = useText();
  return (
    <Card look="felt" colour={colours.sky} style={styles.trouble} testID="trouble">
      <Icon name="postman" size={56} />
      <Words kind="strong" style={styles.words}>
        {problemText(t, error)}
      </Words>
      <Button label={t('common.button.tryAgain')} icon="sign-again" kind="secondary" onPress={again} />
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
});
