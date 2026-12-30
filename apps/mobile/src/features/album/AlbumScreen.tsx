import { activeEvents, FESTIVAL_REALM, hasPass } from '@game/core';
import type { Translator } from '@game/i18n';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import type { Screens } from '../../contracts/nav.ts';
import { nav, useArrived, useInFront, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { usePack } from '../../services/use-pack.ts';
import { useGame } from '../../state/index.ts';
import {
  Drawn,
  feel,
  Icon,
  IconButton,
  inSentences,
  mix,
  Page,
  Plate,
  ProgressRibbon,
  ROUND,
  realmColours,
  SHADOW,
  Shelf,
  SPACE,
  ThemeProvider,
  useRoom,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../../ui/index.ts';
import { asleepWords } from './Asleep.tsx';
import type { Chapter, Place, Side, Sticker } from './book.ts';
import { bookOf, openAt, packsOf, placeIn, sidesOf } from './book.ts';
import { clueOf, tellClue } from './clues.ts';
import { Leaf } from './Leaf.tsx';
import { coveredGlobe, littleGlobe } from './little-globe.ts';
import { TurningLeaf } from './TurningLeaf.tsx';
import { useTurning } from './use-turning.ts';

/** When somebody has looked at the new stickers the last time. */
const LOOKED = 'ui:album';
/** Nine beside each other on a tablet. On a phone they are pushed, and the next one looks in. */
const BOOKMARK = { least: 56, most: 64 } as const;
/** Three lines between the arrows of the smallest phone: larger letters would take the room of the stickers. A screen reader says them, too. */
const LOW = { maxFontSizeMultiplier: 1 } as const;
/** Below this height a title above the book would make the stickers smaller than a thumb. */
const TIGHT = 640;

/** The sticker album: nine bookmarks, one page of a real book, and two arrows that do the same as a finger. */
export function AlbumScreen({ params }: { params: Screens['album'] }) {
  const content = useGame((g) => g.content);
  const album = useGame((g) => g.player.album);
  const realms = useGame((g) => g.player.realms);
  // as it was when the album was opened: what is fresh stays fresh until somebody comes back
  const [since] = useState(() => useGame.getState().player.flags[LOOKED] ?? 0);
  const book = useMemo(() => bookOf({ album, realms }, content, since), [album, realms, content, since]);
  const sides = useMemo(() => sidesOf(book), [book]);
  const place = useRef<Place | null>(null);
  const seen = useRef(new Set<string>());
  // a globe has woken up meanwhile, on another phone of the family: its closed page has become five, and the book is bound again
  return (
    <Bound
      key={sides.length}
      book={book}
      sides={sides}
      first={placeIn(sides, place.current) ?? openAt(sides, params?.realm ?? realmNow(), !!params?.realm)}
      place={place}
      seen={seen}
    />
  );
}
const realmNow = (): string => useGame.getState().player.realm;

interface BoundProps {
  book: readonly Chapter[];
  sides: readonly Side[];
  first: number;
  /** The page that is open, by its chapter. */
  place: React.RefObject<Place | null>;
  /** Pages on which new friends have pressed themselves in during this visit. */
  seen: React.RefObject<Set<string>>;
}

function Bound({ book, sides, first, place, seen }: BoundProps) {
  const content = useGame((g) => g.content);
  const { width } = useWindowDimensions();
  const turning = useTurning(first, sides.length, Math.min(width, 560));
  const { chapter, number } = sides[turning.aim] ?? sides[0]!;
  useEffect(() => {
    place.current = { id: chapter.id, number };
  }, [place, chapter.id, number]);
  const realm = content.realmById.get(chapter.id);
  const theme = useMemo(() => realmColours(realm?.theme ?? FESTIVE), [realm]);
  useMusic('album');
  return (
    <ThemeProvider realm={theme}>
      <Book book={book} sides={sides} chapter={chapter} turning={turning} seen={seen} />
    </ThemeProvider>
  );
}
/** The festivals belong to no globe: warm like a lantern. */
const FESTIVE = { accent: '#ffbf3a', sky: ['#4d5aa8', '#ffc58f'], ground: '#e9b98a' } satisfies Parameters<
  typeof realmColours
>[0];

interface BookProps extends Pick<BoundProps, 'book' | 'sides' | 'seen'> {
  chapter: Chapter;
  turning: ReturnType<typeof useTurning>;
}

function Book({ book, sides, chapter, turning, seen }: BookProps) {
  const t = useText();
  const { heading } = useRoom();
  const { accent } = useTheme();
  const { height } = useWindowDimensions();
  const content = useGame((g) => g.content);
  const golden = useGame((g) => hasPass(g.player));
  const tight = height < TIGHT;
  const arrived = useArrived();
  const inFront = useInFront();
  const { at, next, aim, turn, turnTo, turnBy, drag, isTurning } = turning;
  const side = sides[aim] ?? sides[0]!;

  const onSeen = (page: string): void => {
    seen.current.add(page);
    useGame.getState().run({ type: 'flag', key: LOOKED, value: services.clock.now() });
  };

  // who cannot see the page hears which one it is, but not the first one: there the title is read
  const words = side.leaf
    ? `${side.chapter.name ?? t('album.festivals')}. ${pageWords(side, t)}`
    : asleepWords(side.chapter, t);
  const told = useRef(words);
  useEffect(() => {
    if (told.current !== words) AccessibilityInfo.announceForAccessibility(words);
    told.current = words;
  }, [words]);

  const quiet = useRef(isTurning);
  quiet.current = isTurning;
  const open = useCallback((id: string): void => {
    if (quiet.current()) return;
    feel.open();
    nav.push('species', { id });
  }, []);
  const labelOf = useCallback(
    ({ species, look }: Sticker): string =>
      look === 'friend'
        ? species.name
        : t(`album.sticker.${look}`, { clue: tellClue(clueOf(species, useGame.getState().player, content), t) }),
    [content, t],
  );

  const friends = book.reduce((sum, one) => sum + one.have, 0);
  const howMany = friends ? t('album.friends', { count: friends }) : t('album.nobody');
  const count = (
    <Words
      ref={heading}
      // the picture of a book says to the eyes where they are
      accessibilityLabel={inSentences([t('shell.tabs.album'), howMany])}
      kind={tight ? 'label' : 'heading'}
      align="center"
      // in one line, also on the smallest phone: below it stands the page, and the globe of the tab bar begins there
      lines={1}
      {...(tight ? LOW : {})}
    >
      {howMany}
    </Words>
  );
  const cover = vinyl(mix(accent.face, '#5b3a2a', 0.12));
  const pages = (next === null ? [at] : [next, at]).flatMap((page) => {
    const one = sides[page];
    return one ? [{ page, one }] : [];
  });

  return (
    <Page ground="paper" scroll={false} testID="album">
      <View style={[styles.screen, tight && styles.close]}>
        {tight ? null : count}
        <Shelf
          items={book}
          keyOf={(one) => one.id}
          chosen={chapter.id}
          plate={BOOKMARK}
          role="tablist"
          label={t('album.bookmarks')}
          testID="bookmarks"
          draw={(one) => (
            <Bookmark
              chapter={one}
              chosen={one.id === chapter.id}
              onPress={() => turnTo(sides.findIndex((s) => s.chapter.id === one.id))}
            />
          )}
        />
        <GestureDetector gesture={drag}>
          <View style={styles.book} testID="book">
            <View
              style={[
                styles.cover,
                { backgroundColor: cover.face, borderColor: cover.rim },
                { boxShadow: `${SHADOW.toy}, inset 0px 3px 0px ${cover.light}, inset 0px -4px 0px ${cover.shade}` },
              ]}
            />
            <View style={[styles.stack, styles.lower]} />
            <View style={styles.stack} />
            <View style={styles.leaves}>
              {pages.map(({ page, one }) => (
                <TurningLeaf
                  key={page}
                  page={page}
                  turn={turn}
                  beneath={page !== at}
                  moves={next !== null}
                  below={page === at ? next : null}
                  // two festivals need every bit of a small page
                  fold={!tight ? 34 : one.chapter.id === FESTIVAL_REALM ? 13 : 20}
                  corners={{ back: page > 0, next: page < sides.length - 1 }}
                >
                  <Leaf
                    side={one}
                    content={content}
                    open={page === at && next === null && arrived && inFront}
                    wasSeen={() => seen.current.has(keyOf(one))}
                    onSeen={() => onSeen(keyOf(one))}
                    labelOf={labelOf}
                    onOpen={open}
                    golden={golden}
                    tight={tight}
                  />
                </TurningLeaf>
              ))}
            </View>
          </View>
        </GestureDetector>
        <View style={styles.foot}>
          <IconButton
            icon="sign-back"
            label={t('album.turn.back')}
            disabled={aim === 0}
            feeling={null}
            onPress={() => turnBy(-1)}
            testID="page-back"
          />
          <View style={styles.middle}>
            <Below side={side} count={tight ? count : null} />
          </View>
          <IconButton
            icon="sign-next"
            label={t('album.turn.next')}
            disabled={aim === sides.length - 1}
            feeling={null}
            onPress={() => turnBy(1)}
            testID="page-next"
          />
        </View>
      </View>
    </Page>
  );
}

function Bookmark({ chapter, chosen, onPress }: { chapter: Chapter; chosen: boolean; onPress: () => void }) {
  const t = useText();
  const realm = useGame((g) => g.content.realmById.get(chapter.id));
  const drawing = useMemo(
    () => (realm ? (chapter.readable ? littleGlobe(realm) : coveredGlobe(realm)) : null),
    [realm, chapter.readable],
  );
  const name = chapter.name ?? t('album.festivals');
  return (
    <Plate
      role="tab"
      label={chapter.readable ? name : t('album.asleep.label', { globe: name })}
      selected={chosen}
      feeling={null}
      onPress={onPress}
      testID={`bookmark-${chapter.id}`}
    >
      {drawing ? <Drawn drawing={drawing} size={46} /> : <Icon name="star" size={42} />}
    </Plate>
  );
}

/** Which page this is, and on a small phone also how many friends there are. While its colours are on their way, a ribbon; without a network one quiet line. */
function Below({ side, count }: { side: Side; count: React.ReactNode }) {
  const { chapter, leaf } = side;
  const t = useText();
  const content = useGame((g) => g.content);
  const wanted = useMemo(() => {
    const running = activeEvents(content, { now: services.clock.now(), tz: services.clock.tz() });
    return packsOf(
      chapter,
      running.map((event) => event.id),
    );
  }, [chapter, content]);
  const [late, setLate] = useState<readonly string[]>([]);
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const id of wanted) {
      if (asked.current.has(id) || services.assets.pack(id).state === 'ready') continue;
      asked.current.add(id);
      services.assets.ensure(id).catch(() => setLate((all) => [...all, id]));
    }
  }, [wanted]);

  // a leaf shows one globe or two festivals
  const here = (
    chapter.id === FESTIVAL_REALM ? (leaf?.groups.map(({ festival }) => festival?.id ?? '') ?? []) : [chapter.id]
  ).filter((id) => wanted.includes(id));
  const shares = [usePack(here[0] ?? 'core'), usePack(here[1] ?? 'core')];
  const coming = shares.filter((share) => share >= 0 && share < 1);
  const asleep = here.some((id, i) => shares[i] === -1 && late.includes(id));

  if (!leaf) return count;
  if (asleep)
    return (
      <View style={styles.postman} testID="postman">
        {count ? null : <Icon name="postman" size={36} />}
        <Words
          kind="label"
          color="soft"
          align={count ? 'center' : 'left'}
          style={styles.line}
          accessibilityLiveRegion="polite"
        >
          {t('album.postman')}
        </Words>
      </View>
    );
  return (
    <>
      {count}
      <Words kind="label" color="soft" align="center" lines={1} {...(count ? LOW : {})}>
        {pageWords(side, t)}
      </Words>
      {coming.length ? <ProgressRibbon value={Math.min(...coming)} label={t('album.loading')} height={14} /> : null}
    </>
  );
}

