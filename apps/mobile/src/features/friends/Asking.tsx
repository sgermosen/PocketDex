import type { FriendInfo } from '@game/core';
import type { ComponentRef } from 'react';
import { useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { NetError } from '../../contracts/services.ts';
import { playFx } from '../../fx/index.ts';
import { askOnce, nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import {
  ask,
  Button,
  Card,
  colours,
  feel,
  inSentences,
  KeeperMedallion,
  Live,
  SPACE,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import { whyNot } from './friends.ts';

/** So wide is a window at least, counted in the letters of its owner, when both answers have room side by side, each in one line. */
const SIDE_BY_SIDE = 440;

/** Both answers weigh the same: a no is as fine as a yes. Over there the letter is gone then, and no word says why. */
export function Asking({ friend, again }: { friend: FriendInfo; again(): void }) {
  const t = useText();
  const { width, fontScale } = useWindowDimensions();
  const signs = useSession((s) => s.role === 'adult');
  const [said, setSaid] = useState<'yes' | 'no' | null>(null);
  const place = useRef<ComponentRef<typeof View>>(null);
  const params = { id: friend.playerId };
  const name = t.nickname(friend.nickname);
  const question = t('friends.asks.question');

  async function answer(yes: boolean): Promise<void> {
    // the yes of a grown-up counts at once, and a child often has this phone in its hands. The yes of a child is asked about later anyway
    if (yes && signs && !(await askOnce())) return;
    setSaid(yes ? 'yes' : 'no');
    try {
      if (yes) agreed((await services.net.call('POST /v1/friends/:id/accept', { params })).status === 'friend');
      else await services.net.call('DELETE /v1/friends/:id', { params });
      // the card goes with the next list: until then its buttons rest
      again();
    } catch (error) {
      setSaid(null);
      feel.softNo();
      await explain(error);
    }
  }
  /** made = nobody else has to say yes. Otherwise the letter lies with the own grown-up now, and the list says so. */
  function agreed(made: boolean): void {
    feel.success();
    if (!made) return AccessibilityInfo.announceForAccessibility(t('friends.waiting'));
    place.current?.measureInWindow((x, y, w, h) => playFx('hearts', { at: { x: x + w / 2, y: y + h / 3 } }));
    toast({ text: t('friends.sent.made', { name }), icon: 'friends', key: 'friends' });
  }
  async function explain(error: unknown): Promise<void> {
    const problem = error instanceof NetError ? error.code : '';
    if (problem === 'notFound') {
      again();
      return toast({ text: t('friends.asks.gone'), icon: 'envelope', key: 'friends' });
    }
    if (problem !== 'emailUnverified') return toast({ text: whyNot(t, error), icon: 'postman', key: 'friends' });
    // only a grown-up has an address
    const go = await ask({
      title: whyNot(t, error),
      icon: 'envelope',
      yes: { label: t('friends.letter') },
      no: true,
      grownUp: true,
    });
    if (go) nav.push('account', { step: 'manage' });
  }

  const under = width / fontScale < SIDE_BY_SIDE;
  return (
    <View ref={place} collapsable={false}>
      <Card look="felt" colour={colours.honey} style={styles.card} testID={`asks-${friend.playerId}`}>
        <KeeperMedallion avatar={friend.avatar} size={96} label="" />
        {/* a letter may arrive while somebody listens to this page */}
        <Live says={inSentences([name, question])} style={styles.names}>
          <Words kind="heading" align="center">
            {name}
          </Words>
          <Words align="center">{question}</Words>
        </Live>
        <View style={[styles.answers, under && styles.under]}>
          {(['yes', 'no'] as const).map((which) => (
            <Button
              key={which}
              label={t(`friends.asks.${which}`)}
              hint={name}
              icon={which === 'yes' ? 'sign-check' : 'sign-close'}
              kind="secondary"
              busy={said === which}
              disabled={said !== null}
              onPress={() => void answer(which === 'yes')}
              style={under ? styles.whole : styles.half}
              testID={`${which}-${friend.playerId}`}
            />
          ))}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: SPACE.medium },
  names: { alignSelf: 'stretch', gap: SPACE.hair },
  answers: { flexDirection: 'row', alignSelf: 'stretch', gap: SPACE.medium },
  under: { flexDirection: 'column', gap: SPACE.small },
  // both as high as the higher one, also when only one of them needs two lines
  half: { alignSelf: 'stretch', flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  whole: { alignSelf: 'stretch' },
});
