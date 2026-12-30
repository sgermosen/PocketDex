import type { DeviceSession, MemberInfo } from '@game/core';
import { useState } from 'react';
import { View } from 'react-native';
import { services } from '../../services/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { ask, Button, KeeperMedallion, problemText, Row, Tag, toast, useText } from '../../ui/index.ts';

const sessions = createLoaded<readonly DeviceSession[]>([], () => services.net.call('GET /v1/sessions'));
/** All phones of the family. The server says when one comes or goes. */
export const usePhones = () => useLoaded(sessions, 'family');

export interface PhoneRowProps {
  phone: DeviceSession;
  member: MemberInfo;
  /** Says whose it is. On the page of one child everybody knows. */
  named?: boolean;
  onGone(): void;
}
export function PhoneRow({ phone, member, named = false, onGone }: PhoneRowProps) {
  const t = useText();
  const [busy, setBusy] = useState(false);
  const name = t.nickname(member.nickname);
  const kind = t(`account.manage.${phone.platform}`);
  const used = t('account.manage.lastUsed', { date: t.date(phone.lastDay) });

  async function signOut(): Promise<void> {
    const yes = await ask({
      title: t('account.other.ask'),
      text: t('account.other.text', { name }),
      icon: 'sign-phone',
      yes: { label: t('account.manage.signOut'), icon: 'sign-leave' },
      no: true,
      grownUp: true,
    });
    if (!yes) return;
    setBusy(true);
    try {
      await services.net.call('DELETE /v1/sessions/:id', { params: { id: phone.id } });
      onGone();
    } catch (error) {
      toast({ text: problemText(t, error), key: 'refused' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Row
      {...(named
        ? {
            // the name stands beside it: nobody has to hear it twice
            picture: (
              <View aria-hidden>
                <KeeperMedallion avatar={member.avatar} size={52} label={name} />
              </View>
            ),
          }
        : { icon: 'phone' })}
      title={named ? name : kind}
      text={named ? `${kind}, ${used}` : used}
      end={
        phone.current ? (
          <Tag label={t('account.manage.thisPhone')} icon="sign-check" />
        ) : (
          <Button
            label={t('account.manage.signOut')}
            hint={`${name}, ${kind}`}
            kind="secondary"
            busy={busy}
            onPress={() => void signOut()}
            testID={`account-out-${member.playerId}`}
          />
        )
      }
    />
  );
}
