import type { EventDef } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '../../fx/index.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  both,
  IconButton,
  iconOr,
  mix,
  READING_WIDTH,
  realmColours,
  Scroller,
  SoftEdges,
  SPACE,
  ThemeProvider,
  TOUCH,
  TOUCH_BIG,
  useEdges,
  useGuide,
  useRoom,
  useSamePlace,
  useSize,
  useText,
} from '../../ui/index.ts';
import { useNotesBelow } from '../../ui/shell/toasts.ts';
import { NextStep } from './NextStep.tsx';
import { CARD, GATE_PLACE, Poster } from './Poster.tsx';
import type { Poster as PosterOf } from './poster.ts';
import { allCollected, cardOf, coloursOf, postersOf, presentsOf, stepOf } from './poster.ts';
import { printFor } from './prints/index.ts';
import { Unrolled } from './Unrolled.tsx';
import { useCollecting } from './use-collecting.ts';
import { useWelcome } from './use-welcome.ts';
import { Wall } from './Wall.tsx';

/** Way back and other festivals, below the HUD. */
const HEADER = TOUCH + SPACE.medium;
/** Wide enough for a picture that can be looked at together. */
const WIDEST = 700;
/** So far to both sides goes the shadow of the sheet. It runs out softly together with the paper. */
const SHADE = 20;
const WALK = { do: 'walk' } as const;

export interface PosterOnWallProps {
  event: EventDef;
  /** Without it the festival has not begun yet. */
  poster?: PosterOf;
  /** All posters of today, when there is more than one. */
  several: readonly PosterOf[];
  onTurn: (id: string) => void;
}

/** One poster on its wall: the way back above it, the next step below it, and between them it can be pulled up and down. */
export function PosterOnWall({ event, poster, several, onTurn }: PosterOnWallProps) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = useRoom();
  const realm = useGame((g) => g.content.realmById.get(g.player.realm) ?? g.content.realms[0]!).theme;
  const look = useMemo(() => coloursOf(event, realm), [event, realm]);
  const theme = useMemo(() => realmColours(look), [look]);
  const print = useMemo(() => printFor(event, look), [event, look]);
  const { inks } = print;
  const running = !!poster;
  // the figures of a festival arrive days before it. Whoever opens the app for the first time today would wait for them
  useEffect(() => {
    if (running && services.assets.pack(event.id).state === 'missing')
      services.assets.ensure(event.id).catch(() => undefined);
  }, [running, event.id]);

  const guide = useGuide();
  const { show } = guide;
  const { above, below, scrolls } = useEdges();
  const same = useSamePlace((y) => guide.list.current?.scrollTo({ y, animated: false }));
  /** Whoever has touched a task wants to see it, until a present changes the path. */
  const [wish, setWish] = useState<string | null>(null);
  const collecting = useCollecting(() => void show(eyesOn(event.id)));
  const { collected } = collecting;
  const open = collected ?? wish;
  const chosen = poster ? (poster.tasks.find(({ quest }) => quest.id === open) ?? cardOf(poster)) : null;
  const step = poster ? stepOf(poster, chosen?.quest.id) : WALK;
  const collect = (id: string): void => {
    setWish(null);
    collecting.collect(id);
    void show(CARD);
  };
  const choose = (id: string): void => {
    setWish(id);
    void show(CARD);
  };
  const { arrived, rolled, onUnrolled, party, onPartyOver } = useWelcome({
    event,
    poster,
    waits: step.do === 'collect',
    onWaits: () => void show(CARD),
  });

  const top = insets.top + room.top + HEADER;
  useNotesBelow(room.top + HEADER);
  const bottom = (room.bottom || insets.bottom) + SPACE.normal;
  const [{ height: foot }, footView] = useSize();
  const footer = foot || bottom + TOUCH_BIG;
  const sheet = Math.min(width - 2 * (width < 360 ? 6 : 10), WIDEST);
  const sides = (width - sheet) / 2;
  const beside = Math.max(0, sides - SHADE);
  const skyAt = (y: number): string => mix(look.sky[0], look.sky[1], y / height);
  const paper = useMemo(() => [inks.key, inks.second, inks.third, look.accent, look.sky[1]], [inks, look]);

  return (
    <ThemeProvider realm={theme}>
      <Wall sky={look.sky} inks={inks}>
        <View style={[styles.header, { top: insets.top + room.top + SPACE.tiny }]} pointerEvents="box-none">
          <IconButton
            icon="sign-back"
            label={t('common.button.back')}
            feeling="back"
            onPress={() => nav.back()}
            testID="back"
          />
          <View style={styles.several} pointerEvents="box-none">
            {several.map((one) => {
              const { id, name, theme: made } = one.event;
              const held = id === event.id;
              const presents = presentsOf(one);
              return (
                <IconButton
                  key={id}
                  icon={iconOr(made.icon, 'sun')}
                  label={name}
                  held={held}
                  {...(held ? { colour: look.accent } : presents ? { badge: presents } : {})}
                  onPress={() => onTurn(id)}
                  testID={`turn-${id}`}
                />
              );
            })}
          </View>
        </View>
        <View ref={guide.window} collapsable={false} style={[styles.window, { marginTop: top }]}>
          <Scroller
            ref={guide.list}
            {...both(scrolls, same)}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.content, { paddingHorizontal: sides }]}
            testID="poster"
          >
            <View ref={guide.content} collapsable={false}>
              <Unrolled rolled={rolled} window={arrived ? height - top - footer : 0} onOpen={onUnrolled}>
                <Poster
                  event={event}
                  print={print}
                  accent={look.accent}
                  sky={look.sky[1]}
                  width={sheet}
                  {...(poster ? { poster } : {})}
                  chosen={chosen}
                  busy={collected !== null}
                  onChoose={choose}
                  onCollect={collect}
                  place={guide.card}
                />
              </Unrolled>
            </View>
          </Scroller>
          <View style={styles.edges} testID="edges">
            <SoftEdges above={above} inset={beside} paper={skyAt(top)} />
            <SoftEdges below={below} inset={beside} paper={skyAt(height - footer)} />
          </View>
        </View>
        <View {...footView} style={[styles.footer, { paddingBottom: bottom }]}>
          <NextStep step={step} busy={collected !== null} onCollect={collect} />
        </View>
        {party ? <Confetti tints={paper} onDone={onPartyOver} /> : null}
      </Wall>
    </ThemeProvider>
  );
}

/** What wants to be seen by itself after a present: the next one, or the open gate. In a timer the state of the last drawing is too old. */
function eyesOn(id: string): string | undefined {
  const { player, content } = useGame.getState();
  const poster = postersOf(player, content).now.find(({ event }) => event.id === id);
  if (!poster) return undefined;
  if (stepOf(poster).do === 'collect') return CARD;
  return allCollected(poster) ? (poster.legend ? GATE_PLACE : CARD) : undefined;
}

const styles = StyleSheet.create({
  window: { flex: 1 },
  // a phone rounds where something begins and how high it is apart from each other. What ends together with its window can end one row of
  // pixels too early then, and a bright line of paper lies above the button
  edges: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -1, pointerEvents: 'none' },
  content: { paddingTop: SPACE.small, paddingBottom: SPACE.large },
  footer: {
    width: '100%',
    maxWidth: READING_WIDTH + 2 * SPACE.normal,
    alignSelf: 'center',
    paddingHorizontal: SPACE.normal,
    paddingTop: SPACE.small,
  },
  // first for whoever listens, and in front of everything
  header: {
    position: 'absolute',
    zIndex: 1,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.medium,
  },
  several: { flexDirection: 'row', gap: SPACE.small },
});
