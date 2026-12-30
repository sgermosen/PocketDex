/** The inside of the bag: helpers at work, and pockets of felt with round things in them. */
import type { BoostStat, ItemDef } from '@game/core';
import type { ComponentRef } from 'react';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  colours,
  ELEMENT_COLOURS,
  Heard,
  Icon,
  iconOr,
  Plate,
  Portrait,
  ProgressRibbon,
  READING_WIDTH,
  SPACE,
  toSay,
  useCrowded,
  useIntoView,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Pocket, PocketId, Thing } from './pockets.ts';
import type { Running } from './use.ts';

const PLATE = 60;
const GAP = SPACE.small;
/** Between the edge of a pocket and its things. On 320 points four of them have to fit side by side. */
const HEM = 10;
const BORDER = 2;

/** Each pocket is sewn from its own cloth, so that it is found again without reading. */
const CLOTH: Record<PocketId, string> = {
  lantern: colours.honey,
  walk: colours.teal,
  rainy: colours.sky,
  treats: colours.berry,
  seeds: colours.leaf,
  keepsakes: ELEMENT_COLOURS.tune.main,
};

const fit = (width: number): number => Math.floor((width - 2 * (HEM + BORDER) + GAP) / (PLATE + GAP));

/** The name of a thing in the words of the family. */
export function useNameOf(): (thing: Pick<Thing, 'item' | 'seed'>) => string {
  const t = useText();
  const content = useGame((g) => g.content);
  return ({ item, seed }) =>
    item?.name ?? t('common.reward.seed', { name: content.speciesById.get(seed?.speciesId ?? '')?.name ?? '' });
}

export function Picture({ thing: { item, seed }, size }: { thing: Pick<Thing, 'item' | 'seed'>; size: number }) {
  const content = useGame((g) => g.content);
  const species = seed && content.speciesById.get(seed.speciesId);
  // whoever is asleep in there is known, and lies in its pot already
  if (species)
    return (
      <View style={{ width: size, height: size }}>
        <Icon name="seed-bright" size={size} />
        <View style={styles.inside}>
          <Portrait species={species} size={Math.round(size * 0.58)} />
        </View>
      </View>
    );
  return <Icon name={iconOr(item?.icon, 'gift')} size={size} />;
}

export interface PocketsProps {
  pockets: readonly Pocket[];
  chosen: string | null;
  /** Somebody has opened the bag for this one: its plate shall be seen, however full the bag is. */
  wish?: string | undefined;
  onChoose(thing: Thing): void;
}
/** Small pockets share a row, like patches on a quilt. */
export function Pockets({ pockets, chosen, wish, onChoose }: PocketsProps) {
  const t = useText();
  const nameOf = useNameOf();
  const width = Math.min(READING_WIDTH, useWindowDimensions().width - 2 * SPACE.normal);
  const half = Math.floor((width - GAP) / 2);
  // in large letters half a small phone is narrower than the word "lantern"
  const crowded = useCrowded();
  return (
    <View style={styles.quilt}>
      {pockets.map(({ id, icon, things }) => (
        <Card
          key={id}
          look="felt"
          colour={CLOTH[id]}
          stitched={false}
          style={[styles.pocket, { flexBasis: things.length <= fit(half) && !crowded ? half : width }]}
          testID={`pocket-${id}`}
        >
          <View style={styles.title}>
            <Icon name={icon} size={28} />
            <Words kind="strong" lines={half < 160 ? 2 : 1} style={styles.words}>
              {t(`bag.pocket.${id}`)}
            </Words>
          </View>
          <View style={styles.things} accessibilityRole="radiogroup" accessibilityLabel={t(`bag.pocket.${id}`)}>
            {things.map((thing) => (
              <InView key={thing.key} wanted={thing.key === wish}>
                <Plate
                  label={
                    thing.count > 1 ? t('common.timesItem', { count: thing.count, item: nameOf(thing) }) : nameOf(thing)
                  }
                  selected={thing.key === chosen}
                  round={PLATE / 2}
                  style={styles.plate}
                  onPress={() => onChoose(thing)}
                  testID={`thing-${thing.key}`}
                >
                  <Picture thing={thing} size={40} />
                </Plate>
                {thing.count > 1 ? (
                  <View style={styles.count} aria-hidden>
                    <Words kind="label" lines={1} color={colours.ink} style={styles.number} maxFontSizeMultiplier={1.1}>
                      {thing.count > 99 ? '99+' : t.number(thing.count)}
                    </Words>
                  </View>
                ) : null}
              </InView>
            ))}
          </View>
        </Card>
      ))}
    </View>
  );
}

