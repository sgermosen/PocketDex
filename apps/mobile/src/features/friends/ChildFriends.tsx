import type { FriendInfo } from '@game/core';
import { useMemo, useState } from 'react';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import {
  Button,
  EmptyState,
  FirstMoments,
  feel,
  KeeperMedallion,
  Loading,
  Page,
  Row,
  Rows,
  Trouble,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import { endFriendship } from './FriendTray.tsx';
import { sorted, whyNot } from './friends.ts';

export interface Kid {
  playerId: string;
  /** As it is stored. */
  nickname: string;
}

/** The friends of one child, on the phone of its grown-up. To take a yes back must be as easy as it was to give it. */
export function ChildFriends({ params: kid }: { params: Kid }) {
  const t = useText();
  const [source] = useState(() =>
    createLoaded<readonly FriendInfo[]>([], () =>
      services.net.call('GET /v1/friends', { query: { player: kid.playerId } }),
    ),
  );
  const { value, state, error, again } = useLoaded(source, 'approval');
  const { asking, waiting, asked, close } = useMemo(() => sorted(value, t), [value, t]);
  const all = [...waiting, ...close, ...asked, ...asking];
  const name = t.nickname(kid.nickname);
  return (
    <>
      <Page title={t('friends.child.title', { name })} onBack={nav.back} backSign="close" testID="child-friends">
        {state === 'problem' ? <Trouble error={error} again={again} /> : null}
        {all.length ? (
          <>
            <Words>{t('friends.child.text')}</Words>
            <Rows>
              {all.map((friend) => (
                <Line key={friend.playerId} kid={kid} friend={friend} again={again} />
              ))}
            </Rows>
          </>
        ) : state === 'loading' ? (
          <Loading />
        ) : state === 'ready' ? (
          <EmptyState large icon="friends" title={t('friends.child.nobody', { name })} />
        ) : null}
      </Page>
      {/* whoever goes makes room, and the next name comes to lie under the same finger */}
      <FirstMoments key={all.map(({ playerId }) => playerId).join()} />
    </>
  );
}

function Line({ kid, friend, again }: { kid: Kid; friend: FriendInfo; again(): void }) {
  const t = useText();
  const [busy, setBusy] = useState(false);
  const { status } = friend;
  const name = t.nickname(friend.nickname);
  /** A question of its own child is answered where all questions are. */
  const answers = status === 'waitingParent' && nav.has('approvals');

  async function stop(): Promise<void> {
    setBusy(true);
    try {
      if (status === 'friend') {
        if (await endFriendship(t, friend, kid)) again();
        return;
      }
      await services.net.call('DELETE /v1/friends/:id', {
        params: { id: friend.playerId },
        query: { player: kid.playerId },
      });
      again();
    } catch (error) {
      feel.softNo();
      toast({ text: whyNot(t, error), icon: 'postman', key: 'friends' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Row
      picture={<KeeperMedallion avatar={friend.avatar} size={56} label={name} />}
      title={name}
      text={
        status === 'friend'
          ? undefined
          : status === 'waitingParent'
            ? t('friends.child.waits')
            : status === 'incoming'
              ? t('friends.child.asks', { kid: t.nickname(kid.nickname) })
              : t('friends.child.asked', { kid: t.nickname(kid.nickname) })
      }
      end={
        answers ? (
          <Button
            label={t('friends.child.answer')}
            hint={name}
            kind="secondary"
            onPress={() => {
              nav.back();
              nav.push('approvals');
            }}
            testID={`answer-${friend.playerId}`}
          />
        ) : (
          <Button
            label={status === 'friend' ? t('friends.child.end') : t('friends.child.no')}
            hint={name}
            kind="secondary"
            busy={busy}
            onPress={() => void stop()}
            testID={`end-${friend.playerId}`}
          />
        )
      }
      testID={`line-${friend.playerId}`}
    />
  );
}
