import type { Match, MatchAction, Species } from '@game/core';
import { useLayoutEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, READING_WIDTH, SPACE, useSize, useText } from '../../ui/index.ts';
import type { View as Sight } from './beats.ts';
import { guestKey } from './beats.ts';
import { CheerTable } from './CheerTable.tsx';
import { measuresOf } from './measures.ts';
import { CouragePlate, GuestHearts, Needs } from './Plates.tsx';
import type { Friend } from './people.ts';
import { signOf } from './people.ts';
import { SayLine } from './SayLine.tsx';
import type { Move } from './solo.ts';

export interface PlayTableProps {
  view: Sight;
  lane: Match['lanes'][number];
  legal: ReadonlyArray<MatchAction['do']>;
  guests: readonly Species[];
  team: readonly Friend[];
  says: React.ComponentProps<typeof SayLine> | null;
  waits: boolean;
  on: boolean;
  walks: boolean;
  steady: boolean;
  tolerance: number;
  hint: Move | null;
  /** The hand shows the first ring of a family. */
  teaches: boolean;
  onMove(move: Move): void;
  /** A touch on the picture: the rest goes faster. */
  onSooner(): void;
  onBack(): void;
  onTop(height: number): void;
  /** Lies in the place of the toys and of our friend, for example while a team rests and the table goes on. */
  instead?: React.ReactNode;
  /** Counts how often somebody else at the table has moved a guest: a ring that is just closing opens again. */
  moved?: number;
}

/** From the lower edge of the screen to the lower edge of the toys. */
export const belowOf = (safe: number): number => safe + SPACE.normal;
/** The plate of the friend above the toys. */
export const plateOf = (low: boolean): number => (low ? 56 : 68);

/** Above the guest with what it needs, in the middle the picture, below our friend and its toys. */
export function PlayTable(props: PlayTableProps) {
  const { view, lane, legal, guests, team, says, waits, on, walks, steady, tolerance, hint, teaches } = props;
  const { onMove, onSooner, onBack, onTop, instead, moved } = props;
  const t = useText();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const measures = measuresOf(height);
  const { low, row } = measures;
  const below = belowOf(insets.bottom);
  const saysAt = below + row + plateOf(low) + SPACE.small + 2;
  const [{ height: high }, top] = useSize();
  useLayoutEffect(() => {
    if (high) onTop(high);
  }, [high, onTop]);
  const guest = guests[view.foe];
  const friend = team[view.active];
  if (!guest || !friend) return null;
  const happy = guests.filter((_, i) => view.resting.includes(guestKey(i))).length;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="match-play">
      {waits ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onSooner}
          accessible={false}
          aria-hidden
          tabIndex={-1}
          testID="match-sooner"
        />
      ) : null}
      <View {...top} style={[styles.top, { paddingTop: insets.top + SPACE.small }]} pointerEvents="box-none">
        <View style={styles.head} pointerEvents="box-none">
          <IconButton
            icon="sign-back"
            label={t('match.leave.yes')}
            feeling="back"
            onPress={onBack}
            testID="match-leave"
          />
          <View style={styles.guest} pointerEvents="none">
            <CouragePlate
              species={guest}
              name={guest.name}
              courage={view.courage[guestKey(view.foe)] ?? 1}
              colour={guest.tint[0]}
              low={low}
              end={<GuestHearts happy={happy} all={guests.length} />}
              testID="match-guest"
            />
            <Needs element={guest.element} name={guest.name} low={low} />
          </View>
        </View>
      </View>
      <View style={[styles.says, { bottom: saysAt }]} pointerEvents="none">
        {says ? <SayLine key={says.text} {...says} /> : null}
      </View>
      {instead ?? (
        <>
          <View style={[styles.own, { bottom: below + row + SPACE.small }]} pointerEvents="none">
            <CouragePlate
              species={friend.species}
              name={friend.name}
              prismatic={friend.prismatic}
              courage={view.courage[friend.uid] ?? 1}
              sign={signOf(friend.species.element, guest.element)}
              low={low}
              testID="match-own"
            />
          </View>
          <CheerTable
            view={view}
            lane={lane}
            legal={legal}
            guest={guest.element}
            team={team}
            waits={waits}
            on={on}
            walks={walks}
            steady={steady}
            tolerance={tolerance}
            hint={hint}
            teaches={teaches}
            measures={measures}
            below={below}
            wordsAt={says ? null : saysAt}
            reach={Math.max(height / 3, below + row)}
            {...(moved === undefined ? {} : { moved })}
            onMove={onMove}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.small,
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
  },
  guest: { flex: 1 },
  says: { position: 'absolute', left: SPACE.normal, right: SPACE.normal, alignItems: 'center' },
  own: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
  },
});