/** Once, when it lies in its place. Afterwards the bag scrolls only by hand. */
function InView({ wanted, children }: { wanted: boolean; children: React.ReactNode }) {
  const show = useIntoView();
  const box = useRef<ComponentRef<typeof View>>(null);
  const seen = useRef(!wanted);
  // it lies there before the first picture, and the bag around it as well
  useEffect(() => {
    if (seen.current) return;
    seen.current = true;
    show(box.current);
  }, [show]);
  return (
    <View ref={box} collapsable={false}>
      {children}
    </View>
  );
}

/** What a helper makes more of, and the colour of its ribbon. */
const MORE: Record<BoostStat, { icon: IconName; colour: string }> = {
  hearts: { icon: 'heart', colour: colours.berry },
  xp: { icon: 'star', colour: colours.honey },
  thread: { icon: 'thread', colour: ELEMENT_COLOURS.tune.main },
  light: { icon: 'light', colour: colours.honey },
};
const moreOf = ({ effect }: ItemDef): { icon: IconName; colour: string } =>
  effect.type === 'boost'
    ? MORE[effect.stat]
    : { icon: 'brumigo', colour: effect.type === 'finder' ? colours.sky : colours.teal };

/** On a lower phone one row of helpers is enough: the pockets below them are what the bag is opened for. */
const LOW = 640;

/** Helpers at work. Never a number and never a word about the end: what runs out was fun, not a loss. */
export function Helpers({ running }: { running: readonly Running[] }) {
  const t = useText();
  const { height } = useWindowDimensions();
  if (running.length === 0) return null;
  // at the campfire all of them lie down together
  const resting = running.some((one) => one.resting);
  /** Side by side like badges on a rucksack, or one long ribbon below the other while there are few. */
  const badges = running.length > (height < LOW ? 1 : 2);
  return (
    <Card style={styles.helpers} testID="helpers">
      <View style={badges ? styles.badges : styles.ribbons}>
        {running.map(({ key, item, share, resting: rests }) => {
          const { icon, colour } = moreOf(item);
          const words = rests ? toSay(item.name, t('bag.running.rests')) : t('bag.running.helps', { name: item.name });
          const picture = <Icon name={iconOr(item.icon, 'gift')} size={38} />;
          return (
            <View key={key} style={[badges && styles.badge, rests && styles.resting]} testID={`helper-${key}`}>
              <Heard text={words}>
                {badges ? (
                  <>
                    <View style={styles.pair}>
                      {picture}
                      <View style={styles.more}>
                        <Icon name={icon} size={22} />
                      </View>
                    </View>
                    <ProgressRibbon value={share} label={words} height={12} colour={colour} />
                  </>
                ) : (
                  <View style={styles.helper}>
                    {picture}
                    <View style={styles.words}>
                      <ProgressRibbon value={share} label={words} height={20} colour={colour} icon={icon} />
                    </View>
                  </View>
                )}
              </Heard>
            </View>
          );
        })}
      </View>
      {resting ? (
        <Words kind="label" color="soft" align="center" aria-hidden>
          {t('bag.running.rests')}
        </Words>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  inside: { position: 'absolute', right: -3, bottom: -3 },
  quilt: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  // the things of two pockets side by side stand on one line, also when one of the names needs two
  pocket: { flexGrow: 1, flexShrink: 1, padding: HEM, gap: 6, justifyContent: 'space-between' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  words: { flex: 1, gap: 2 },
  things: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  plate: { width: PLATE, height: PLATE, flexGrow: 0 },
  count: {
    position: 'absolute',
    top: -7,
    right: -5,
    pointerEvents: 'none',
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colours.paperLight,
    backgroundColor: colours.honey,
  },
  // a line that is as high as its box may become a dot on a phone (ui/text/shrink.ts)
  number: { lineHeight: 17 },
  helpers: { gap: 6, paddingVertical: SPACE.medium },
  helper: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  ribbons: { gap: 6 },
  // all five of them side by side, also on the smallest phone
  badges: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.small },
  badge: { flexGrow: 1, flexBasis: 0, maxWidth: 120 },
  pair: { alignSelf: 'center', marginBottom: 2 },
  more: { position: 'absolute', right: -13, bottom: -2 },
  resting: { opacity: 0.7 },
});
