import type { DeviceSession, FamilyInfo, MemberInfo } from '@game/core';
import { FAMILY_CHAIRS } from '@game/core';
import { useCallback, useEffect, useState } from 'react';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { Button, colours, Icon, KeeperMedallion, Loading, problemText, Row, Rows, useText } from '../../ui/index.ts';
import { AddChild } from './AddChild.tsx';
import { ChildOrGrownUp } from './Answers.tsx';
import { CodePage } from './CodePage.tsx';
import { Letter } from './Letter.tsx';
import type { Guest } from './pairing.ts';
import { childrenOf, freeChairs, pairStep, phonesOf } from './pairing.ts';
import { Leaf, Note, useRoomFor, wayToPhones } from './parts.tsx';
import { wayBack } from './way-back.ts';

/** The phone of the grown-up. It asks the same question as the other phone, and shows a code for the answer. */
export function PairPhoneScreen({ params }: { params: Screens['pairPhone'] }) {
  const { status, role, problem, emailVerified, family } = useSession();
  const [chosen, setChosen] = useState<Guest | null>(null);
  const [adding, setAdding] = useState(params?.add === true);
  /** Somebody has said "Not now": the child plays without an account. */
  const [without, setWithout] = useState(false);
  // "Show a code" on the page of a child leads here
  const named = childrenOf(family).find((one) => one.playerId === params?.kid) ?? null;
  const guest = chosen ?? named;

  const step = pairStep({ status, role, problem, emailVerified, family }, guest);
  if (step === 'account') return <NeedsAccount expired={status === 'signedIn'} />;
  if (step === 'notHere') return <NotHere />;
  if (step === 'letter') return <Letter />;
  if (step === 'code' && guest)
    return (
      <CodePage
        key={guest === 'grownUp' ? guest : guest.playerId}
        guest={guest}
        back={chosen ? () => setChosen(null) : null}
      />
    );
  if (!family) return <NoFamilyYet />;
  if (adding)
    return (
      <AddChild
        onAdded={(child) => {
          setAdding(false);
          setChosen(child);
        }}
        onLeave={(why) => {
          setWithout(why === 'notNow');
          setAdding(false);
        }}
      />
    );
  return (
    <WhoIsNext
      family={family}
      without={without}
      onChosen={setChosen}
      onAdd={() => {
        setWithout(false);
        setAdding(true);
      }}
    />
  );
}

const phones = createLoaded<readonly DeviceSession[]>([], () => services.net.call('GET /v1/sessions'));

interface WhoIsNextProps {
  family: FamilyInfo;
  without: boolean;
  onChosen(guest: Guest): void;
  onAdd(): void;
}
/** The answers to one question: every child of this family, a new one, or another grown-up. */
function WhoIsNext({ family, without, onChosen, onAdd }: WhoIsNextProps) {
  const t = useText();
  const { high } = useRoomFor();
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
                  end={<Icon name="sign-code" size={30} color={colours.navy} />}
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

/** Signed in, and the family has never arrived on this phone. */
function NoFamilyYet() {
  const t = useText();
  const [error, setError] = useState<unknown>(null);
  const ask = useCallback((): void => {
    setError(null);
    useSession.getState().refresh().catch(setError);
  }, []);
  useEffect(ask, [ask]);
  return (
    <Leaf title={t('pairing.title')} back={null} testID="pairing-loading">
      {error ? (
        <>
          <Note icon="sign-cloud" text={problemText(t, error)} important />
          <Button label={t('common.button.tryAgain')} icon="sign-again" onPress={ask} testID="pairing-again" />
        </>
      ) : (
        <Loading />
      )}
    </Leaf>
  );
}

/** A guest has no table yet, and a grown-up whose session is over has to come back to it first. */
function NeedsAccount({ expired }: { expired: boolean }) {
  const t = useText();
  return (
    <Leaf
      title={t('pairing.title')}
      back={null}
      icon="tab-family"
      heading={t(expired ? 'account.again.title' : 'pairing.account.title')}
      text={t(expired ? 'account.again.text' : 'pairing.account.text')}
      footer={
        <Button
          label={t(expired ? 'account.again.signIn' : 'account.choose.make')}
          icon="tab-family"
          size="big"
          wide
          onPress={() => {
            if (expired) return nav.push('account');
            wayBack.wait();
            nav.push('account', { step: 'register' });
          }}
          testID="pairing-account"
        />
      }
      testID="pairing-needs-account"
    >
      {expired ? null : (
        <Button
          label={t('account.choose.have')}
          icon="lantern"
          kind="quiet"
          onPress={() => nav.push('account', { step: 'login' })}
          testID="pairing-login"
        />
      )}
    </Leaf>
  );
}

/** This phone sits on the chair of a child: it cannot bring anybody to the table. */
function NotHere() {
  const t = useText();
  return (
    <Leaf
      title={t('pairing.title')}
      back={null}
      icon="phone"
      heading={t('pairing.notHere.title')}
      text={t('pairing.notHere.text', wayToPhones(t))}
      footer={
        <Button label={t('common.button.back')} icon="sign-back" size="big" wide onPress={nav.back} testID="done" />
      }
      testID="pairing-not-here"
    />
  );
}
