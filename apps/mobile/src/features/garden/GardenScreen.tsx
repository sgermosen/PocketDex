import type { Clock } from '@game/core';
import { heartProgress, heartsOf } from '@game/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ScreenId } from '../../contracts/nav.ts';
import type { StageTap } from '../../contracts/stage.ts';
import { nav, useInFront, useLeaveGuard, useLeft, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { nameOf, OnStage, useStageApi, useStageMissing, useStandIn } from '../../stage/index.ts';
import { frameOf } from '../../stage/on-stage.ts';
import { potsOnScreen } from '../../stage/scenes/garden-view.ts';
import { useGame } from '../../state/index.ts';
import type { ButtonProps, IconName } from '../../ui/index.ts';
import {
  Button,
  feel,
  Hearts,
  IconButton,
  Portrait,
  SPACE,
  say,
  TOUCH_BIG,
  toast,
  useNewsWait,
  useRoom,
  useSize,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { Everybody } from './Everybody.tsx';
import type { Friend } from './friends.ts';
import { friendOf, inFrontOf } from './friends.ts';
import { Meadow } from './Meadow.tsx';
import { Newcomer } from './Newcomer.tsx';
import { Painted } from './Painted.tsx';
import { PotChips } from './PotChips.tsx';
import { PotTray } from './PotTray.tsx';
import type { Box } from './places.ts';
import { chipsAt, LOW_PHONE, onGrass, ROUND_BUTTON } from './places.ts';
import type { PotNow, Step } from './pots.ts';
import { nextStep, potsOf } from './pots.ts';
import { useArrival } from './use-arrival.ts';

/** Nobody touches the phone any more: the whole meadow comes back. */
const QUIET_MS = 20_000;
const readClock = (): Clock => ({ now: services.clock.now(), tz: services.clock.tz() });
const visit = (uid: string): void => nav.push('creature', { uid });

const DOORS = [
  { to: 'shop', icon: 'shop' },
  { to: 'wardrobe', icon: 'outfit' },
  { to: 'photo', icon: 'photo' },
] as const satisfies ReadonlyArray<{ to: ScreenId; icon: IconName }>;
type Door = (typeof DOORS)[number]['to'];

/** Home: everybody in one meadow, the dream pots in front, and always one kind thing that can be done next. */
export function GardenScreen() {
  const t = useText();
  const { language, readAloud } = useTheme();
  const { height } = useWindowDimensions();
  const inFront = useInFront();
  const stage = useStageApi();
  const missing = useStageMissing();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  useMusic('garden');

  const { arrival, begin, end, isComing } = useArrival(missing, useLeft());
  const [touched, setTouched] = useState<string | null>(null);
  const [free, middle] = useSize();
  const room = free.height ? free : null;
  // traded or sent home meanwhile: whoever is gone is not looked at any more
  const star = friendOf(player, content, arrival?.uid ?? touched ?? '');
  const newcomer = arrival && star ? arrival : null;
  useNewsWait(newcomer !== null);
  const pots = useMemo(() => potsOf(player), [player]);

  const everybodyAgain = useCallback((): void => {
    end();
    setTouched(null);
  }, [end]);
  const lookAt = (uid: string): void => {
    if (isComing()) return;
    if (uid === (arrival?.uid ?? touched)) return visit(uid);
    const friend = friendOf(player, content, uid);
    if (!friend) return;
    end();
    setTouched(uid);
    if (readAloud) hush.current = say({ text: friend.name, language });
  };
  const hush = useRef<(() => void) | null>(null);
  useEffect(() => () => hush.current?.(), []);
  useEffect(() => {
    if (!touched || !inFront) return;
    const timer = setTimeout(() => setTouched(null), QUIET_MS);
    return () => clearTimeout(timer);
  }, [touched, inFront]);
  useLeaveGuard(
    star
      ? () => {
          everybodyAgain();
          return false;
        }
      : null,
  );

  const open = (pot: number): void => {
    // the other pot waits: nobody comes out of it without a hello
    if (isComing()) return;
    // whoever drums on the button has opened it already
    if (!potsOf(useGame.getState().player).some(({ id, state }) => id === pot && state === 'ready')) return;
    const opened = useGame.getState().run({ type: 'pot.open', pot });
    if (!opened.ok) {
      feel.softNo();
      return toast({ text: t(`common.error.${opened.error}`), key: 'refused' });
    }
    const came = opened.events.find((event) => event.type === 'hatched');
    if (!came) return;
    setTouched(null);
    begin(came.creature.uid, came.isNew, content.speciesById.get(came.creature.speciesId)?.tint);
  };
  const latestOpen = useRef(open);
  latestOpen.current = open;
  const onPot = ({ id, state }: Pick<PotNow, 'id' | 'state'>): void => {
    if (state === 'ready') return open(id);
    everybodyAgain();
    nav.tray(PotTray, { pot: id, onOpen: (pot) => latestOpen.current(pot) });
  };

  const onTap = (tap: StageTap): void => {
    if (!inFront || isComing()) return;
    if (tap.on === 'creature') return lookAt(tap.key);
    if (tap.on === 'ground') return star ? everybodyAgain() : undefined;
    // a finger beside the friend ends the look at it, whatever stands there
    if (star) return everybodyAgain();
    if (tap.on === 'pot') {
      const pot = pots.find(({ id }) => id === tap.id);
      if (pot) onPot(pot);
    } else if (tap.on === 'door' && nav.has(tap.to)) nav.push(tap.to);
  };
  const latest = useRef(onTap);
  latest.current = onTap;
  useEffect(() => stage.onTap((tap) => latest.current(tap)), [stage]);

  const step = nextStep(player, content, readClock());
  const chips = useChips(star ? 0 : pots.length, room, missing);
  // nobody is there yet: a phone may read for half a minute before the first one stands in the grass
  const friends = useMemo(() => inFrontOf(player, content), [player, content]);
  const nobodyYet = useStandIn(friends.map(({ creature: { uid, speciesId } }) => nameOf({ key: uid, speciesId })));
  const low = !onGrass(height);
  const nobody = Object.keys(player.creatures).length === 0;

  return (
    <>
      {missing ? <Meadow /> : null}
      <OnStage
        spoken={t('shell.tabs.garden')}
        scene={{ kind: 'garden', ...(star ? { focus: star.creature.uid } : {}), painted: nobodyYet }}
        panel={
          newcomer && star ? (
            newcomer.beat === 'climbs' ? null : (
              <Newcomer friend={star} isNew={newcomer.isNew} />
            )
          ) : star ? (
            <Who friend={star} />
          ) : nobody ? (
            <Words align="center">{t('garden.everybody.empty.text')}</Words>
          ) : null
        }
        side={
          star ? (
            <IconButton icon="tab-garden" label={t('garden.back')} onPress={everybodyAgain} testID="back-to-garden" />
          ) : null
        }
        footer={
          newcomer && star ? (
            newcomer.beat === 'greets' ? (
              <Button
                label={t('garden.hatched.hello', { name: star.name })}
                icon="emote-hi"
                size="big"
                wide
                onPress={() => visit(star.creature.uid)}
                testID="hello"
              />
            ) : (
              // the picture keeps its place until the button comes
              <View style={styles.wait} />
            )
          ) : star ? (
            <Button
              label={t('garden.visit', { name: star.name })}
              icon="paw"
              size="big"
              wide
              onPress={() => visit(star.creature.uid)}
              testID="visit"
            />
          ) : (
            <>
              {low ? null : <Ways />}
              <NextStep step={step} onOpen={open} onPlant={(pot) => onPot({ id: pot, state: 'empty' })} />
            </>
          )
        }
        testID="garden"
      >
        <View {...middle} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {room && (missing || nobodyYet) ? (
            <Animated.View
              style={StyleSheet.absoluteFill}
              {...(missing ? {} : { entering: FadeIn.duration(260), exiting: FadeOut.duration(320) })}
              pointerEvents="box-none"
            >
              <Painted
                room={{
                  top: low && !star ? ROUND_BUTTON : 0,
                  width: room.width,
                  height: chips[0]?.y ?? room.height,
                }}
                friends={friends}
                star={star}
                onFriend={lookAt}
                onGround={() => {
                  if (!isComing()) everybodyAgain();
                }}
              />
            </Animated.View>
          ) : null}
          {low && !star ? <Ways /> : null}
          {chips.length ? <PotChips pots={pots} places={chips} onPot={onPot} /> : null}
        </View>
      </OnStage>
    </>
  );
}

/** Everybody, stall, wardrobe and photo spot in one row that covers nobody. "Everybody" is the one closest to the thumb. */
function Ways() {
  const t = useText();
  const { leftHanded } = useTheme();
  return (
    <View style={[styles.ways, leftHanded && styles.left]} pointerEvents="box-none" testID="garden-ways">
      <IconButton
        icon="brumigo"
        label={t('garden.side.everybody')}
        onPress={() => nav.tray(Everybody, { visit }, { tall: true })}
        testID="everybody"
      />
      {DOORS.filter(({ to }) => nav.has(to)).map(({ to, icon }: { to: Door; icon: IconName }) => (
        <IconButton
          key={to}
          icon={icon}
          label={t(`garden.side.${to}`)}
          onPress={() => nav.push(to)}
          testID={`door-${to}`}
        />
      ))}
    </View>
  );
}

/** The buttons stand right below the pots of the picture, wherever its camera has put them. */
function useChips(count: number, room: Box | null, painted: boolean) {
  const shell = useRoom();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const top = insets.top + shell.top + SPACE.small;
  return useMemo(() => {
    if (!room || !count) return [];
    const bottom = height - top - room.height;
    const { covers } = frameOf({ height, top, bottom, head: 0, panel: 0, foot: 0 });
    const seen = painted
      ? null
      : potsOnScreen(count, { width, height }, { ...covers, left: 0, right: 0 }).map(({ x, y }) => ({ x, y: y - top }));
    return chipsAt(count, room, seen);
  }, [count, room, painted, width, height, top]);
}

/** Who was touched: name, level and hearts. */
function Who({ friend: { creature, name } }: { friend: Friend }) {
  const t = useText();
  const hearts = heartsOf(creature.love);
  return (
    <View style={styles.who} testID="who">
      <Words kind="heading" lines={1} accessibilityLiveRegion="polite" style={styles.name}>
        {name}
      </Words>
      <Words kind="label" color="soft" style={styles.level}>
        {t('common.word.level', { level: creature.level })}
      </Words>
      <Hearts value={hearts + heartProgress(creature.love)} size={24} label={t('garden.hearts', { have: hearts })} />
    </View>
  );
}

interface NextStepProps {
  step: Step;
  onOpen(pot: number): void;
  onPlant(pot: number): void;
}
function NextStep({ step, onOpen, onPlant }: NextStepProps) {
  const t = useText();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const low = useWindowDimensions().height < LOW_PHONE;
  const friend = 'uid' in step ? friendOf(player, content, step.uid) : null;
  const name = friend?.name ?? '';
  const face = friend ? (
    <Portrait species={friend.species} size={48} prismatic={friend.creature.prismatic} />
  ) : undefined;
  const button: Pick<ButtonProps, 'label' | 'icon' | 'picture' | 'onPress'> =
    step.do === 'open'
      ? { label: t('garden.step.open'), icon: 'glow-up', onPress: () => onOpen(step.pot) }
      : step.do === 'plant'
        ? { label: t('garden.step.plant'), icon: 'seed-small', onPress: () => onPlant(step.pot) }
        : step.do === 'walk'
          ? { label: t('common.button.letsGo'), icon: 'walk', onPress: () => nav.reset('globe') }
          : { label: t(`garden.step.${step.do}`, { name }), picture: face, onPress: () => visit(step.uid) };
  // on a low phone a second line takes room from the picture; longer names need it all the same
  const oneLine = low && button.label.length <= 18;
  return <Button {...button} size="big" wide lines={oneLine ? 1 : 2} testID={`step-${step.do}`} />;
}

const styles = StyleSheet.create({
  ways: { flexDirection: 'row-reverse', justifyContent: 'center', gap: SPACE.normal },
  left: { flexDirection: 'row' },
  wait: { height: TOUCH_BIG },
  who: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SPACE.medium, rowGap: SPACE.hair },
  name: { flexGrow: 1, flexShrink: 1 },
  // on a phone a row only wraps when a second thing in it gives way as well
  level: { flexShrink: 1 },
});
