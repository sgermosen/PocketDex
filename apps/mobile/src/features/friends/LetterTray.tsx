import type { FriendInfo } from '@game/core';
import { useEffect, useState } from 'react';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { useFriends } from '../../state/people.ts';
import { Button, feel, Icon, Page, toast, useText } from '../../ui/index.ts';
import { whyNot } from './friends.ts';
import { useLeave } from './use-leave.ts';
import { UnderWay } from './Way.tsx';

/** A letter that is still somewhere: who has said yes, and who decides now. It stays until it is answered, and can be taken back. */
export function LetterTray({ params }: { params: { friend: FriendInfo } }) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  const leave = useLeave();
  const [busy, setBusy] = useState(false);
  const { friends } = useFriends();
  const now = friends.find(({ playerId }) => playerId === params.friend.playerId);
  const friend = now ?? params.friend;
  const here = friend.status === 'waitingParent';

  // somebody has answered while this lies here: to take it back would end the new friendship now
  const open = now?.status === 'waitingParent' || now?.status === 'outgoing';
  const arrived = now?.status === 'friend' ? t('friends.sent.made', { name: t.nickname(now.nickname) }) : null;
  useEffect(() => {
    if (open) return;
    leave();
    if (arrived) toast({ text: arrived, icon: 'friends', key: 'friends' });
  }, [open, arrived, leave]);

  async function takeBack(): Promise<void> {
    setBusy(true);
    try {
      await services.net.call('DELETE /v1/friends/:id', { params: { id: friend.playerId } });
      leave();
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
