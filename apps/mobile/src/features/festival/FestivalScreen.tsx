import type { EventDef } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playFx } from '../../fx/index.ts';
import { nav, useArrived, useMusic } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  colours,
  Icon,
  IconButton,
  iconOr,
  inSentences,
  mix,
  READING_WIDTH,
  realmColours,
  SoftEdges,
  SPACE,
  say,
  ThemeProvider,
  TOUCH,
  TOUCH_BIG,
  useCoversStage,
  useEdges,
  useGuide,
  useRoom,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { useNotesBelow } from '../../ui/shell/toasts.ts';
import { CARD, GATE_PLACE, Poster } from './Poster.tsx';
import type { Poster as PosterOf } from './poster.ts';
import { allFetched, cardOf, coloursOf, postersOf, seenOf, stepOf } from './poster.ts';
import { printFor } from './prints/index.ts';
import { Unrolled } from './Unrolled.tsx';
import { useFetching } from './use-fetching.ts';
import { Wall } from './Wall.tsx';

/** The screen stands still, now the eye can be led. */
const ARRIVED_MS = 450;
/** Way back and other festivals, below the HUD. */
const HEADER = TOUCH + SPACE.medium;
/** Wide enough for a picture that can be looked at together. */
const WIDEST = 700;

/** The poster of the festival that is on. Between two festivals it is that of the next one. */
export function FestivalScreen() {
  const day = useGame((g) => g.player.day);
  const quests = useGame((g) => g.player.quests);
  const profile = useGame((g) => g.player.profile);
  const content = useGame((g) => g.content);
  const music = useGame((g) => g.content.realmById.get(g.player.realm)?.theme.music ?? null) as MusicId | null;
  const { now, next } = useMemo(() => postersOf({ day, quests, profile }, content), [day, quests, profile, content]);
  /** Several at once: the one with a present comes first, and it stays until somebody touches another one. */
  const [front, setFront] = useState(() => now.find((one) => stepOf(one).do === 'fetch')?.event.id);
  const poster = now.find(({ event }) => event.id === front) ?? now[0];
  useMusic(poster ? 'festival' : music);
  useCoversStage();
  const event = poster?.event ?? next;
  if (!event) return null;
  return (
    <Hung
      key={poster?.run ?? event.id}
      event={event}
      {...(poster ? { poster } : {})}
      several={now.length > 1 ? now.map((one) => one.event) : []}
      onTurn={setFront}
    />
  );
}

