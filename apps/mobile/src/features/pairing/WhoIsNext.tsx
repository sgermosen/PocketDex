import type { DeviceSession, FamilyInfo, MemberInfo } from '@game/core';
import { FAMILY_CHAIRS } from '@game/core';
import { useEffect } from 'react';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { colours, Icon, KeeperMedallion, problemText, Row, Rows, useText } from '../../ui/index.ts';
import { ChildOrGrownUp } from './Answers.tsx';
import type { Guest } from './pairing.ts';
import { childrenOf, freeChairs, phonesOf } from './pairing.ts';
import { Leaf, Note, useRoomFor } from './parts.tsx';

const phones = createLoaded<readonly DeviceSession[]>([], () => services.net.call('GET /v1/sessions'));

interface WhoIsNextProps {
  family: FamilyInfo;
  without: boolean;
  onChosen(guest: Guest): void;
  onAdd(): void;
}
/** The answers to one question: every child of this family, a new one, or another grown-up. */
export function WhoIsNext({ family, without, onChosen, onAdd }: WhoIsNextProps) {
  const t = useText();
  const { high, crowded } = useRoomFor();
  const known = useLoaded(phones, 'family');
  const paused = useSession((s) => s.problem === 'suspended');
  const chairs = freeChairs(family);
  const children = childrenOf(family);
  // somebody may have come or gone while this phone was asleep. The list that we have is good enough until then
  useEffect(
    () =>
      void useSession
        .getState()
        .refresh()
        .catch(() => undefined),
    [],
  );

  const phonesText = (child: MemberInfo): string | undefined => {
    if (known.state !== 'ready') return undefined;
    const count = phonesOf(known.value, child.playerId);
    return count ? t('pairing.who.phones', { count }) : t('pairing.who.noPhone');
  };
  const add = {
    text: chairs.kids > 0 ? t('pairing.who.addText') : t('pairing.who.addFull', { count: FAMILY_CHAIRS.kid }),
    onPress: chairs.kids > 0 ? onAdd : undefined,
    testID: 'pairing-add',
  };
  const invite = {
    text: chairs.adults > 0 ? t('pairing.who.inviteText') : t('pairing.who.inviteFull', { count: FAMILY_CHAIRS.adult }),
    onPress: chairs.adults > 0 ? () => onChosen('grownUp') : undefined,
    testID: 'pairing-invite',
  };
  if (paused)
    return (
      <Leaf title={t('pairing.title')} back={null} icon="phone-pair" testID="pairing-paused">
        <Note icon="sign-info" text={problemText(t, 'suspended')} />
      </Leaf>
    );
  return (
    <Leaf
      title={t('pairing.title')}
      back={null}
      icon="phone-pair"
      heading={t('pairing.who.title')}
      text={t('pairing.who.text')}
      testID="pairing-who"
    >
      {without ? <Note icon="lantern" text={t('pairing.who.without')} important /> : null}
      {children.length === 0 ? (
        <ChildOrGrownUp child={add} grownUp={invite} />
      ) : (
        <>
          <Rows>
            {children.map((child) => {
              const name = t.nickname(child.nickname);
              return (
                <Row
                  key={child.playerId}
                  picture={<KeeperMedallion avatar={child.avatar} size={high ? 72 : 56} label={name} />}
                  title={name}
                  text={phonesText(child)}
                  // below large letters it would lie in the corner like something that somebody has lost
                  end={crowded ? null : <Icon name="sign-code" size={30} color={colours.navy} />}
                  onPress={() => onChosen(child)}
                  testID="pairing-child"
                />
              );
            })}
          </Rows>
          <Rows>
            <Row icon="sofa" title={t('pairing.who.add')} {...add} />
            <Row icon="parents" title={t('pairing.who.invite')} {...invite} />
          </Rows>
        </>
      )}
    </Leaf>
  );
}
