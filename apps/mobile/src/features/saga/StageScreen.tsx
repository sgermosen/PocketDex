import type { GameContent, Objective, RealmDef, StageDef, StageProgress } from '@game/core';
import { BALANCE, currentStage, peekStage, targetOf } from '@game/core';
import type { Translator } from '@game/i18n';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { playFx } from '../../fx/index.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { placeOf } from '../../state/stories.ts';
import {
  ask,
  Button,
  Card,
  colours,
  EmptyState,
  feel,
  GoalRow,
  Icon,
  inSentences,
  Page,
  progressOf,
  Rewards,
  RibbonTitle,
  Row,
  Rows,
  realmColours,
  SPACE,
  Speaker,
  say,
  sentenceOf,
  ThemeProvider,
  toast,
  useRoom,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { NextStep } from './next-step.ts';
import { cheersTogether, nextStep, waitingGuardian } from './next-step.ts';
import { onlyOn, useOneStep } from './one-touch.ts';
import { Picture, storyOn } from './Picture.tsx';
import { StepButton } from './StepButton.tsx';
import { travelTo } from './travel.ts';

const KEY = 'lantern-key';

/** A postcard from one stop of the way. It answers one question: what do we do now? */
export function StageScreen({ params }: { params: Screens['stage'] }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const place = useMemo(() => placeOf({ beats: 'intro', stage: params.id }, content), [params.id, content]);
  const theme = useMemo(() => (place ? realmColours(place.realm.theme) : undefined), [place]);
  if (!place?.stage)
    return (
      <Page>
        <EmptyState
          icon="map"
          title={t('common.error.notFound')}
          action={{ label: t('common.button.back'), icon: 'sign-back', onPress: nav.back }}
        />
      </Page>
    );
  return (
    <ThemeProvider realm={theme}>
      <Postcard realm={place.realm} def={place.stage} />
    </ThemeProvider>
  );
}

interface CardOf {
  realm: RealmDef;
  def: StageDef;
}

function Postcard({ realm, def }: CardOf) {
  const t = useText();
  const { heading } = useRoom();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const p = peekStage(player, realm, def);
  const step = nextStep(player, content, realm, def);
  const bonus = def.bonus ?? [];
  // nowhere any more? Then its Cheer-Off is open once more, and nobody waits outside
  const guardian = step.step === 'match' ? null : waitingGuardian(def, p);
  const together = nav.has('coop') && cheersTogether(player, realm, def);
  // a small phone has room for one of them without scrolling, and what there is to do comes first
  const { height, fontScale } = useWindowDimensions();
  // large letters make every phone lower
  const low = height < 640 * Math.min(1.5, Math.max(1, fontScale));
  const line = <FirstLine def={def} guardian={guardian} cleared={p.cleared} />;
  return (
    <Page
      footer={
        <>
          <Next step={step} realm={realm} def={def} />
          {together ? (
            <Button
              label={t('saga.card.together')}
              icon="stage-together"
              kind="secondary"
              onPress={onlyOn('stage', () => nav.push('coop', { stage: def.id }))}
              testID="together"
            />
          ) : null}
        </>
      }
      testID="stage"
    >
      <View>
        <Picture realm={realm} def={def} progress={p} />
        <View style={styles.title}>
          <RibbonTitle ref={heading} title={def.title} />
        </View>
        {def.match ? (
          <View style={styles.match}>
            <Icon name="stage-match" size={22} />
            <Words kind="label" style={styles.matchName}>
              {def.match.name}
            </Words>
          </View>
        ) : null}
      </View>

      {low && !guardian ? null : line}
      <Card style={styles.goals}>
        {def.goals.map((goal, i) => (
          <GoalLine key={i} goal={goal} have={p.goals[i] ?? 0}>
            {/* one star for all of them together */}
            {i === 0 ? <Star sewn={p.cleared} size={40} /> : <View style={styles.noStar} />}
          </GoalLine>
        ))}
        {bonus.length ? <View style={styles.fold} /> : null}
        {bonus.map((goal, i) => (
          <GoalLine key={i} goal={goal} have={p.bonus[i] ?? 0} quiet>
            <Star sewn={(p.bonus[i] ?? 0) >= targetOf(goal)} size={32} />
          </GoalLine>
        ))}
      </Card>

      {low && !guardian ? line : null}
      <LanternKey def={def} />
      <Presents def={def} progress={p} />
    </Page>
  );
}

/** Somebody of the story says why we are here. After the Cheer-Off with a guardian: that it waits outside. */
function FirstLine({ def, guardian, cleared }: { def: StageDef; guardian: string | null; cleared: boolean }) {
  const t = useText();
  const species = useGame((g) => g.content.speciesById);
  const waiting = guardian ? species.get(guardian) : undefined;
  if (waiting) return <Speaker who="wick" face="happy" text={t('saga.card.waits', { name: waiting.name })} />;
  const beat = storyOn(def, cleared)?.first;
  if (!beat) return <SaidAloud def={def} />;
  return (
    <Speaker
      who={beat.speaker}
      species={species.get(beat.speaker)}
      {...(beat.face ? { face: beat.face } : {})}
      text={beat.text}
    />
  );
}

/** Nobody has anything to tell on this card. For families who have everything read to them it says what there is to do. */
function SaidAloud({ def }: { def: StageDef }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const { readAloud, language } = useTheme();
  const text = inSentences([def.title, ...def.goals.map((goal) => sentenceOf(goal, content, t))]);
  useEffect(() => (readAloud ? say({ text, language }) : undefined), [readAloud, text, language]);
  return null;
}

const Star = ({ sewn, size }: { sewn: boolean; size: number }) => (
  <Icon name={sewn ? 'star-button' : 'star-empty'} size={size} />
);

interface GoalLineProps {
  goal: Objective;
  have: number;
  quiet?: boolean;
  /** The star that it brings. */
  children: React.ReactNode;
}
function GoalLine({ goal, have, quiet = false, children }: GoalLineProps) {
  const t = useText();
  const content: GameContent = useGame((g) => g.content);
  const { language } = useTheme();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  // whoever cannot read touches it and hears it. A screen reader finds the same words in the row
  return (
    <Pressable
      accessible={false}
      onPress={() => {
        feel.tap();
        stop.current = say({
          text: inSentences([sentenceOf(goal, content, t), progressOf(goal, have, t).text]),
          language,
        });
      }}
      style={({ pressed }) => [styles.goal, pressed && styles.touched]}
    >
      <GoalRow goal={goal} have={have} content={content} quiet={quiet} style={styles.words} />
      <View style={styles.star} aria-hidden>
        {children}
      </View>
    </Pressable>
  );
}

/** For weeks of rain. Whoever has no key never hears of one. */
function LanternKey({ def }: { def: StageDef }) {
  const t = useText();
  const keys = useGame((g) => g.player.bag[KEY] ?? 0);
  const progress = useGame((g) => g.player.realms);
  // the rules know whether this gate is the one that is open, and whether a key still turns today
  const fits = useMemo(() => {
    const { player, content, wouldRefuse } = useGame.getState();
    return (
      keys > 0 &&
      progress === player.realms &&
      currentStage(player, content)?.id === def.id &&
      wouldRefuse({ type: 'item.use', item: KEY }) === null
    );
  }, [keys, progress, def.id]);
  const asking = useRef(false);
  if (!fits) return null;
  const turn = async (): Promise<void> => {
    // two quick touches are one question
    if (asking.current) return;
    asking.current = true;
    const yes = { label: t('saga.key.yes'), icon: KEY } as const;
    const sure = await ask({ title: t('saga.key.title'), text: t('saga.key.text'), icon: KEY, yes, no: true });
    asking.current = false;
    if (!sure) return;
    const result = useGame.getState().run({ type: 'item.use', item: KEY });
    if (result.ok) return services.audio.play('lantern-gate');
    feel.softNo();
    toast({ text: t(`common.error.${result.error}`), key: 'refused' });
  };
  return (
    <Rows>
      <Row icon={KEY} title={t('saga.key.use')} onPress={() => void turn()} testID="lantern-key" />
    </Rows>
  );
}

/** What there is to get. What was handed out already is in the bag and not on this card any more. */
function Presents({ def, progress }: { def: StageDef; progress: StageProgress }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const album = useGame((g) => g.player.album);
  const met = (id: string): boolean => !!album[id]?.purified;
  const { cleared, stars, bonusClaimed } = progress;
  if (bonusClaimed) return null;
  const present = def.bonusRewards ?? [{ type: 'thread', amount: BALANCE.reward.stageBonusThread } as const];
  return (
    <View style={styles.presents}>
      {cleared ? null : (
        <View style={styles.group}>
          <Words kind="heading">{t('saga.card.rewards')}</Words>
          <Rewards grants={def.rewards} content={content} met={met} />
        </View>
      )}
      <View style={styles.group}>
        <View
          style={styles.three}
          accessible
          accessibilityRole="text"
          accessibilityLabel={inSentences([
            stars ? t('common.count.stars', { count: stars }) : undefined,
            t('saga.card.present'),
          ])}
        >
          {[1, 2, 3].map((star) => (
            <Star key={star} sewn={stars >= star} size={26} />
          ))}
        </View>
        <Rewards grants={present} content={content} met={met} />
      </View>
    </View>
  );
}

/** The one big step. A screen that this version does not have yet has no button: then a walk is right. */
function Next({ step, realm, def }: CardOf & { step: NextStep }) {
  const t = useText();
  const big = { size: 'big', wide: true, testID: 'next-step' } as const;
  const once = useOneStep('stage', step.step);
  if (step.step === 'earlier') {
    const { stage } = step;
    return (
      <StepButton
        icon={`stage-${stage.kind}`}
        over={t('saga.card.first')}
        name={stage.title}
        label={t('saga.card.firstTo', { stage: stage.title })}
        onPress={once(() => {
          // the other card comes instead of this one, so that one touch leads back to the way
          nav.back();
          nav.push('stage', { id: stage.id });
        })}
        testID="next-step"
      />
    );
  }
  if (step.step === 'present')
    return <Button {...big} label={t('saga.card.presentOpen')} icon="gift" onPress={once(() => openPresent(def, t))} />;
  if (step.step === 'done')
    return (
      <Button {...big} label={t('common.button.done')} icon="sign-check" feeling="close" onPress={once(nav.back)} />
    );
  if (step.step === 'travel')
    return (
      <Button
        {...big}
        label={t('saga.step.travel', { globe: realm.name })}
        icon="globe"
        onPress={once(() => void travelTo(realm.id, t))}
      />
    );
  if (step.step === 'match' && nav.has('match'))
    return (
      <Button
        {...big}
        label={t('saga.card.cheerOff')}
        icon="stage-match"
        onPress={once(() => nav.push('match', { stage: def.id }))}
      />
    );
  if (step.step === 'garden' && nav.has('garden'))
    return (
      <Button {...big} label={t('home.asleep.garden')} icon="tab-garden" onPress={once(() => nav.reset('garden'))} />
    );
  return <Button {...big} label={t('common.button.letsGo')} icon="walk" onPress={once(() => nav.reset('globe'))} />;
}

function openPresent(def: StageDef, t: Translator): void {
  const result = useGame.getState().run({ type: 'stage.bonus', stage: def.id });
  // sounds and flying rewards come by themselves
  if (result.ok) return playFx('confetti');
  feel.softNo();
  toast({ text: t(`common.error.${result.error}`), key: 'refused' });
}

const styles = StyleSheet.create({
  title: { marginTop: -SPACE.large, paddingHorizontal: SPACE.small },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    marginTop: SPACE.small,
  },
  matchName: { flexShrink: 1 },
  goals: { gap: SPACE.medium },
  goal: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  touched: { transform: [{ scale: 0.98 }] },
  words: { flex: 1 },
  star: { width: 40, alignItems: 'center' },
  noStar: { width: 40 },
  fold: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: colours.stitch, marginHorizontal: SPACE.small },
  presents: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.large, paddingHorizontal: SPACE.small },
  group: { gap: SPACE.small, alignItems: 'flex-start' },
  three: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 27 },
});
