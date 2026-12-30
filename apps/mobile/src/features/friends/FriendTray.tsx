import type { FriendInfo } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { ask, Button, feel, KeeperMedallion, Page, SPACE, toast, useText } from '../../ui/index.ts';
import { whyNot } from './friends.ts';
import { useLeave } from './use-leave.ts';

/** One friend: something nice to do, and a way to end it that is just as easy to find. */
export function FriendTray({ params: { friend } }: { params: { friend: FriendInfo } }) {
  const t = useText();
  const leave = useLeave();
  const [busy, setBusy] = useState(false);
  const name = t.nickname(friend.nickname);
  const end = async (): Promise<void> => {
    setBusy(true);
    if (await endFriendship(t, friend)) leave();
    else setBusy(false);
  };
  return (
    <Page
      title={name}
      onBack={nav.back}
      backSign="close"
      testID="friend"
      footer={
        <>
          <Button
            label={t('friends.friend.gift')}
            icon="gift"
            size="big"
            wide
            onPress={() => {
              // the sheet with the parcels takes the place of this one
              nav.back();
              nav.push('gifts', { to: friend.playerId });
            }}
            testID="send-gift"
          />
          <Button
            label={t('friends.friend.end')}
            icon="sign-leave"
            kind="quiet"
            wide
            busy={busy}
            onPress={() => void end()}
            testID="end"
          />
        </>
      }
    >
      <View style={styles.face}>
        <KeeperMedallion avatar={friend.avatar} size={152} label={name} />
      </View>
    </Page>
  );
}

/** Works at once and always, without a reason and without a grown-up. The other family hears nothing. true = it is over. */
export async function endFriendship(
  t: ReturnType<typeof useText>,
  friend: FriendInfo,
  kid?: { playerId: string; nickname: string },
): Promise<boolean> {
  const name = t.nickname(friend.nickname);
  const sure = await ask({
    title: kid ? t('friends.child.ask', { kid: t.nickname(kid.nickname), name }) : t('friends.friend.ask', { name }),
    text: t('friends.friend.text'),
    picture: <KeeperMedallion avatar={friend.avatar} size={96} label={name} />,
    yes: { label: t('friends.friend.yes'), icon: 'sign-leave', kind: 'secondary' },
    no: { label: t('friends.friend.no'), kind: 'secondary', icon: 'friends' },
    ...(kid ? { grownUp: true } : {}),
  });
  if (!sure) return false;
  try {
    await services.net.call('DELETE /v1/friends/:id', {
      params: { id: friend.playerId },
      ...(kid ? { query: { player: kid.playerId } } : {}),
    });
    toast({ text: t('friends.friend.ended'), key: 'friends' });
    return true;
  } catch (error) {
    feel.softNo();
    toast({ text: whyNot(t, error), icon: 'postman', key: 'friends' });
    return false;
  }
}

const styles = StyleSheet.create({ face: { alignItems: 'center', paddingVertical: SPACE.small } });
