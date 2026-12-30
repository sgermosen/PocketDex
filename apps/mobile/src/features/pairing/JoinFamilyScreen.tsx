import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { NetError } from '../../contracts/services.ts';
import { nav } from '../../nav/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { Button, Card, colours, KeeperMedallion, problemText, SPACE, useText, Words } from '../../ui/index.ts';
import { ChildOrGrownUp } from './Answers.tsx';
import type { Joining } from './joining.tsx';
import { useJoining } from './joining.tsx';
import type { Answer, Face } from './pairing.ts';
import { hasFound, joinStep } from './pairing.ts';
import { Leaf, Letters, Note, useRoomFor, wait } from './parts.tsx';
import { ReadCode } from './ReadCode.tsx';

/** The phone that comes to the table. A code does not say for whom it is, so the first question saves one of the few tries. */
export function JoinFamilyScreen({ params }: { params: Screens['joinFamily'] }) {
  const t = useText();
  const { status, role, problem } = useSession();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [code, setCode] = useState<string | null>(params?.code ?? null);
  const [byHand, setByHand] = useState(false);
  const { now, join, choose, forget } = useJoining();

  if (now.at === 'faces')
    return <WhoAreYou mine={now.mine} theirs={now.theirs} onChosen={(face) => void choose(face)} />;
  // the phone is signed in before the last answer is there: the page has to wait for it
  const step = now.at === 'busy' ? 'child' : joinStep({ status, role, problem }, answer);
  if (step === 'atTable') return <AtTable />;

  /** To the page of the account: that is where an address and a password belong. */
  const asGrownUp = (invitation: string): void => nav.push('account', { step: 'register', code: invitation });
  if (step === 'who')
    return (
      <WhoPlaysHere
        onAnswer={(who) => {
          setAnswer(who);
          if (who === 'grownUp' && code) asGrownUp(code);
        }}
      />
    );
  const back = status === 'guest' ? () => setAnswer(null) : null;
  if (step === 'grownUp')
    return (
      <ReadCode back={back} byHand={byHand} onByHand={setByHand} onCode={asGrownUp}>
        <Button
          label={t('pairing.join.have')}
          icon="lantern"
          kind="quiet"
          onPress={() => nav.push('account', { step: 'login' })}
          testID="pairing-login"
        />
      </ReadCode>
    );
  if (!code)
    return <ReadCode back={back} byHand={byHand} onByHand={setByHand} onCode={setCode} again={status !== 'guest'} />;
  return (
    <IsItRight
      code={code}
      now={now}
      onJoin={() => void join(code)}
      onOther={() => {
        forget();
        setCode(null);
      }}
    />
  );
}

function WhoPlaysHere({ onAnswer }: { onAnswer(who: Answer): void }) {
  const t = useText();
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={null}
      icon="phone-pair"
      heading={t('pairing.join.who')}
      testID="pairing-join"
    >
      <ChildOrGrownUp
        child={{
          text: t('pairing.join.childText'),
          onPress: () => onAnswer('child'),
          testID: 'pairing-join-child',
        }}
        grownUp={{
          text: t('pairing.join.grownUpText'),
          onPress: () => onAnswer('grownUp'),
          testID: 'pairing-join-grown-up',
        }}
      />
    </Leaf>
  );
}

