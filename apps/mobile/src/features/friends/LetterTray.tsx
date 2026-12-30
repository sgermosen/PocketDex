import type { FriendInfo } from '@game/core';
import { useState } from 'react';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, feel, Icon, Page, toast, useText } from '../../ui/index.ts';
import { whyNot } from './friends.ts';
import { UnderWay } from './Way.tsx';

/** A letter that is still somewhere: who has said yes, and who decides now. It simply stays here, and can be taken back. */
export function LetterTray({ params: { friend } }: { params: { friend: FriendInfo } }) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  const [busy, setBusy] = useState(false);
  const here = friend.status === 'waitingParent';
  async function takeBack(): Promise<void> {
    setBusy(true);
    try {
      await services.net.call('DELETE /v1/friends/:id', { params: { id: friend.playerId } });
      nav.back();
    } catch (error) {
      setBusy(false);
      feel.softNo();
      toast({ text: whyNot(t, error), icon: 'postman', key: 'friends' });
    }
  }
  return (
    <Page
      title={t.nickname(friend.nickname)}
      onBack={nav.back}
      backSign="close"
      testID="letter"
      footer={
        <Button
          label={t('friends.takeBack')}
          icon="sign-undo"
          kind="secondary"
          wide
          busy={busy}
          onPress={() => void takeBack()}
          testID="take-back"
        />
      }
    >
      <UnderWay
        from={own}
        to={friend.avatar}
        signs={here ? ['parents', null] : ['sign-check', 'parents']}
        words={here ? t('friends.waiting') : t('friends.asked')}
        travels={(size) => <Icon name="envelope" size={size} />}
      />
    </Page>
  );
}
