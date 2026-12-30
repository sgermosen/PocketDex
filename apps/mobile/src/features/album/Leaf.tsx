import type { GameContent } from '@game/core';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { PageShine } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import {
  alpha,
  colours,
  Drawn,
  Icon,
  iconOr,
  mix,
  ROUND,
  SHADOW,
  SPACE,
  seam,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Group, Side, Sticker } from './book.ts';
import { gridFor, STICKER } from './book.ts';
import { coveredGlobe } from './little-globe.ts';
import { lettersFor, NAME, NAME_GROWS, StickerPlace } from './StickerPlace.tsx';

/** One after the other, quick enough for eight of them. */
const NEXT_MS = 90;
/** The hand comes down before the first one sits. */
const FIRST_MS = 160;

export interface LeafProps {
  side: Side;
  content: GameContent;
  /** On top and lying still: now new friends press themselves in. */
  open: boolean;
  /** Whether that has happened already during this visit. Asked once, when the leaf is made. */
  wasSeen: () => boolean;
  onSeen: () => void;
  labelOf: (sticker: Sticker) => string;
  onOpen: (id: string) => void;
  /** With the Keeper Pass the seam is golden. Nobody else hears about it. */
  golden: boolean;
  /** The smallest phones: everything a little closer. */
  tight: boolean;
}

