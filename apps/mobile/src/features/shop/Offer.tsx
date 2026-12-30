/** One thing of the stall: small on its shelf, larger on the card, and what can be done with it. */
import type { CosmeticDef, OfferDef } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  CosmeticPicture,
  colours,
  Icon,
  iconOr,
  Plate,
  ProgressRibbon,
  ROUND,
  SHADOW,
  SPACE,
  useRoom,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Inside, OfferState } from './shelves.ts';
import { insideOf, lookOf, priceOf } from './shelves.ts';

export function OfferPicture({ offer, size }: { offer: OfferDef; size: number }) {
  const content = useGame((g) => g.content);
  const look = lookOf(offer, content);
  return look ? (
    <CosmeticPicture cosmetic={look} size={size} />
  ) : (
    <Icon name={iconOr(offer.icon, 'gift')} size={size} />
  );
}

export interface OfferPlateProps {
  offer: OfferDef;
  state: OfferState;
  selected: boolean;
  /** Without the name: it stands on the card, and a small phone needs the room for the keeper. */
  low: boolean;
  onPress(): void;
}
/** What costs too much today looks exactly like everything else: nothing is grey and no number is red. */
export function OfferPlate({ offer, state, selected, low, onPress }: OfferPlateProps) {
  const t = useText();
  const { name } = offer;
  const price = priceOf(offer);
  const label =
    state.is === 'yours'
      ? t('shop.plate.yours', { name })
      : state.is === 'asleep'
        ? t('shop.plate.asleep', { name, level: state.level })
        : t('shop.plate.price', { name, price: t('common.count.buttons', { count: price }) });
  return (
    <Plate label={label} selected={selected} onPress={onPress} style={styles.plate} testID={`offer-${offer.id}`}>
      <OfferPicture offer={offer} size={low ? 48 : 56} />
      {low ? null : (
        <View style={styles.name}>
          <Words kind="label" align="center" lines={3}>
            {name}
          </Words>
        </View>
      )}
      <View style={styles.price}>
        {state.is === 'yours' ? (
          <Icon name="sign-check" size={22} color={colours.good} />
        ) : (
          <>
            <Icon name={state.is === 'asleep' ? 'sign-lock' : 'buttons'} size={state.is === 'asleep' ? 18 : 22} />
            <Words kind="number" lines={1}>
              {t.number(state.is === 'asleep' ? state.level : price)}
            </Words>
          </>
        )}
      </View>
    </Plate>
  );
}

/** Footprints and the glass of the globe cannot be seen on the podium: they lie beside it. */
export const BigPicture = ({ look, size }: { look: CosmeticDef; size: number }) => (
  <View style={[styles.big, { width: size, height: size, borderRadius: size / 2 }]}>
    <CosmeticPicture cosmetic={look} size={Math.round(size * 0.74)} />
  </View>
);

/**
 * What somebody has touched: picture, name, what it does, what is in it. On a small phone its picture is on the shelf right below, and
 * the words of a basket only name what the small pictures show.
 */
export function Chosen({ offer, low }: { offer: OfferDef; low: boolean }) {
  const { heading } = useRoom();
  const inside = insideOf(
    offer,
    useGame((g) => g.content),
  );
  const several = inside.length > 1;
  if (low)
    return (
      <View style={styles.chosenLow} testID="chosen">
        <Words kind="strong" ref={heading}>
          {offer.name}
        </Words>
        {several ? <Pictures inside={inside} size={28} /> : <Words kind="label">{offer.description}</Words>}
      </View>
    );
  return (
    <View style={styles.chosen} testID="chosen">
      <View style={styles.line}>
        <View style={styles.tray}>
          <OfferPicture offer={offer} size={52} />
        </View>
        <View style={styles.words}>
          <Words kind="heading">{offer.name}</Words>
          {several ? <Pictures inside={inside} size={34} /> : <Words>{offer.description}</Words>}
        </View>
      </View>
      {several ? <Words kind="label">{offer.description}</Words> : null}
    </View>
  );
}

function Pictures({ inside, size }: { inside: readonly Inside[]; size: number }) {
  const t = useText();
  return (
    <View style={styles.inside}>
      {inside.map(({ icon, name, count }, i) => (
        <View
          key={`${icon}-${i}`}
          accessible
          accessibilityRole="image"
          accessibilityLabel={count > 1 ? t('common.timesItem', { count, item: name }) : name}
        >
          <Icon name={icon} size={size} />
        </View>
      ))}
    </View>
  );
}

/** Always honey: the colour of a globe can be red, and nothing here is a warning. */
const Honey = ({ children }: { children: React.ReactNode }) => (
  <Card look="felt" colour={colours.honey} stitched={false} round={ROUND.large} style={styles.kind} testID="kind-line">
    {children}
  </Card>
);

/** Instead of a button: one friendly line. */
export function KindLine({ icon, text, children }: { icon: IconName; text: string; children?: React.ReactNode }) {
  return (
    <Honey>
      {children}
      <View style={styles.line} accessible accessibilityLiveRegion="polite">
        <Icon name={icon} size={34} color={colours.ink} />
        <Words kind="strong" style={styles.words}>
          {text}
        </Words>
      </View>
    </Honey>
  );
}

/** More than this is not one walk: a ribbon shows how much of the way is behind us. */
const FAR = 200;

/** Too few buttons: the way outside. Never a way to pay. */
export function Saving({ offer, missing, low }: { offer: OfferDef; missing: number; low: boolean }) {
  const t = useText();
  if (missing <= FAR) return <KindLine icon="walk" text={t('shop.line.missing', { count: missing })} />;
  const need = priceOf(offer);
  const have = need - missing;
  const progress = t('common.progress', { have: t.number(have), need: t.number(need) });
  const ribbon = <ProgressRibbon value={have / need} label={progress} text={progress} icon="buttons" />;
  // a shoe, a way and a button at its end: on a small phone the picture says it, and the keeper keeps its place
  if (low)
    return (
      <Honey>
        <View style={styles.line}>
          <Icon name="walk" size={34} label={t('shop.line.far')} />
          <View style={styles.words}>{ribbon}</View>
        </View>
      </Honey>
    );
  return (
    <KindLine icon="walk" text={t('shop.line.far')}>
      {ribbon}
    </KindLine>
  );
}

const styles = StyleSheet.create({
  plate: { justifyContent: 'flex-start', paddingTop: 6, paddingBottom: 3, paddingHorizontal: 3 },
  // at least two lines, and as high as the longest one: all prices stand side by side
  name: { flexGrow: 1, minHeight: 40, alignSelf: 'stretch', justifyContent: 'center' },
  price: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 26 },
  big: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 4,
    borderColor: colours.paper,
    boxShadow: SHADOW.float,
  },
  chosen: { gap: SPACE.small },
  chosenLow: { gap: SPACE.tiny, paddingHorizontal: SPACE.tiny },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
  tray: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.paperEdge,
  },
  inside: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  kind: { paddingVertical: SPACE.small, gap: SPACE.small },
});
