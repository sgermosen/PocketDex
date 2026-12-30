import type { Creature, GameErrorCode, GameEvent, ItemDef, Species } from '@game/core';
import { FESTIVAL_REALM, heartsOf } from '@game/core';
import type { Translator } from '@game/i18n';
import type { ComponentRef } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { playFx } from '../../fx/index.ts';
import { nav, useInFront, useMusic } from '../../nav/index.ts';
import { OnStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName, Spot } from '../../ui/index.ts';
import {
  Button,
  Card,
  colours,
  feel,
  Heard,
  Icon,
  IconButton,
  realmColours,
  SPACE,
  ThemeProvider,
  TOUCH,
  toast,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { LevelStep } from './care.ts';
import { bigStep, eatenToday, glowSteps, levelStep, TREATS_A_DAY, teamWith } from './care.ts';
import { Carried, FLIGHT_MS, useCarry } from './carry.tsx';
import { Gone } from './Gone.tsx';
import { Growing } from './Growing.tsx';
import { LevelButton } from './LevelButton.tsx';
import { middleBeside, mouthReach } from './mouth.ts';
import type { Move } from './Painted.tsx';
import { PaintedFriend } from './Painted.tsx';
import { createRest } from './rest.ts';
import { BreakTray, GlowTray, MoreTray } from './Trays.tsx';
import { Treats } from './Treats.tsx';
import { readClock, useClock } from './use-clock.ts';

/** Below this the round buttons, the treats and the big step get smaller, so that the friend keeps its room. */
const LOW = 640;
const BUDDY_TIP = 'tip:buddy';
/** One level, one celebration. A small hand that drums on the button would spend everything that the family has collected. */
const LEVEL_REST_MS = 1_000;

/** The page of one friend: how it is, what it likes, and what it could need next. */
export function CreatureScreen({ params: { uid } }: { params: Screens['creature'] }) {
  const inFront = useInFront();
  const now = useGame((g) => g.player.creatures[uid]);
  // whoever has just been sent home is still seen while the page goes away
  const last = useRef(now);
  if (now) last.current = now;
  const creature = now ?? (inFront ? undefined : last.current);
  const species = useGame((g) => (creature ? g.content.speciesById.get(creature.speciesId) : undefined));
  const theme = useMemo(
    () => realmColours({ accent: species?.tint[0] ?? colours.honey, sky: ['#4d5aa8', '#ffc58f'], ground: '#e9b98a' }),
    [species],
  );
  useMusic('album');
  if (!creature || !species) return <Gone />;
  return (
    <ThemeProvider realm={theme}>
      {/* after a Glow-Up it is somebody new: nothing of the picture before may stay */}
      <Friend key={uid + species.id} creature={creature} species={species} />
    </ThemeProvider>
  );
}

const placeOf = (box: ComponentRef<typeof View> | null): DOMRect | null => {
  const place = box?.getBoundingClientRect();
  return place?.width ? place : null;
};

interface Why {
  icon: IconName;
  text: string;
  /** Where more of it comes from. Low phones keep these points for the friend: the card of the Glow-Up says it as well. */
  how?: string;
}
/** One line instead of a button. Nothing is forbidden here, it only comes later. */
function whyNot(t: Translator, refusal: GameErrorCode, missing: LevelStep['missing'], keeperLevel?: number): Why {
  if (refusal === 'lifetimeCap') return { icon: 'star', text: t('creature.level.most') };
  if (keeperLevel !== undefined) return { icon: 'keeper', text: t('creature.level.keeper', { level: keeperLevel }) };
  if (!missing) return { icon: 'medal', text: t(`common.error.${refusal}`) };
  const thread = t.number(missing.thread);
  const how = t('creature.level.how');
  if (!missing.buttons) return { icon: 'thread', text: t('creature.level.thread', { thread }), how };
  if (!missing.thread) return { icon: 'buttons', text: t('creature.level.buttons', { count: missing.buttons }), how };
  return { icon: 'thread', text: t('creature.level.both', { thread, buttons: t.number(missing.buttons) }), how };
}

function Friend({ creature, species }: { creature: Creature; species: Species }) {
  const t = useText();
  const { calm, leftHanded } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const low = height < LOW;
  const stage = useStageApi();
  const noPicture = useStageMissing();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const run = useGame((g) => g.run);
  const clock = useClock();
  const carry = useCarry();
  const { uid } = creature;
  const name = creature.nickname ?? species.name;

  const free = useRef<ComponentRef<typeof View>>(null);
  const painted = useRef<ComponentRef<typeof View>>(null);
  const mouth = (): Spot | null => {
    const drawn = noPicture ? placeOf(painted.current) : null;
    if (drawn) return { x: drawn.left + drawn.width / 2, y: drawn.top + drawn.height / 2 };
    const middle = placeOf(free.current);
    return middle && middleBeside(middle, leftHanded);
  };

  const [move, setMove] = useState<Move>({ times: 0, what: 'hop' });
  const act = (what: Move['what']): void => setMove(({ times }) => ({ times: times + 1, what }));
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => {
      for (const one of all) clearTimeout(one);
      all.clear();
    };
  }, []);
  const later = useCallback((then: () => void, ms: number): void => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      then();
    }, ms);
    timers.current.add(timer);
  }, []);

  /** It is glad: a jump, and hearts when one of its own is full now. */
  function cheer(events: readonly GameEvent[]): void {
    const heartUp = events.some((event) => event.type === 'love' && event.uid === uid && event.heartUp);
    stage.cue({ cue: 'clip', key: uid, clip: 'happy' });
    act('hop');
    if (!heartUp) return;
    if (noPicture) playFx('hearts', { at: mouth() ?? undefined });
    else stage.cue({ cue: 'hearts', key: uid });
  }
  /** Somebody has touched the friend itself. In the 3D picture it hops by itself. */
  const greet = (): void => {
    feel.tap();
    act('hop');
  };
  useEffect(
    () =>
      stage.onTap((tap) => {
        if (tap.on === 'creature' && tap.key === uid) feel.tap();
      }),
    [stage, uid],
  );
  function refuse(text: string, icon: IconName): void {
    feel.softNo();
    toast({ text, icon, key: 'creature' });
  }

  function feed(item: ItemDef, from?: Spot): boolean {
    const at = mouth();
    const allHearts = heartsOf(creature.love) >= 5;
    const result = run({ type: 'creature.feed', uid, item: item.id });
    if (!result.ok) {
      refuse(result.error === 'dailyCap' ? t('creature.treats.full') : t(`common.error.${result.error}`), 'treats');
      return false;
    }
    if (at) carry.eat(item, at, from);
    later(() => cheer(result.events), calm ? 0 : FLIGHT_MS);
    // where there is no room for words beside the treats
    if (low && allHearts) toast({ text: t('creature.treats.allHearts'), icon: 'heart', key: 'creature' });
    const after = useGame.getState().player.creatures[uid];
    const have = after ? eatenToday(after, readClock()) : 0;
    AccessibilityInfo.announceForAccessibility(
      have >= TREATS_A_DAY ? t('creature.treats.full') : t('creature.treats.eaten', { have, need: TREATS_A_DAY }),
    );
    return true;
  }
  const [rest] = useState(() => createRest(LEVEL_REST_MS, () => readClock().now));
  function grow(): void {
    if (rest.lasts()) return feel.tap();
    const result = run({ type: 'creature.level', uid });
    if (!result.ok) return refuse(t(`common.error.${result.error}`), 'medal');
    rest.begin();
    feel.success();
    cheer(result.events);
    playFx('burst', { at: mouth() ?? undefined, tints: [species.tint[1], '#fff3cf', species.tint[0]] });
    AccessibilityInfo.announceForAccessibility(t('common.word.level', { level: creature.level + 1 }));
  }
  function trick(): void {
    stage.cue({ cue: 'trick', key: uid, trick: species.trick.id });
    act('trick');
  }

  const isBuddy = player.buddy === uid;
  function buddy(): void {
    const result = run({ type: 'creature.buddy', uid: isBuddy ? null : uid });
    if (!result.ok) return refuse(t(`common.error.${result.error}`), 'buddy');
    let text = t(isBuddy ? 'creature.buddy.off' : 'creature.buddy.on', { name });
    if (!isBuddy) {
      cheer(result.events);
      if (!player.flags[BUDDY_TIP]) {
        run({ type: 'flag', key: BUDDY_TIP, value: 1 });
        text = t('creature.buddy.tip');
      }
    }
    toast({ text, icon: 'buddy', key: 'creature' });
  }
  const inTeam = player.team.includes(uid);
  function team(): void {
    const uids = teamWith(player.team, uid);
    if (!uids) return nav.tray(BreakTray, { uid });
    const result = run({ type: 'creature.team', uids });
    if (!result.ok) return refuse(t(`common.error.${result.error}`), 'team');
    if (!inTeam) cheer(result.events);
    toast({ text: t(inTeam ? 'creature.team.off' : 'creature.team.on', { name }), icon: 'team', key: 'creature' });
  }

  const step = useMemo(() => bigStep(player, creature, content, clock), [player, creature, content, clock]);
  const level = useMemo(() => levelStep(player, creature, content, clock), [player, creature, content, clock]);
  const ready = step === 'glowUp';
  const twoThumbs = useMemo(
    () => glowSteps(player, creature, content, clock)?.some(({ kind }) => kind === 'together') ?? false,
    [player, creature, content, clock],
  );
  const { missing, keeperLevel, refusal } = level;
  const why: Why | null = refusal ? whyNot(t, refusal, missing, keeperLevel) : null;
  const reason = why?.how ? `${why.text} ${why.how}` : (why?.text ?? '');

  return (
    <View style={styles.screen} pointerEvents="box-none">
      <OnStage
        testID="creature"
        scene={{
          kind: 'showcase',
          subject: {
            creature: { key: uid, speciesId: species.id, prismatic: creature.prismatic, size: creature.size },
          },
          ...(species.realm === FESTIVAL_REALM ? {} : { realm: species.realm }),
        }}
        title={name}
        onBack={nav.back}
        action={
          <IconButton
            icon="sign-dots"
            label={t('common.button.more')}
            feeling="open"
            onPress={() => nav.tray(MoreTray, { uid })}
            testID="more"
          />
        }
        under={
          <Growing creature={creature} species={species} ready={ready} onNext={() => nav.tray(GlowTray, { uid })} />
        }
        side={
          <>
            <IconButton
              icon="spark"
              label={t('creature.trick', { name: species.trick.name })}
              onPress={trick}
              testID="trick"
            />
            <IconButton
              icon="buddy"
              label={t(isBuddy ? 'creature.buddy.stop' : 'creature.buddy.make')}
              held={isBuddy}
              {...(isBuddy ? { kind: 'primary' as const } : {})}
              onPress={buddy}
              testID="buddy"
            />
            <IconButton
              icon="team"
              label={t(inTeam ? 'creature.team.leave' : 'creature.team.join')}
              held={inTeam}
              {...(inTeam ? { kind: 'primary' as const } : {})}
              onPress={team}
              testID="team"
            />
          </>
        }
        instead={<PaintedFriend creature={creature} species={species} move={move} place={painted} />}
        panel={
          <Treats
            creature={creature}
            species={species}
            clock={clock}
            carry={carry}
            low={low && fontScale < 1.3}
            reaches={(at) => {
              const middle = mouth();
              return !!middle && Math.hypot(at.x - middle.x, at.y - middle.y) <= mouthReach(width);
            }}
            onFeed={feed}
            onFull={() => cheer([])}
          />
        }
        footer={
          step ? (
            <View style={styles.steps}>
              {ready ? (
                <>
                  <Button
                    label={t('creature.glow.go')}
                    icon={twoThumbs ? 'thumbs' : 'glow-up'}
                    size={low ? 'normal' : 'big'}
                    lines={1}
                    colour={species.tint[1]}
                    onPress={() => nav.push('glowUp', { uid })}
                    style={styles.great}
                    testID="glow-up"
                  />
                  {refusal === null ? (
                    <LevelButton level={creature.level} size="small" low={low} onPress={grow} />
                  ) : null}
                </>
              ) : (
                <LevelButton level={creature.level} size="big" low={low} onPress={grow} />
              )}
            </View>
          ) : why ? (
            // where the button was: whoever looks for it finds the reason
            <Heard text={reason}>
              <Card stitched={false} round={24} style={styles.why} testID="level-why">
                <Icon name={why.icon} size={low ? 30 : 40} />
                <Words
                  kind={low ? 'label' : 'body'}
                  style={styles.words}
                  accessibilityLiveRegion="polite"
                  accessibilityLabel={reason}
                >
                  {low ? why.text : reason}
                </Words>
              </Card>
            </Heard>
          ) : null
        }
      >
        <View
          ref={free}
          collapsable={false}
          style={styles.free}
          pointerEvents={noPicture ? 'box-none' : 'none'}
          testID="creature-middle"
        >
          {/* a short cut for hands, like the hop in the 3D picture: whoever listens has the button with its trick */}
          {noPicture ? <Pressable style={styles.free} accessible={false} focusable={false} onPress={greet} /> : null}
        </View>
      </OnStage>
      <Carried carry={carry} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  free: { ...StyleSheet.absoluteFill },
  why: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.normal,
    minHeight: TOUCH,
  },
  words: { flex: 1 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  great: { flex: 1 },
});
