import type { ApprovalInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { nav, useInFront } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import {
  Card,
  colours,
  DURATION,
  EmptyState,
  FirstMoments,
  KeeperMedallion,
  Loading,
  Page,
  SPACE,
  Trouble,
  useText,
  Words,
} from '../../ui/index.ts';
import { Question } from './Question.tsx';
import type { Answers, Said } from './questions.ts';
import { cardsOf, withNew } from './questions.ts';

const GLIDE = LinearTransition.duration(DURATION.normal);

/** What the children would like to do. Each question is answered by itself: there is no "yes to all". */
export function ApprovalsScreen() {
  const t = useText();
  const role = useSession((s) => s.role);
  const open = useSession((s) => s.approvals);
  const { problem, looked, look } = useLook();
  const [seen, setSeen] = useState<readonly ApprovalInfo[]>(open);
  useEffect(() => setSeen((now) => withNew(now, open)), [open]);
  const [answers, setAnswers] = useState<Answers>({});
  const cards = cardsOf(seen, open, answers);

  function settle({ id, kid }: ApprovalInfo, said: Said | 'sending' | null): void {
    setAnswers(({ [id]: _, ...others }) => (said ? { ...others, [id]: said } : others));
    if (!said || said === 'sending') return;
    AccessibilityInfo.announceForAccessibility(lineFor(said, t.nickname(kid.nickname)));
    look();
  }
  const lineFor = (said: Said, kid: string): string =>
    said === 'gone' ? t('approvals.answered') : t(said === 'yes' ? 'approvals.saidYes' : 'approvals.saidNo', { kid });

  return (
    <>
      <Page
        title={t('parents.door.questions.title')}
        icon="approvals"
        ground="paper"
        onBack={nav.back}
        testID="questions"
      >
        {problem ? <Trouble error={problem} again={look} /> : null}
        {cards.map(({ question, said }) => (
          <Animated.View key={question.id} entering={FadeIn.duration(DURATION.normal)} layout={GLIDE}>
            {said ? (
              <Settled question={question} said={said} text={lineFor(said, t.nickname(question.kid.nickname))} />
            ) : (
              <Question question={question} onSaid={(said) => settle(question, said)} />
            )}
          </Animated.View>
        ))}
        {cards.length || problem ? null : role === 'kid' ? (
          <EmptyState large icon="phone" title={t('approvals.onPhone')} />
        ) : looked ? (
          <EmptyState large icon="approvals" title={t('approvals.nobody')} text={t('approvals.nobodyText')} />
        ) : (
          <Loading />
        )}
      </Page>
      {/* an answered question gets lower, and the "Yes" of the next one comes past below the same finger. On a small phone it stays there */}
      <FirstMoments key={`${cards.filter(({ said }) => said).length} ${problem === null}`} />
    </>
  );
}

/** What was said stands there for as long as the page is open. After a no, the child should hear the reason from somebody it loves. */
function Settled({ question, said, text }: { question: ApprovalInfo; said: Said; text: string }) {
  const family = useSession((s) => s.family);
  const face = family?.members.find(({ playerId }) => playerId === question.kid.playerId)?.avatar ?? DEFAULT_AVATAR;
  return (
    <Card
      look="felt"
      colour={said === 'yes' ? colours.leaf : colours.honey}
      style={styles.settled}
      testID={`said-${said}-${question.id}`}
    >
      <KeeperMedallion avatar={face} size={52} label="" />
      <Words kind="strong" style={styles.words}>
        {text}
      </Words>
    </Card>
  );
}

/** Asks for the questions when the page opens, when it comes to the front again, and after every answer. */
function useLook() {
  const inFront = useInFront();
  const [problem, setProblem] = useState<unknown>(null);
  const [looked, setLooked] = useState(false);
  const look = useCallback(
    () =>
      void useSession
        .getState()
        .refresh()
        .then(() => setProblem(null), setProblem)
        .finally(() => setLooked(true)),
    [],
  );
  useEffect(() => {
    if (inFront) look();
  }, [inFront, look]);
  return { problem, looked, look };
}

const styles = StyleSheet.create({
  settled: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flexShrink: 1, flexGrow: 1 },
});
