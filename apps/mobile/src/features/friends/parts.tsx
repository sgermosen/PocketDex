/** What the pages of this feature have in common. */
import type { AvatarLook } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  colours,
  EmptyState,
  Icon,
  KeeperMedallion,
  problemText,
  SHADOW,
  SPACE,
  say,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';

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

/** A face with a small sign at its edge: a teacup = a grown-up decides, an envelope = on its way, a tick = has said yes. */
export function Marked({ avatar, size, sign }: { avatar: AvatarLook; size: number; sign?: IconName | null }) {
  const corner = Math.round(size * 0.36) + 6;
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <KeeperMedallion avatar={avatar} size={size} label="" />
      {sign ? (
        <View
          style={[
            styles.sign,
            { width: corner, height: corner, borderRadius: corner / 2 },
            sign === 'sign-check' && styles.yes,
          ]}
        >
          <Icon name={sign} size={corner - 10} color={sign === 'sign-check' ? colours.cream : colours.ink} />
        </View>
      ) : null}
    </View>
  );
}

/** Whoever cannot read hears what the page asks as soon as it is there. null = nothing to say. */
export function useSaid(text: string | null): void {
  const { readAloud, language } = useTheme();
  useEffect(() => {
    if (readAloud && text) return say({ text, language });
  }, [readAloud, language, text]);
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
  sign: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  yes: { backgroundColor: colours.good, borderColor: colours.paperLight },
});
