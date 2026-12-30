import type { ElementId, Match, MatchAction } from '@game/core';
import { BALANCE, charmEffect } from '@game/core';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import {
  Button,
  CoachMark,
  colours,
  Icon,
  IconButton,
  SHADOW,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { View as Sight } from './beats.ts';
import { ClosingRing } from './ClosingRing.tsx';
import type { Measures } from './measures.ts';
import { PaperFan } from './PaperFan.tsx';
import type { Friend } from './people.ts';
import type { Move } from './solo.ts';
import { CheerToy, FriendToy, SideToy, SnackToy, SpecialToy } from './Toys.tsx';

export interface CheerTableProps {
  /** How the table looks right now. It walks behind the rules. */
  view: Sight;
  /** As the rules know it: only looked at when nothing is being shown any more. */
  lane: Match['lanes'][number];
  legal: ReadonlyArray<MatchAction['do']>;
  guest: ElementId;
  team: readonly Friend[];
  /** The last cheer is still on its way: the toys rest. */
  waits: boolean;
  /** false = a question is open or the app is away. A ring begins anew afterwards. */
  on: boolean;
  /** Somebody walks. */
  walks: boolean;
  /** One touch is enough, and nothing closes. */
  steady: boolean;
  tolerance: number;
  /** What Wick would do: this toy hops once. */
  hint: Move | null;
  /** The hand shows the first ring of a family. */
  teaches: boolean;
  measures: Measures;
  /** From the lower edge of the screen to the lower edge of the toys, and where a finger may come down for the ring. */
  below: number;
  reach: number;
  onMove(move: Move): void;
}

type Aim = 'cheer' | 'special';

/**
 * What this side can do now: cheer, let a friend show its trick, change places, or hug the wind. Always in the same place. It lies over the
 * whole screen, because the ring may be touched anywhere in the lower part.
 */
export function CheerTable(props: CheerTableProps) {
  const { view, lane, legal, guest, team, waits, on, walks, steady, tolerance, hint, teaches, measures, below, reach } =
    props;
  const { onMove } = props;
  const t = useText();
  const { leftHanded } = useTheme();
  const { width, height } = useWindowDimensions();
  const [aim, setAim] = useState<Aim | null>(null);
  const [tray, setTray] = useState(false);
  const { big, side, row } = measures;

  // the toy stays in the middle until its cheer has arrived
  const [waited, setWaited] = useState(waits);
  if (waited !== waits) {
    setWaited(waits);
    if (!waits) setAim(null);
  }
  const friend = team[view.active];
  const wind = view.fan;
  const guards = lane.phase === 'guard' && !waits;
  const middle = below + row - big / 2;
  const ring = { size: big, middle, reach, tolerance, on: on && !walks };

  const choose = (one: Aim): void => {
    if (steady) onMove({ do: one, timing: BALANCE.match.steadyTiming });
    setAim(one);
  };
  const go = (move: Move): void => {
    setTray(false);
    onMove(move);
  };

  const hand = teaches ? (
    <View style={styles.hand} pointerEvents="none" aria-hidden>
      <CoachMark gesture={{ kind: 'tap' }} at={{ x: width / 2 + big * 0.26, y: height - middle + big * 0.22 }} />
    </View>
  ) : null;
  const place = { bottom: below, height: row };

  if (walks && !waits) return <Still place={place} />;
  if (wind && friend) {
    const effect = charmEffect(wind.element, friend.species.element);
    const words = t(wind.move === 'whirl' ? 'match.play.whirl' : 'match.play.puff');
    const feels =
      effect === 'soft' ? t('match.play.windSoft') : effect === 'prickly' ? t('match.play.windPrickly') : null;
    const fan = <PaperFan fan={wind} effect={effect} size={big} />;
    if (steady && wind.hug === null)
      return (
        <View style={[styles.place, styles.wide, place]}>
          {fan}
          <Button
            label={words}
            icon="emote-hug"
            size="big"
            disabled={!guards}
            {...(feels ? { hint: feels } : {})}
            onPress={() => onMove({ do: 'guard', timing: BALANCE.match.steadyTiming })}
            style={styles.hug}
            testID="match-guard"
          />
        </View>
      );
    return (
      <>
        <View style={[styles.place, styles.column, place]} pointerEvents="none">
          <Animated.View entering={ZoomIn.springify().damping(14).stiffness(260)} exiting={FadeOut.duration(140)}>
            {fan}
          </Animated.View>
          {wind.hug === null ? <Below>{words}</Below> : null}
        </View>
        {guards ? (
          <ClosingRing
            {...ring}
            label={feels ? `${words}. ${feels}` : words}
            onTap={(timing) => onMove({ do: 'guard', timing })}
          />
        ) : null}
        {guards ? hand : null}
      </>
    );
  }

  const sparks = view.sparkle;
  // four of them lie side by side on the smallest phone
  const plate = Math.min(side, Math.floor((width - SPACE.normal * 2 - 52 - SPACE.small * 3) / 3));
  if (aim && !(steady && !waits))
    return (
      <>
        <View style={[styles.place, styles.column, place]} pointerEvents="none">
          <Animated.View entering={ZoomIn.duration(160)}>
            {aim === 'cheer' ? (
              <CheerToy size={big} waits={waits} />
            ) : (
              <SpecialToy size={big} sparks={waits ? sparks : 3} ready waits={waits} />
            )}
          </Animated.View>
          {waits ? null : <Below>{t('match.play.ring')}</Below>}
        </View>
        {waits ? null : (
          <ClosingRing {...ring} label={t('match.play.now')} onTap={(timing) => onMove({ do: aim, timing })} />
        )}
        {waits ? null : hand}
      </>
    );

  if (tray && !waits)
    return (
      <Animated.View entering={FadeIn.duration(160)} style={[styles.place, styles.tray, place]} testID="match-tray">
        <IconButton
          icon="sign-back"
          label={t('common.button.back')}
          feeling="back"
          size={52}
          onPress={() => setTray(false)}
          testID="match-tray-back"
        />
        {team.map((one, i) => {
          const as = lane.team[i];
          if (i === lane.active || !as) return null;
          return (
            <FriendToy
              key={one.uid}
              friend={one}
              guest={guest}
              rests={as.resting}
              hops={hint?.do === 'swap' && hint.to === i}
              size={plate}
              onPress={() => go({ do: 'swap', to: i })}
            />
          );
        })}
        <SnackToy
          size={plate}
          left={lane.snacksLeft}
          name={friend?.name ?? ''}
          can={legal.includes('snack')}
          hops={hint?.do === 'snack'}
          onPress={() => go({ do: 'snack' })}
        />
      </Animated.View>
    );

  const more = legal.includes('swap') || legal.includes('snack');
  const wants = waits ? null : hint?.do;
  return (
    <View style={[styles.place, styles.toys, leftHanded && styles.mirrored, place]}>
      <SpecialToy
        size={side}
        sparks={sparks}
        ready={legal.includes('special')}
        waits={waits}
        hops={wants === 'special'}
        onPress={() => choose('special')}
      />
      <CheerToy size={big} waits={waits} hops={wants === 'cheer'} onPress={() => choose('cheer')} />
      <SideToy
        icon="team"
        label={t('match.play.team')}
        size={side}
        waits={waits}
        disabled={!more}
        hops={wants === 'swap' || wants === 'snack'}
        onPress={() => setTray(true)}
        testID="match-more"
      />
    </View>
  );
}

/** The words below the thing in the middle, on a piece of paper: ink on the picture could not be read. */
const Below = ({ children }: { children: string }) => (
  <View style={styles.below}>
    <Words kind="label" align="center" lines={1} maxFontSizeMultiplier={1.2}>
      {children}
    </Words>
  </View>
);

function Still({ place }: { place: { bottom: number; height: number } }) {
  const t = useText();
  return (
    <Animated.View entering={FadeIn.duration(250)} style={[styles.place, styles.wide, place]} testID="match-still">
      <View style={styles.sign} aria-hidden>
        <Icon name="stand-still" size={62} />
      </View>
      <View style={styles.paper}>
        <Words kind="strong" accessibilityLiveRegion="polite">
          {t('match.play.still')}
        </Words>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: SPACE.normal, right: SPACE.normal },
  column: { alignItems: 'center', justifyContent: 'flex-start' },
  toys: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.medium },
  mirrored: { flexDirection: 'row-reverse' },
  tray: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  wide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.normal },
  hug: { flexShrink: 1 },
  hand: { ...StyleSheet.absoluteFill, zIndex: 5 },
  below: {
    marginTop: SPACE.tiny + 2,
    paddingHorizontal: SPACE.medium,
    paddingVertical: 2,
    borderRadius: 14,
    backgroundColor: 'rgba(255,253,246,0.94)',
    boxShadow: SHADOW.low,
  },
  sign: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  paper: {
    flexShrink: 1,
    paddingHorizontal: SPACE.normal,
    paddingVertical: SPACE.medium,
    borderRadius: 20,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
});
