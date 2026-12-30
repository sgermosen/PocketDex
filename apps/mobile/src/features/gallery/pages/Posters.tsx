/**
 * The wall of a whole year: every poster beside all others, then the gates, and whoever comes. 'posters/2' begins one screen further down.
 * The guests are those of the first globe: their pictures are part of the app, so a phone without a server shows them, too.
 */
import type { EventDef, SpeciesId } from '@game/core';
import type { ComponentRef } from 'react';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../../nav/index.ts';
import { useGame } from '../../../state/index.ts';
import { IconButton, SPACE } from '../../../ui/index.ts';
import { Gate } from '../../festival/Gate.tsx';
import { Guests } from '../../festival/Guests.tsx';
import { colourOf, PAPER } from '../../festival/on-paper.ts';
import { Poster } from '../../festival/Poster.tsx';
import type { Poster as PosterOf } from '../../festival/poster.ts';
import { coloursOf } from '../../festival/poster.ts';
import { printFor } from '../../festival/prints/index.ts';
import { Ticket } from '../../festival/Ticket.tsx';
import { friends } from './samples.ts';

/** Everything is built as wide as on a phone, and then made smaller. */
const PHONE = 360;
/** So much of a poster can be seen, by its width: down to the dates. */
const TOP = 1.5;
const TABLET = 700;
const GAP = SPACE.small;
/** Room for the words beside the picture, and too little of it. */
const TICKETS = [PHONE - 2 * SPACE.normal, 200] as const;
const guests = friends.map(({ id }) => id);

export function Posters({ first = '1' }: { first?: string | undefined }) {
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const events = useGame((g) => g.content.events);
  const { theme } = useGame((g) => g.content.realmById.get(g.player.realm) ?? g.content.realms[0]!);
  const part = (columns: number): number => (width - GAP * (columns + 1)) / columns;
  const [poster, gate] = width >= TABLET ? [part(4), part(6)] : [part(2), part(2)];
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const wall = events.map((event) => {
    const look = coloursOf(event, theme);
    return { event, look, print: printFor(event, look) };
  });

  return (
    <View style={styles.wall}>
      <ScrollView
        ref={list}
        contentContainerStyle={[styles.content, { paddingTop: top + GAP }]}
        onContentSizeChange={() => list.current?.scrollTo({ y: (Number(first) - 1) * height, animated: false })}
        testID="posters"
      >
        <View style={styles.back}>
          <IconButton icon="sign-back" label="Back" feeling="back" onPress={nav.back} />
        </View>
        {wall.map(({ event, look, print }) => (
          <Smaller key={event.id} width={poster} height={poster * TOP}>
            <Poster event={event} print={print} accent={look.accent} sky={look.sky[1]} width={PHONE} />
          </Smaller>
        ))}
        {wall.map(({ event, look, print: { inks } }, i) => {
          const legend = guests[i % guests.length]!;
          return (
            <Smaller key={event.id} width={gate}>
              <View style={styles.paper}>
                <Gate
                  poster={walked(event, legend, i % 2 === 1)}
                  legend={legend}
                  width={PHONE}
                  inks={inks}
                  accent={look.accent}
                  colour={colourOf(look.accent, inks)}
                  sky={look.sky[1]}
                />
              </View>
            </Smaller>
          );
        })}
        {wall.slice(0, 3).map(({ event, print: { inks } }) => (
          <Smaller key={event.id} width={Math.max(gate, part(3))}>
            <View style={styles.paper}>
              <Guests ids={guests.slice(0, 3)} width={PHONE - 2 * SPACE.normal} inks={inks} />
              {TICKETS.map((width) => (
                <View key={width} style={{ width }}>
                  <Ticket icon="thread" text="More thread these days" width={width} inks={inks} />
                </View>
              ))}
            </View>
          </Smaller>
        ))}
      </ScrollView>
    </View>
  );
}

/** The path of a festival before its first task, or behind its last one: then the gate is open. */
function walked(event: EventDef, legend: SpeciesId, whole: boolean): PosterOf {
  const tasks = event.quests.slice(-1).map((quest) => ({
    quest: { ...quest, rewards: [{ type: 'meet' as const, speciesId: legend }] },
    state: { id: quest.id, objective: quest.objective, progress: 1, claimed: whole },
    have: 1,
    need: 1,
    status: whole ? ('collected' as const) : ('open' as const),
  }));
  return { event, run: event.id, tasks, legend };
}

function Smaller({ width, height, children }: { width: number; height?: number; children: React.ReactNode }) {
  const [long, setLong] = useState(0);
  const scale = width / PHONE;
  return (
    <View style={[styles.cut, { width, height: height ?? long * scale }]}>
      <View
        style={[styles.whole, { transform: [{ scale }] }]}
        onLayout={({ nativeEvent }) => setLong(nativeEvent.layout.height)}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: '#5b4a3c' },
  content: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: GAP, paddingBottom: SPACE.huge },
  cut: { overflow: 'hidden', borderRadius: 3 },
  whole: { position: 'absolute', left: 0, top: 0, width: PHONE, transformOrigin: 'top left' },
  paper: { alignItems: 'center', gap: SPACE.normal, paddingVertical: SPACE.normal, backgroundColor: PAPER },
  back: { width: '100%' },
});
