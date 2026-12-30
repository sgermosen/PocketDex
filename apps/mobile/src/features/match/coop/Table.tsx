import type { PartyMember } from '@game/core';
import { BALANCE } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import {
  colours,
  Icon,
  KeeperMedallion,
  mix,
  READING_WIDTH,
  SHADOW,
  SPACE,
  seam,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../../../ui/index.ts';
import { LOW } from '../measures.ts';
import type { Sent } from './Bubble.tsx';
import { Bubble } from './Bubble.tsx';
import { CodePictures, EmptyPlates } from './CodePictures.tsx';

export interface TableProps {
  /** Me first. */
  people: readonly PartyMember[];
  me: string | null;
  ready: readonly string[];
  /** null = nobody has laid it yet. */
  code: string | null;
  /** What lies there until then. envelope = somebody has no account yet, and a grown-up can help. plates = it waits for four pictures. */
  waits?: 'envelope' | 'plates';
  emotes: Readonly<Record<string, Sent>>;
}

/** Two at the front and two at the back. Whoever holds this phone sits in front on the left, and the second one opposite. */
const BACK = [2, 1];
const FRONT = [0, 3];
const CUSHIONS = [colours.coral, colours.sky, colours.leaf, colours.berry];

/** A party table from above. The four pictures lie on plates in the middle, and there is always a chair for the next one. */
export function Table({ people, me, ready, code, waits = 'envelope', emotes }: TableProps) {
  const t = useText();
  const { realm } = useTheme();
  const { width, height } = useWindowDimensions();
  const low = height < LOW;
  const wide = Math.min(width - SPACE.normal * 2, READING_WIDTH - SPACE.huge);
  const face = low ? 58 : width > 700 ? 96 : 72;
  const plate = low ? 50 : width > 700 ? 78 : 60;
  const row = (seats: number[]) => (
    <View style={styles.row}>
      {seats.map((seat) => (
        <Seat
          key={people[seat]?.playerId ?? `free-${seat}`}
          one={people[seat]}
          mine={people[seat]?.playerId === me}
          ready={ready.includes(people[seat]?.playerId ?? '')}
          colour={CUSHIONS[seat]!}
          face={face}
          sent={emotes[people[seat]?.playerId ?? '']}
          left={seat === seats[0]}
        />
      ))}
    </View>
  );
  return (
    <View style={[styles.table, { width: wide }]} testID="party-table">
      <View style={[styles.wood, { top: face * 0.42, bottom: face * 0.5 }]} aria-hidden>
        <View style={styles.light} />
        <View style={[styles.cloth, { backgroundColor: mix(realm.accent, colours.paperLight, 0.82) }]}>
          <View style={seam(mix(realm.accent, colours.paperLight, 0.35), 5, 44)} />
        </View>
      </View>
      <View role="list" aria-label={t('together.table.people')}>
        {row(BACK)}
        <View style={{ height: plate + (code || !low ? 34 : 4), justifyContent: 'center' }}>
          {code ? (
            <CodePictures code={code} size={plate} />
          ) : waits === 'plates' ? (
            <EmptyPlates size={plate} />
          ) : (
            <View style={styles.letter}>
              <Icon name="envelope" size={plate * 1.2} />
            </View>
          )}
        </View>
        {row(FRONT)}
      </View>
    </View>
  );
}
export const CHAIRS = BALANCE.match.maxLanes;

function Seat({
  one,
  mine,
  ready,
  colour,
  face,
  sent,
  left,
}: {
  one: PartyMember | undefined;
  mine: boolean;
  ready: boolean;
  colour: string;
  face: number;
  sent: Sent | undefined;
  left: boolean;
}) {
  const t = useText();
  const { calm } = useTheme();
  const name = one ? t.nickname(one.nickname) : '';
  const said = [
    mine ? `${t('together.table.you')}, ${name}` : name,
    one?.host ? t('together.table.host', { name }) : null,
    ready ? t('together.table.ready', { name }) : null,
  ];
  return (
    <View
      style={styles.seat}
      accessible
      role="listitem"
      accessibilityLabel={one ? said.filter(Boolean).join('. ') : t('together.table.free')}
      testID={one ? `seat-${mine ? 'me' : one.playerId}` : 'seat-free'}
    >
      <Cushion size={face} colour={one ? one.avatar.color : colour} free={!one} />
      {one ? (
        <Animated.View
          entering={calm ? FadeIn.duration(200) : ZoomIn.springify().damping(13).stiffness(240)}
          exiting={FadeOut.duration(200)}
          aria-hidden
        >
          <KeeperMedallion avatar={one.avatar} size={face} label={name} />
          {one.host ? (
            <View style={[styles.badge, styles.host]}>
              <Icon name="lantern" size={24} />
            </View>
          ) : null}
          {ready ? (
            <Animated.View
              entering={calm ? FadeIn.duration(150) : ZoomIn.springify().damping(11).stiffness(320)}
              style={[styles.badge, styles.ready]}
            >
              <Icon name="sign-check" size={20} color={colours.paperLight} />
            </Animated.View>
          ) : null}
        </Animated.View>
      ) : (
        <View style={{ height: face }} />
      )}
      <View style={[styles.name, mine && styles.mine, !one && styles.nobody]} aria-hidden>
        <Words kind="label" lines={2} align="center" maxFontSizeMultiplier={1.15}>
          {one ? (mine ? t('together.table.you') : name) : ' '}
        </Words>
      </View>
      <Bubble
        sent={sent}
        size={54}
        style={[
          styles.bubble,
          { top: -30 },
          left ? { left: '50%', marginLeft: face * 0.2 } : { right: '50%', marginRight: face * 0.2 },
        ]}
      />
    </View>
  );
}

/** A round cushion with a button in the middle, a little larger than whoever sits on it. */
function Cushion({ size, colour, free }: { size: number; colour: string; free: boolean }) {
  const felt = vinyl(colour);
  const big = free ? size : size * 1.2;
  return (
    <View
      style={[
        styles.cushion,
        {
          top: (size - big) / 2,
          width: big,
          height: big,
          borderRadius: big * 0.42,
          backgroundColor: felt.face,
          borderColor: felt.rim,
          boxShadow: `inset 0px 3px 0px ${felt.light}, inset 0px -5px 0px ${felt.shade}, ${SHADOW.toy}`,
        },
      ]}
      aria-hidden
    >
      <View style={seam(felt.light, 5, big * 0.42)} />
      {free ? <View style={[styles.button, { backgroundColor: felt.shade, borderColor: felt.rim }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { alignSelf: 'center', paddingTop: SPACE.tiny },
  wood: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: 60,
    borderWidth: 3,
    borderBottomWidth: 11,
    borderColor: colours.woodDeep,
    backgroundColor: colours.wood,
    boxShadow: SHADOW.float,
  },
  light: { ...StyleSheet.absoluteFill, borderRadius: 56, borderWidth: 3, borderColor: colours.woodLight },
  cloth: { position: 'absolute', top: 12, right: 12, bottom: 12, left: 12, borderRadius: 46 },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  seat: { width: '46%', alignItems: 'center' },
  cushion: { position: 'absolute', borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  button: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  name: {
    marginTop: -8,
    maxWidth: '100%',
    paddingHorizontal: SPACE.small,
    paddingVertical: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  mine: { backgroundColor: '#ffe3a3', borderColor: colours.honeyDeep },
  nobody: { opacity: 0 },
  badge: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  host: { left: -12, top: -6, backgroundColor: colours.paperLight, borderColor: colours.paperEdge },
  ready: { right: -10, top: -6, backgroundColor: colours.good },
  letter: { alignItems: 'center' },
  bubble: { position: 'absolute' },
});
