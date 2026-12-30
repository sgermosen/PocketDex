import type { MemberInfo } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import { KeeperMedallion, Row, Rows, useText } from '../../ui/index.ts';
import { phonesOf } from './account.ts';
import { PhoneRow, usePhones } from './Phones.tsx';
import { Leaf } from './parts.tsx';

export interface ChildPageProps {
  kid: MemberInfo;
  back(): void;
  onFigure(): void;
  onDelete(): void;
}
/** One child: its name and figure, its phones, its rules, and its way out of our books. */
export function ChildPage({ kid, back, onFigure, onDelete }: ChildPageProps) {
  const t = useText();
  const paused = useSession((s) => s.problem === 'suspended');
  const phones = usePhones();
  const own = phonesOf(phones.value, [kid])[0]?.phones ?? [];
  const name = t.nickname(kid.nickname);
  return (
    <Leaf
      title={t('account.title')}
      back={back}
      picture={
        <View style={styles.me}>
          <KeeperMedallion avatar={kid.avatar} size={112} label={name} />
        </View>
      }
      heading={name}
      text={t(`common.ageBand.${kid.ageBand}`)}
    >
      <Rows>
        {paused ? null : (
          <Row
            icon="keeper"
            title={t('account.child.figure')}
            text={t('account.child.figureText')}
            onPress={onFigure}
            testID="account-child-figure"
          />
        )}
        {own.map((phone) => (
          <PhoneRow key={phone.id} phone={phone} member={kid} onGone={phones.again} />
        ))}
        {own.length === 0 && phones.state === 'ready' ? <Row icon="phone" title={t('account.manage.noPhone')} /> : null}
        {nav.has('pairPhone') && !paused ? (
          <Row
            icon="phone-pair"
            title={t('account.child.code')}
            text={t('account.child.codeText', { name })}
            onPress={() => nav.push('pairPhone', { kid: kid.playerId })}
            testID="account-child-code"
          />
        ) : null}
        {nav.has('safety') && !paused ? (
          <Row
            icon="safety"
            title={t('account.child.rules')}
            text={t('account.child.rulesText')}
            onPress={() => nav.push('safety', { playerId: kid.playerId })}
            testID="account-child-rules"
          />
        ) : null}
        <Row
          icon="sign-trash"
          title={t('account.manage.delete')}
          text={t('account.child.deleteText', { name })}
          onPress={onDelete}
          testID="account-child-delete"
        />
      </Rows>
    </Leaf>
  );
}

const styles = StyleSheet.create({ me: { alignItems: 'center' } });