interface IsItRightProps {
  code: string;
  now: Joining;
  onJoin(): void;
  onOther(): void;
}
/** Nobody joins by accident, and nobody because a picture on a wall said so: the last touch belongs to a person who compares two phones. */
function IsItRight({ code, now, onJoin, onOther }: IsItRightProps) {
  const t = useText();
  const guest = useSession((s) => s.status === 'guest');
  const found = useGame(hasFound);
  const busy = now.at === 'busy';
  const error = now.at === 'problem' ? now.error : null;
  // this one will never work again, so the next step is another one
  const wrong = error instanceof NetError && error.code === 'code';
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={busy ? wait : onOther}
      icon="phone-pair"
      heading={t(wrong ? 'pairing.join.wrong' : 'pairing.join.check')}
      footer={
        wrong ? (
          <Button
            label={t('pairing.join.other')}
            icon="sign-camera"
            size="big"
            wide
            onPress={onOther}
            testID="pairing-other"
          />
        ) : (
          <Button
            label={t('pairing.join.yes')}
            icon="tab-family"
            size="big"
            wide
            busy={busy}
            onPress={onJoin}
            testID="pairing-yes"
          />
        )
      }
      testID="pairing-check"
    >
      <Letters code={code} />
      {error ? (
        <Note icon="sign-info" text={wrong ? t('pairing.join.wrongText') : problemText(t, error)} important />
      ) : found ? (
        <Note icon="sign-heart" text={t('pairing.join.comes')} />
      ) : guest ? null : (
        <Note icon="sign-heart" text={t('pairing.join.stays')} />
      )}
      {wrong ? null : (
        <Button
          label={t('pairing.join.other')}
          icon="sign-camera"
          kind="quiet"
          disabled={busy}
          onPress={onOther}
          testID="pairing-other"
        />
      )}
    </Leaf>
  );
}

/** Two pictures of the same child. Neither of them gets lost with the other one: both can be put together again in the wardrobe. */
function WhoAreYou({ mine, theirs, onChosen }: { mine: Face; theirs: Face; onChosen(face: Face): void }) {
  const t = useText();
  const { low, high, crowded } = useRoomFor();
  const [chosen, setChosen] = useState<Face | null>(null);
  const size = crowded ? 76 : low ? 104 : high ? 168 : 124;
  const align = crowded ? 'left' : 'center';
  const card = (face: Face, where: string, testID: string) => {
    const name = t.nickname(face.nickname);
    return (
      <Card
        look="felt"
        colour={face.avatar.color}
        label={`${name}. ${where}`}
        selected={chosen === face}
        onPress={() => {
          if (chosen) return;
          setChosen(face);
          onChosen(face);
        }}
        style={crowded ? styles.line : styles.face}
        testID={testID}
      >
        <KeeperMedallion avatar={face.avatar} size={size} label={name} />
        <View style={[styles.names, crowded && styles.rest]}>
          <Words kind="heading" align={align}>
            {name}
          </Words>
          <Words kind="label" align={align} color={colours.ink}>
            {where}
          </Words>
        </View>
      </Card>
    );
  };
  return (
    <Leaf title={t('pairing.join.title')} back="none" heading={t('pairing.join.face')} testID="pairing-faces">
      <View style={[styles.faces, !crowded && styles.beside]}>
        {card(mine, t('pairing.join.mine'), 'pairing-mine')}
        {card(theirs, t('pairing.join.theirs'), 'pairing-theirs')}
      </View>
    </Leaf>
  );
}

/** Somebody holds the wrong one of two phones. */
function AtTable() {
  const t = useText();
  const { family, problem } = useSession();
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={null}
      icon="tab-family"
      heading={family ? t('pairing.join.atTable', { family: family.name }) : t('pairing.join.atATable')}
      text={t('pairing.join.atTableText')}
      footer={
        <Button
          label={t('pairing.join.account')}
          icon="account"
          size="big"
          wide
          onPress={() => nav.push('account', { step: 'manage' })}
          testID="pairing-account"
        />
      }
      testID="pairing-at-table"
    >
      {problem === 'suspended' || problem === 'expired' ? (
        <Note icon="sign-info" text={problemText(t, problem)} />
      ) : null}
    </Leaf>
  );
}

const styles = StyleSheet.create({
  faces: { gap: SPACE.medium },
  beside: { flexDirection: 'row' },
  face: {
    flex: 1,
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.large,
    paddingHorizontal: SPACE.small,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  names: { gap: SPACE.hair },
  rest: { flex: 1, minWidth: 0 },
});
