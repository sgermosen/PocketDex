import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { familyCode, nav } from '../../nav/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { Button, Card, colours, KeeperMedallion, problemText, SPACE, useSaid, useText, Words } from '../../ui/index.ts';
import { ChildOrGrownUp } from './Answers.tsx';
import type { Joining } from './joining.tsx';
import { isRefused, useJoining } from './joining.tsx';
import type { Answer, Face } from './pairing.ts';
import { hasFound, joinStep, seated } from './pairing.ts';
import { Leaf, Letters, Note, useRoomFor, wait } from './parts.tsx';
import type { LastCode } from './ReadCode.tsx';
import { ReadCode } from './ReadCode.tsx';

/** The phone that comes to the table. A code does not say for whom it is, so the first question saves one of the few tries. */
export function JoinFamilyScreen({ params }: { params: Screens['joinFamily'] }) {
  const t = useText();
  const { status, role, problem } = useSession();
  const [came] = useState(status === 'guest');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [code, setCode] = useState<string | null>(params?.code ?? null);
  const [byHand, setByHand] = useState(false);
  const [typed, setTyped] = useState('');
  /** The same code can be wrong for a child and right for a grown-up. */
  const [last, setLast] = useState<(LastCode & { step: Answer }) | null>(null);
  const { now, join, choose, forget } = useJoining();

  if (now.at === 'faces')
    return <WhoAreYou mine={now.mine} theirs={now.theirs} onChosen={(face) => void choose(face)} />;
  // the phone is signed in before the last answer is there: the page has to wait for it
  const step = now.at === 'busy' ? 'child' : joinStep({ status, role, problem }, answer, came);
  if (step === 'atTable') return <AtTable />;
  if (step === 'seated') return <Seated />;

  /** To the page of the account: that is where an address and a password belong. */
  const asGrownUp = (invitation: string): void => {
    setLast({ step: 'grownUp', code: invitation, refused: false });
    nav.push('account', { step: 'register', code: invitation });
  };
  if (step === 'who')
    return (
      <WhoPlaysHere
        onAnswer={(who) => {
          setAnswer(who);
          if (who === 'grownUp' && code) asGrownUp(code);
        }}
      />
    );
  const reading = {
    back: status === 'guest' ? () => setAnswer(null) : null,
    byHand,
    onByHand: setByHand,
    typed,
    onTyped: setTyped,
    last: last?.step === step ? last : null,
  };
  if (step === 'grownUp')
    return (
      <ReadCode {...reading} onCode={asGrownUp}>
        <Button
          label={t('pairing.join.have')}
          icon="lantern"
          kind="quiet"
          onPress={() => nav.push('account', { step: 'login' })}
          testID="pairing-login"
        />
      </ReadCode>
    );
  if (!code) return <ReadCode {...reading} onCode={setCode} again={status !== 'guest'} />;
  return (
    <IsItRight
      code={code}
      isTyped={familyCode(typed) === code}
      now={now}
      onJoin={() => void join(code)}
      onOther={() => {
        setLast({ step: 'child', code, refused: isRefused(now) });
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
  /** Letter by letter, and not with the camera. */
  isTyped: boolean;
  now: Joining;
  onJoin(): void;
  onOther(): void;
}
/** Nobody joins by accident, and nobody because a picture on a wall said so: the last touch belongs to a person who compares two phones. */
function IsItRight({ code, isTyped, now, onJoin, onOther }: IsItRightProps) {
  const t = useText();
  const { low } = useRoomFor();
  const guest = useSession((s) => s.status === 'guest');
  const found = useGame(hasFound);
  const busy = now.at === 'busy';
  const error = now.at === 'problem' ? now.error : null;
  const wrong = isRefused(now);
  const other = {
    label: t(isTyped ? 'pairing.join.typeAgain' : 'pairing.join.other'),
    icon: isTyped ? 'sign-edit' : 'sign-camera',
    onPress: onOther,
    testID: 'pairing-other',
  } as const;
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={busy ? wait : onOther}
      // a small phone has no room for a picture, a note and the way to another code
      icon={low && (error || found || !guest) ? undefined : 'phone-pair'}
      heading={t(wrong ? 'pairing.join.wrong' : 'pairing.join.check')}
      state={wrong ? 'wrong' : 'check'}
      footer={
        wrong ? (
          <Button {...other} size="big" wide />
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
        <Note
          icon="sign-info"
          text={wrong ? t(isTyped ? 'pairing.join.wrongTyped' : 'pairing.join.wrongText') : problemText(t, error)}
          important
        />
      ) : found ? (
        <Note icon="sign-heart" text={t('pairing.join.comes')} />
      ) : guest ? null : (
        <Note icon="sign-heart" text={t('pairing.join.stays')} />
      )}
      {wrong ? null : <Button {...other} kind="quiet" disabled={busy} />}
    </Leaf>
  );
}

/** Two pictures of the same child. Neither of them gets lost with the other one: both can be put together again in the wardrobe. */
function WhoAreYou({ mine, theirs, onChosen }: { mine: Face; theirs: Face; onChosen(face: Face): void }) {
  const t = useText();
  const { low, high, crowded } = useRoomFor();
  const [chosen, setChosen] = useState<Face | null>(null);
  // the grown-up who has held the phone gives it back here, and nobody of four years can read this
  useSaid(t('pairing.join.face'));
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
        <KeeperMedallion avatar={face.avatar} size={size} label="" />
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

/** The good end for a grown-up: the page of the account speaks of letters and passwords, and nobody there has said welcome. */
function Seated() {
  const t = useText();
  const { low, high } = useRoomFor();
  const session = useSession();
  const me = seated(
    useGame((game) => game.player),
    session,
  );
  const name = t.nickname(me.nickname);
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={null}
      picture={
        <View style={styles.me}>
          <KeeperMedallion avatar={me.avatar} size={low ? 132 : high ? 220 : 168} label="" />
        </View>
      }
      heading={t('pairing.join.hello', { name })}
      text={t(session.problem === 'importRefused' ? 'pairing.join.helloAgain' : 'pairing.join.helloText')}
      footer={
        <Button label={t('common.button.done')} icon="sign-check" size="big" wide onPress={nav.back} testID="done" />
      }
      testID="pairing-seated"
    />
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
  me: { alignItems: 'center' },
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