/** One page: eight places for stickers, or a globe that is still asleep. It never scrolls. */
export const Leaf = memo(function Leaf({
  side: { chapter, leaf },
  content,
  open,
  wasSeen,
  onSeen,
  labelOf,
  onOpen,
  golden,
  tight,
}: LeafProps) {
  const t = useText();
  const [news] = useState(() => {
    if (wasSeen()) return [];
    return leaf?.groups.flatMap(({ stickers }) => stickers.filter(({ fresh }) => fresh)).map((s) => s.species.id) ?? [];
  });
  const [shine, setShine] = useState(0);
  const told = useRef(onSeen);
  told.current = onSeen;
  const pressed = useRef(false);
  useEffect(() => {
    if (!open || !news.length || pressed.current) return;
    pressed.current = true;
    told.current();
    const timers = news.map((_, i) =>
      setTimeout(
        () => {
          services.audio.play('sticker-press');
          services.haptics.play('light');
          if (i === news.length - 1) setShine(1);
        },
        FIRST_MS + i * NEXT_MS,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [open, news]);

  const name = chapter.name ?? t('album.festivals');
  const [box, setBox] = useState({ width: 0, height: 0 });
  const draw = (group: Group, places: number, height: number) => (
    <Stickers
      stickers={group.stickers}
      places={places}
      width={box.width}
      height={height}
      news={news}
      open={open}
      labelOf={labelOf}
      onOpen={onOpen}
    />
  );
  const festivals = leaf?.groups.some(({ festival }) => festival) ?? false;
  const head = tight ? HEAD.tight : HEAD.roomy;
  const half = (box.height - SPACE.small) / 2;

  return (
    <View style={[styles.paper, tight && styles.tightPaper]}>
      <View style={[styles.thread, seam(golden ? colours.honeyDeep : colours.stitch, 5, ROUND.medium)]} />
      {leaf ? (
        <>
          {festivals && tight ? null : (
            <View style={styles.title}>
              <Words kind="heading" lines={1} style={styles.name}>
                {name}
              </Words>
              <View
                style={styles.have}
                accessible
                accessibilityLabel={t('common.progress', { have: chapter.have, need: chapter.all })}
              >
                <Icon name="friends" size={24} />
                <Words kind="label" color="soft" lines={1}>
                  {t('common.progress', { have: chapter.have, need: chapter.all })}
                </Words>
              </View>
            </View>
          )}
          <View
            style={styles.body}
            onLayout={({ nativeEvent: { layout } }) =>
              // a sleeping screen has no size, but its leaf keeps its pattern
              setBox((old) => (layout.width ? { width: layout.width, height: layout.height } : old))
            }
          >
            {box.width
              ? leaf.groups.map((group) =>
                  group.festival ? (
                    <View
                      key={group.festival.id}
                      style={[
                        styles.festival,
                        !tight && {
                          paddingVertical: PANEL,
                          backgroundColor: mix(
                            group.festival.def?.theme.accent ?? colours.honey,
                            colours.paperLight,
                            0.84,
                          ),
                        },
                      ]}
                    >
                      <FestivalHead group={group} tight={tight} height={head} />
                      {draw(group, group.stickers.length, half - head - (tight ? 0 : 2 * PANEL))}
                    </View>
                  ) : (
                    <View key="globe" style={styles.whole}>
                      {draw(group, 8, box.height)}
                    </View>
                  ),
                )
              : null}
          </View>
        </>
      ) : (
        <Asleep side={{ chapter }} content={content} tight={tight} />
      )}
      <PageShine run={shine} delay={120} round={ROUND.medium} />
    </View>
  );
});

interface StickersProps extends Pick<LeafProps, 'open' | 'labelOf' | 'onOpen'> {
  stickers: readonly Sticker[];
  /** For how many the pattern is made: the last leaf of a globe looks like the others. */
  places: number;
  width: number;
  height: number;
  news: readonly string[];
}

function Stickers({ stickers, places, width, height, news, open, labelOf, onOpen }: StickersProps) {
  const { fontScale } = useWindowDimensions();
  const name = Math.ceil(NAME.gap + NAME.line * Math.min(fontScale, NAME_GROWS));
  const { rows, sticker: size } = useMemo(() => gridFor(width, height, name, places), [width, height, name, places]);
  const room = Math.min(width / Math.max(...rows), STICKER.most + SPACE.large);
  const letters = lettersFor(
    stickers.filter(({ look }) => look === 'friend').map(({ species }) => species.name),
    room,
  );
  const firstOf = (row: number): number => rows.slice(0, row).reduce((sum, count) => sum + count, 0);
  return (
    <View style={styles.rows}>
      {rows.map((count, i) => (
        <View key={i} style={styles.row}>
          {stickers.slice(firstOf(i), firstOf(i) + count).map((sticker) => {
            const turn = news.indexOf(sticker.species.id);
            return (
              <View key={sticker.species.id} style={[styles.place, { width: room }]}>
                <StickerPlace
                  species={sticker.species}
                  look={sticker.look}
                  label={labelOf(sticker)}
                  size={size}
                  room={room}
                  letters={letters}
                  waiting={turn >= 0}
                  press={open && turn >= 0 ? FIRST_MS + turn * NEXT_MS : null}
                  onOpen={onOpen}
                />
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Air inside of the coloured patch of a festival. */
const PANEL = 10;
const HEAD = { tight: 36, roomy: 56 } as const;

function FestivalHead({ group: { festival }, tight, height }: { group: Group; tight: boolean; height: number }) {
  const t = useText();
  const def = festival?.def;
  const accent = def?.theme.accent ?? colours.wood;
  const window = def?.window;
  const [from, to] = !window ? [] : 'start' in window ? [window.start, window.end] : [window.from, window.to];
  return (
    <View style={[styles.head, { height: height - SPACE.tiny }]}>
      <View
        style={[
          styles.medal,
          { width: height - 8, height: height - 8, borderRadius: height, backgroundColor: mix(accent, '#ffffff', 0.7) },
          { borderColor: mix(accent, colours.wood, 0.25) },
        ]}
      >
        <Icon name={iconOr(def?.theme.icon, 'star')} size={height - 20} />
      </View>
      <View style={styles.words}>
        <Words kind={tight ? 'label' : 'strong'} lines={1} accessibilityRole="header">
          {def?.name ?? t('album.someFestival')}
        </Words>
        {from && to ? (
          <Words kind="label" color="soft" lines={1} style={tight ? styles.low : undefined}>
            {t('album.dates', {
              from: t.date(from, tight ? 'short' : 'long'),
              to: t.date(to, tight ? 'short' : 'long'),
            })}
          </Words>
        ) : null}
      </View>
    </View>
  );
}

/** The globe under its cloth. Nothing to load, nothing to touch, and no lock. */
function Asleep({
  side: { chapter },
  content,
  tight,
}: {
  side: Pick<Side, 'chapter'>;
  content: GameContent;
  tight: boolean;
}) {
  const t = useText();
  const realm = content.realmById.get(chapter.id);
  const drawing = useMemo(() => (realm ? coveredGlobe(realm) : null), [realm]);
  const globe = chapter.name ?? '';
  return (
    <View style={styles.asleep}>
      {drawing ? <Drawn drawing={drawing} size={tight ? 112 : 176} /> : null}
      <Words kind="heading" align="center" style={styles.sleeping}>
        {chapter.waitsFor
          ? t('album.asleep.text', { globe, before: chapter.waitsFor })
          : t('album.asleep.alone', { globe })}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    ...StyleSheet.absoluteFill,
    paddingVertical: SPACE.medium + 2,
    paddingHorizontal: SPACE.medium,
    borderRadius: ROUND.medium,
    backgroundColor: colours.paperLight,
    // the light falls onto the middle of the page, the fold lies in the shadow
    backgroundImage: `linear-gradient(90deg, ${alpha(colours.paperEdge, 0.5)}, ${alpha(colours.paperEdge, 0)} 7%, ${alpha(colours.paperEdge, 0)} 95%, ${alpha(colours.paperEdge, 0.35)})`,
    boxShadow: SHADOW.low,
  },
  tightPaper: { paddingVertical: SPACE.small, paddingHorizontal: SPACE.small },
  thread: { opacity: 0.8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, paddingHorizontal: SPACE.small },
  name: { flex: 1 },
  have: { flexDirection: 'row', alignItems: 'center', gap: SPACE.tiny },
  body: { flex: 1, gap: SPACE.small },
  whole: { flex: 1 },
  rows: { flex: 1, justifyContent: 'space-evenly' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  place: { alignItems: 'center' },
  festival: { flex: 1, borderRadius: ROUND.medium },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, paddingHorizontal: SPACE.small },
  medal: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  words: { flex: 1 },
  low: { lineHeight: 17 },
  asleep: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.normal, padding: SPACE.normal },
  sleeping: { maxWidth: 300 },
});
