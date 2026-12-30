import type { ElementId, Species } from '@game/core';
import { BALANCE, softSpotsOf } from '@game/core';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import {
  Button,
  Card,
  colours,
  ElementBadge,
  feel,
  Icon,
  IconButton,
  LongList,
  mix,
  Page,
  Plate,
  Portrait,
  READING_WIDTH,
  SHADOW,
  SPACE,
  Speaker,
  Tag,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { LOW } from './measures.ts';
import type { Friend } from './people.ts';
import { SIGN } from './people.ts';
import type { Fit } from './solo.ts';

export interface TeamTableProps {
  title: string;
  guests: readonly Species[];
  /** Everybody who could come along, whoever fits best first. */
  friends: ReadonlyArray<Friend & { fit: Fit }>;
  /** Uids of those who sit on the chairs, in the order of the match. */
  chosen: readonly string[];
  /** What Wick says about them. null = nobody has asked him yet. */
  advice: string | null;
  onToggle(uid: string): void;
  onAdvice(): void;
  onBack(): void;
  /** The one big step, or what has to happen before it. */
  footer: React.ReactNode;
}

const CHAIRS = Array.from({ length: BALANCE.creature.teamSize }, (_, i) => i);
/** So wide a friend wants to be in the row of all friends. */
const PLATE = 104;
const GAP = SPACE.small;

/** Who comes along? The guests with what they need, three chairs, and below them all friends. */
export function TeamTable({
  title,
  guests,
  friends,
  chosen,
  advice,
  onToggle,
  onAdvice,
  onBack,
  footer,
}: TeamTableProps) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2;
  const columns = Math.max(3, Math.floor((room + GAP) / (PLATE + GAP)));
  const plate = Math.floor((room - GAP * (columns - 1)) / columns);
  return (
    <Page title={title} onBack={onBack} scroll={false} footer={footer} testID="match-team">
      <LongList
        numColumns={columns}
        data={friends}
        extraData={chosen}
        keyExtractor={({ uid }) => uid}
        columnWrapperStyle={styles.columns}
        ListHeaderComponent={
          <View style={[styles.above, height < LOW && styles.lowAbove]}>
            <Guests guests={guests} />
            <Chairs friends={friends} chosen={chosen} advice={advice} onToggle={onToggle} onAdvice={onAdvice} />
            <View style={styles.heading}>
              <Tag label={t('match.team.friends')} icon="team" />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <FriendPlate
            friend={item}
            width={plate}
            sits={chosen.includes(item.uid)}
            onPress={() => onToggle(item.uid)}
          />
        )}
      />
    </Page>
  );
}

