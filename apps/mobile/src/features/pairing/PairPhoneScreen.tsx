import { MINUTE } from '@game/core';
import { createTranslator } from '@game/i18n';
import { useCallback, useEffect, useState } from 'react';
import type { Screens } from '../../contracts/nav.ts';
import { grownUpsInside, nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useDevice, useSession } from '../../state/index.ts';
import { createWayBack } from '../../state/way-back.ts';
import { ask, Button, Loading, problemText, useText } from '../../ui/index.ts';
import { AddChild } from './AddChild.tsx';
import { CodePage } from './CodePage.tsx';
import { Letter } from './Letter.tsx';
import type { Guest } from './pairing.ts';
import { childrenOf, freeChairs, pairStep } from './pairing.ts';
import { Leaf, Note, wayToPhones } from './parts.tsx';
import { WhoIsNext } from './WhoIsNext.tsx';

const wayBack = createWayBack({
  follow: useSession.subscribe,
  done: ({ emailVerified }) => emailVerified,
  now: () => services.clock.now(),
  patienceMs: 30 * MINUTE,
  inside: grownUpsInside,
  async lead(goOn) {
    const t = createTranslator(useDevice.getState().locale);
    const goesOn = await ask({
      icon: 'phone-pair',
      title: t('pairing.letter.onTitle'),
      text: t('pairing.letter.onText'),
      yes: { label: t('common.button.continue') },
      no: true,
      grownUp: true,
    });
    if (goesOn) goOn();
  },
});

/** The phone of the grown-up. It asks the same question as the other phone, and shows a code for the answer. */
export function PairPhoneScreen({ params }: { params: Screens['pairPhone'] }) {
  const { status, role, problem, emailVerified, family } = useSession();
  const [chosen, setChosen] = useState<Guest | null>(null);
  /** Without a free chair the list says so, before somebody has filled in three pages. */
  const [adding, setAdding] = useState(() => params?.add === true && freeChairs(useSession.getState().family).kids > 0);
  /** Somebody has said "Not now": the child plays without an account. */
  const [without, setWithout] = useState(false);
  // "Show a code" on the page of a child leads here
  const named = childrenOf(family).find((one) => one.playerId === params?.kid) ?? null;
  const guest = chosen ?? named;

  const step = pairStep({ status, role, problem, emailVerified, family }, guest);
  const needsLetter = step === 'letter' || (step === 'account' && status === 'guest');
  useEffect(() => {
    if (needsLetter) wayBack.wait(() => nav.push('pairPhone'));
  }, [needsLetter]);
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
          onPress={() => nav.push('account', { step: expired ? 'login' : 'register' })}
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
