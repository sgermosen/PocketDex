import type { AvatarLook, MemberInfo } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { LookPicker } from '../../ui/game/LookPicker.tsx';
import { Button, Card, KeeperMedallion, problemText, SPACE, toast, useText, Words } from '../../ui/index.ts';
import { otherName, whatChanged } from './account.ts';
import { Leaf, Note, useLow } from './parts.tsx';

/** A grown-up corrects what the child is called and looks like in the game. The own phone of the child shows it after its next sync. */
export function NameAndFigure({ kid, back }: { kid: MemberInfo; back(): void }) {
  const t = useText();
  const low = useLow();
  const members = useSession((s) => s.family?.members);
  // only what was touched here: the other grown-up or the child may choose something at the same time, and that stays
  const [thrown, setName] = useState<string | null>(null);
  const [dressed, setLook] = useState<AvatarLook | null>(null);
  const name = thrown ?? kid.nickname;
  const look = dressed ?? kid.avatar;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ error: unknown } | null>(null);
  const shown = t.nickname(name);

  const roll = (): void => {
    services.audio.play('sticker-press');
    setName(otherName([name, ...(members ?? []).map((one) => one.nickname)]));
  };
  async function keep(): Promise<void> {
    const patch = whatChanged(kid, { nickname: name, avatar: look });
    if (!patch) return back();
    setBusy(true);
    setProblem(null);
    try {
      await services.net.call('PATCH /v1/family/players/:id', { params: { id: kid.playerId }, body: patch });
    } catch (error) {
      setProblem({ error });
      setBusy(false);
      return;
    }
    // it is kept already: whoever cannot look at the family now sees the new name later
    await useSession
      .getState()
      .refresh()
      .catch(() => undefined);
    toast({ text: t('account.child.figureDone', { name: shown }), icon: 'account', key: 'account' });
    back();
  }

  return (
    <Leaf
      title={t('account.child.figure')}
      back={busy ? () => undefined : back}
      footer={
        <>
          {problem ? <Note icon="sign-careful" text={problemText(t, problem.error)} important /> : null}
          <Button
            label={t('account.manage.nameKeep')}
            icon="sign-check"
            size="big"
            wide
            busy={busy}
            onPress={() => void keep()}
            testID="account-look-keep"
          />
        </>
      }
    >
      <View style={styles.child}>
        <KeeperMedallion avatar={look} size={low ? 92 : 128} label={shown} />
        <Words kind="title" align="center" accessibilityLiveRegion="polite" testID="account-look-name">
          {shown}
        </Words>
        <Button
          label={t('pairing.child.otherName')}
          icon="dice"
          kind="secondary"
          feeling={null}
          onPress={roll}
          testID="account-look-dice"
        />
      </View>
      <Card>
        <LookPicker look={look} onChange={setLook} />
      </Card>
    </Leaf>
  );
}

const styles = StyleSheet.create({ child: { alignItems: 'center', gap: SPACE.small } });