/** One of them is looked at: below stands what it needs, and why. */
function Guests({ guests }: { guests: readonly Species[] }) {
  const t = useText();
  const { realm } = useTheme();
  // a low phone needs the room for the chairs: there the sentences wait for a touch
  const { height } = useWindowDimensions();
  const low = height < LOW;
  const [touched, setAt] = useState<number | null>(null);
  const at = touched ?? (low ? null : 0);
  const guest = at === null ? null : (guests[at] ?? null);
  const word = (element: ElementId): string => t(`common.element.${element}`);
  const size = low ? 44 : guests.length > 3 ? 54 : 66;
  return (
    <Card look="felt" colour={realm.sky[0]} style={[styles.guests, low && styles.lowGuests]}>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('match.team.guests')}>
        {guests.map((one, i) => {
          const [a, b] = softSpotsOf(one.element);
          const on = i === at;
          return (
            <Pressable
              key={i}
              onPress={() => {
                feel.tap();
                setAt(low && on ? null : i);
              }}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={t('match.team.needs', { name: one.name, first: word(a), second: word(b) })}
              style={[styles.guest, on && styles.looked]}
              testID={`match-guest-${i}`}
            >
              <Portrait species={one} size={size} />
              <Words kind="label" lines={1} align="center" maxFontSizeMultiplier={1.15} style={styles.guestName}>
                {one.name}
              </Words>
              <View style={styles.badges}>
                <ElementBadge element={a} size={30} label={word(a)} />
                <ElementBadge element={b} size={30} label={word(b)} />
              </View>
            </Pressable>
          );
        })}
      </View>
      {guest ? (
        <Animated.View key={guest.id} entering={FadeIn.duration(200)} style={styles.why}>
          {softSpotsOf(guest.element).map((element, i) => (
            <View key={element} style={styles.because}>
              <ElementBadge element={element} size={24} label={word(element)} />
              <Words kind="label" style={styles.words}>
                {t(`common.because.${guest.element}.${i === 0 ? 'first' : 'second'}`)}
              </Words>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </Card>
  );
}

function Chairs({
  friends,
  chosen,
  advice,
  onToggle,
  onAdvice,
}: Pick<TeamTableProps, 'friends' | 'chosen' | 'advice' | 'onToggle' | 'onAdvice'>) {
  const t = useText();
  // on a low phone Wick stands beside the question: his long button would push the friends below the edge
  const low = useWindowDimensions().height < LOW;
  // everybody moves up into an empty chair, and the second touch of a quick finger would send the next one away as well
  const [moving, setMoving] = useState<number | null>(null);
  useEffect(() => {
    if (moving === null) return;
    const timer = setTimeout(() => setMoving(null), MOVES_UP_MS);
    return () => clearTimeout(timer);
  }, [moving]);
  const stand = (chair: number, uid: string): void => {
    setMoving(chair);
    onToggle(uid);
  };
  return (
    <Card style={[styles.table, low && styles.lowTable]}>
      {advice ? (
        <Speaker who="wick" face="happy" text={advice} size={low ? 42 : 52} />
      ) : low ? (
        <View style={styles.question}>
          <View style={styles.words}>
            <Words kind="heading">{t('match.team.ask')}</Words>
          </View>
          <IconButton icon="wick" label={t('match.team.advice')} onPress={onAdvice} testID="match-advice" />
        </View>
      ) : (
        <Words kind="heading" align="center">
          {t('match.team.ask')}
        </Words>
      )}
      <View style={styles.chairs}>
        {CHAIRS.map((chair) => {
          const friend = friends.find(({ uid }) => uid === chosen[chair]);
          return <Chair key={chair} friend={friend} rests={moving === chair} onPress={(uid) => stand(chair, uid)} />;
        })}
      </View>
      {advice || low ? null : (
        <Button
          label={t('match.team.advice')}
          icon="wick"
          kind="secondary"
          onPress={onAdvice}
          style={styles.wick}
          testID="match-advice"
        />
      )}
    </Card>
  );
}

const MOVES_UP_MS = 400;
const SEAT = 72;
/** A cushion. Whoever sits on it gets up when it is touched. */
function Chair({
  friend,
  rests,
  onPress,
}: {
  friend: (Friend & { fit: Fit }) | undefined;
  /** Somebody has just come to sit here, and does not hear a touch yet. */
  rests: boolean;
  onPress(uid: string): void;
}) {
  const t = useText();
  const { accent, calm } = useTheme();
  return (
    <Pressable
      disabled={!friend || rests}
      onPress={() => {
        if (!friend) return;
        feel.off();
        onPress(friend.uid);
      }}
      accessibilityRole={friend ? 'button' : 'image'}
      accessibilityLabel={friend ? t('match.team.seat', { name: friend.name }) : t('match.team.free')}
      style={styles.chair}
      testID={friend ? `match-seat-${friend.species.id}` : 'match-seat-free'}
    >
      <View style={[styles.cushion, { backgroundColor: accent.face, borderColor: accent.rim }]}>
        <View style={[styles.crease, { borderColor: accent.light }]} />
      </View>
      <View style={styles.seat}>
        {friend ? (
          <Animated.View
            key={friend.uid}
            entering={calm ? FadeIn.duration(180) : ZoomIn.springify().damping(13).stiffness(260)}
          >
            <Portrait species={friend.species} size={SEAT} prismatic={friend.prismatic} />
            <Sign fit={friend.fit} />
          </Animated.View>
        ) : (
          <View style={styles.free}>
            <Icon name="sign-plus" size={24} color={colours.inkFaint} />
          </View>
        )}
      </View>
      <Words kind="label" lines={1} align="center" maxFontSizeMultiplier={1.15} style={styles.chairName}>
        {friend?.name ?? ' '}
      </Words>
    </Pressable>
  );
}

function FriendPlate({
  friend,
  width,
  sits,
  onPress,
}: {
  friend: Friend & { fit: Fit };
  width: number;
  sits: boolean;
  onPress(): void;
}) {
  const t = useText();
  const { name, level, species, fit } = friend;
  const said = t('match.team.friend', { name, level, element: t(`common.element.${species.element}`) });
  return (
    <Plate
      label={fit === 'plain' ? said : `${said}. ${t(`match.team.${fit}`)}`}
      role="checkbox"
      selected={sits}
      tick={sits}
      feeling={sits ? 'off' : 'on'}
      onPress={onPress}
      style={[styles.plate, { width }]}
      testID={`match-choose-${species.id}`}
    >
      <View>
        <Portrait species={species} size={62} prismatic={friend.prismatic} element />
        <Sign fit={fit} />
      </View>
      <Words
        kind="label"
        lines={1}
        align="center"
        maxFontSizeMultiplier={1.15}
        style={{ maxWidth: width - SPACE.small }}
      >
        {name}
      </Words>
      <Words kind="label" color="soft" lines={1} align="center" maxFontSizeMultiplier={1.15}>
        {t('common.word.level', { level })}
      </Words>
    </Plate>
  );
}

function Sign({ fit }: { fit: Fit }) {
  const sign = SIGN[fit];
  if (!sign) return null;
  return (
    <View style={styles.sign} aria-hidden>
      <Icon name={sign} size={22} />
    </View>
  );
}

const styles = StyleSheet.create({
  above: { gap: SPACE.medium },
  lowAbove: { gap: SPACE.small },
  columns: { gap: GAP, justifyContent: 'flex-start' },
  heading: { alignItems: 'center', marginBottom: SPACE.tiny },
  guests: { gap: SPACE.small, padding: SPACE.medium },
  lowGuests: { padding: SPACE.small },
  row: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.tiny },
  guest: {
    flexGrow: 1,
    flexBasis: 0,
    maxWidth: 150,
    alignItems: 'center',
    gap: 2,
    paddingVertical: SPACE.small,
    paddingHorizontal: 2,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  looked: { backgroundColor: colours.paperLight, borderColor: colours.paperEdge, boxShadow: SHADOW.low },
  guestName: { maxWidth: '100%' },
  badges: { flexDirection: 'row', gap: SPACE.tiny },
  why: { gap: SPACE.tiny, paddingHorizontal: SPACE.small },
  because: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  words: { flex: 1 },
  table: { gap: SPACE.small, paddingVertical: SPACE.medium },
  lowTable: { paddingVertical: SPACE.small },
  question: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  chairs: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.tiny },
  chair: { flexGrow: 1, flexBasis: 0, maxWidth: 140, alignItems: 'center' },
  seat: { height: SEAT, justifyContent: 'center' },
  free: {
    width: SEAT - 14,
    height: SEAT - 14,
    borderRadius: SEAT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: colours.stitch,
    backgroundColor: mix(colours.paperLight, colours.paperDeep, 0.3),
  },
  cushion: {
    position: 'absolute',
    top: SEAT - 24,
    width: '92%',
    maxWidth: SEAT + 14,
    height: 32,
    borderRadius: 18,
    borderWidth: 2,
    boxShadow: SHADOW.toy,
  },
  crease: {
    position: 'absolute',
    left: 9,
    right: 9,
    bottom: 5,
    borderBottomWidth: 2,
    borderStyle: 'dashed',
    opacity: 0.8,
  },
  chairName: { marginTop: 11, maxWidth: '100%' },
  wick: { alignSelf: 'center' },
  plate: { flexGrow: 0, paddingTop: SPACE.small, paddingBottom: SPACE.tiny + 2, gap: 1 },
  sign: {
    position: 'absolute',
    right: -8,
    top: -4,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
});