const keyOf = ({ chapter, number }: Side): string => `${chapter.id}:${number}`;
const pageWords = ({ chapter, number }: Side, t: Translator): string =>
  t('album.page', { page: number + 1, pages: chapter.leaves.length });

/** How far the cover looks out around the pages. */
const COVER = 7;

const styles = StyleSheet.create({
  screen: { flex: 1, gap: SPACE.small },
  // as wide as the smallest phone allows
  close: { marginHorizontal: -SPACE.small, marginBottom: -SPACE.small, gap: SPACE.tiny },
  book: { flex: 1 },
  cover: { ...StyleSheet.absoluteFill, borderRadius: ROUND.medium + 4, borderWidth: 2 },
  /** The pages that are still to come, one edge below the other. */
  stack: {
    position: 'absolute',
    top: COVER + 1,
    bottom: COVER - 1,
    left: COVER,
    right: COVER - 2,
    borderRadius: ROUND.medium,
    backgroundColor: '#f3e2bd',
    borderWidth: 1,
    borderColor: '#d9bd86',
  },
  lower: { bottom: COVER - 3, right: COVER - 4 },
  leaves: { position: 'absolute', top: COVER, bottom: COVER + 1, left: COVER, right: COVER },
  foot: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  middle: { flex: 1, gap: SPACE.tiny, justifyContent: 'center' },
  postman: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  line: { flexShrink: 1 },
});