interface HungProps {
  event: EventDef;
  /** Without it the festival has not begun yet. */
  poster?: PosterOf;
  /** All festivals of today, when there is more than one. */
  several: readonly EventDef[];
  onTurn: (id: string) => void;
}
function Hung({ event, poster, several, onTurn }: HungProps) {
  const t = useText();
  const { calm, language, readAloud } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = useRoom();
  const arrived = useArrived();
  const content = useGame((g) => g.content);
  const realm = useGame((g) => g.content.realmById.get(g.player.realm)?.theme) ?? content.realms[0]!.theme;
  const look = useMemo(() => coloursOf(event, realm), [event, realm]);
  const theme = useMemo(() => realmColours(look), [look]);
  const print = useMemo(() => printFor(event, look), [event, look]);
  const top = insets.top + room.top + HEADER;
  useNotesBelow(room.top + HEADER);

  const guide = useGuide();
  const { show } = guide;
  const { above, below, scrolls } = useEdges();
  /** Whoever has touched a task wants to see it, until a present changes the path. */
  const [wish, setWish] = useState<string | null>(null);
  const { fetched, fetch } = useFetching(() => void show(eyesOn(event.id)));
  const open = fetched ?? wish;
  const chosen = poster ? (poster.tasks.find(({ quest }) => quest.id === open) ?? cardOf(poster)) : null;
  const step = poster ? stepOf(poster, chosen?.quest.id) : WALK;
  const collect = (id: string): void => {
    setWish(null);
    fetch(id);
    void show(CARD);
  };
  const choose = (id: string): void => {
    setWish(id);
    void show(CARD);
  };

  const { key, value } = poster ? seenOf(poster) : NEVER;
  const first = useGame((g) => !!key && g.player.flags[key] !== value);
  const [rolled, setRolled] = useState(first && !calm);
  const hangs = arrived && !rolled;
  const { inks } = print;
  useEffect(() => {
    if (!hangs || !first) return;
    if (!calm) playFx('confetti', { tints: [inks.key, inks.second, inks.third, look.accent, look.sky[1]] });
    useGame.getState().run({ type: 'flag', key, value });
  }, [hangs, first, calm, inks, look, key, value]);

  const greeted = useRef(false);
  useEffect(() => {
    if (!hangs || greeted.current) return;
    const waits = eyesOn(event.id) === CARD;
    const stop = readAloud
      ? say({ text: inSentences([event.name, event.tagline, waits ? t('festival.present') : undefined]), language })
      : undefined;
    const timer = setTimeout(() => {
      greeted.current = true;
      if (waits) void show(CARD);
    }, ARRIVED_MS);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [hangs, event, readAloud, language, show, t]);

  const [footer, setFooter] = useState(room.bottom + TOUCH_BIG + SPACE.normal);
  const margin = width < 360 ? 6 : 10;
  const sheet = Math.min(width - 2 * margin, WIDEST);
  const sides = (width - sheet) / 2;
  const skyAt = (y: number): string => mix(look.sky[0], look.sky[1], y / height);
  const room3 = height - top - footer;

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
            {several.map((one) => (
              <IconButton
                key={one.id}
                icon={iconOr(one.theme.icon, 'sun')}
                label={one.name}
                held={one.id === event.id}
                {...(one.id === event.id ? { colour: look.accent } : {})}
                onPress={() => onTurn(one.id)}
                testID={`turn-${one.id}`}
              />
            ))}
          </View>
        </View>
        <View style={{ height: top }} />
        <View ref={guide.window} collapsable={false} style={styles.window}>
          <ScrollView
            ref={guide.list}
            {...scrolls}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: sides, paddingTop: SPACE.small, paddingBottom: SPACE.large }}
            testID="poster"
          >
            <View ref={guide.content} collapsable={false}>
              <Unrolled rolled={rolled} window={arrived ? room3 : 0} onOpen={() => setRolled(false)}>
                <Poster
                  event={event}
                  print={print}
                  accent={look.accent}
                  sky={look.sky[1]}
                  width={sheet}
                  {...(poster ? { poster } : {})}
                  chosen={chosen}
                  busy={fetched !== null}
                  onChoose={choose}
                  onFetch={collect}
                  place={guide.card}
                />
              </Unrolled>
            </View>
          </ScrollView>
          <SoftEdges above={above} inset={sides} paper={skyAt(top)} />
          <SoftEdges below={below} inset={sides} paper={skyAt(height - footer)} />
        </View>
        <View
          style={[styles.footer, { paddingBottom: room.bottom + SPACE.normal }]}
          onLayout={({ nativeEvent }) => setFooter(Math.ceil(nativeEvent.layout.height))}
        >
          {fetched ? (
            // in the place of the button, and as high: a second touch finds nothing to take by mistake
            <View style={styles.did}>
              <Icon name="sign-check" size={34} color={colours.good} />
              <Words kind="buttonBig" color="good">
                {t('common.button.done')}
              </Words>
            </View>
          ) : step.do === 'fetch' ? (
            <Button
              label={t('quests.collect')}
              hint={content.questById.get(step.id)?.title}
              icon="gift"
              size="big"
              wide
              onPress={() => collect(step.id)}
              testID="collect"
            />
          ) : (
            <Button
              label={t('common.button.letsGo')}
              icon="walk"
              size="big"
              wide
              onPress={() => nav.reset('globe')}
              testID="walk"
            />
          )}
        </View>
      </Wall>
    </ThemeProvider>
  );
}

const WALK = { do: 'walk' } as const;
const NEVER = { key: '', value: 0 } as const;

/** What wants to be seen by itself: a present that waits, or the open gate. In a timer the state of the last drawing is too old. */
function eyesOn(id: string): string | undefined {
  const { player, content } = useGame.getState();
  const poster = postersOf(player, content).now.find(({ event }) => event.id === id);
  if (!poster) return undefined;
  if (stepOf(poster).do === 'fetch') return CARD;
  return allFetched(poster) ? (poster.legend ? GATE_PLACE : CARD) : undefined;
}

const styles = StyleSheet.create({
  window: { flex: 1 },
  footer: {
    width: '100%',
    maxWidth: READING_WIDTH + 2 * SPACE.normal,
    alignSelf: 'center',
    paddingHorizontal: SPACE.normal,
    paddingTop: SPACE.small,
  },
  did: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    minHeight: TOUCH_BIG,
    borderRadius: 28,
    backgroundColor: colours.paper,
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
