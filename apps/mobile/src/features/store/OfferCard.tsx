import type { CosmeticDef, OfferDef } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  CosmeticPicture,
  colours,
  Icon,
  iconOr,
  mix,
  ROUND,
  SPACE,
  useText,
  Words,
} from '../../ui/index.ts';
import { kindOf } from './store.ts';

const PLATE = 92;
/** Narrower than this, or with large letters: the description takes the whole card instead of a thin column beside the picture. */
const ROOM = 360;

/** The very things that somebody gets, or the sign of the offer. Nothing shines and nothing moves: this is a list, no window of a shop. */
export function OfferPicture({ offer, size = PLATE }: { offer: OfferDef; size?: number }) {
  const looks = useGame((g) => g.content.cosmeticById);
  const things =
    kindOf(offer) === 'look'
      ? offer.grants
          .map((grant) => (grant.type === 'cosmetic' ? looks.get(grant.id) : undefined))
          .filter((one): one is CosmeticDef => one !== undefined)
      : [];
  const several = things.length > 1;
  return (
    <View aria-hidden style={[styles.plate, { width: size, height: size }, several && { padding: size * 0.05 }]}>
      {things.length === 0 ? <Icon name={iconOr(offer.icon, 'gift')} size={Math.round(size * 0.72)} /> : null}
      {things.map((one) => (
        <CosmeticPicture key={one.id} cosmetic={one} size={Math.round(size * (several ? 0.44 : 0.8))} />
      ))}
    </View>
  );
}

export interface OfferCardProps {
  offer: OfferDef;
  /** Exactly as the store writes it. */
  price: string;
  /** The same for the ear, with what it buys: a price alone says nothing to somebody who does not see the card around it. */
  said: string;
  /** Instead of the price: this person has it already, or enough of it for today. */
  instead: string | null;
  /** One more thing to know, for example how many days a pass still has. */
  more?: string | undefined;
  busy: boolean;
  /** Something else is being paid at the moment. */
  resting: boolean;
  onBuy(): void;
  /** Why it did not work a moment ago, and what else there is to say about it. */
  children?: React.ReactNode;
}

/** One quiet thing: what it is, what it is not, and what it costs. All cards look the same, none of them is recommended. */
export function OfferCard({ offer, price, said, instead, more, busy, resting, onBuy, children }: OfferCardProps) {
  const t = useText();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < ROOM;
  // what it is not stands beside the price as long as there is room for it, and above it with large letters
  const beside = { flexBasis: Math.round(130 * Math.min(fontScale, 1.7)) };
  const about = (
    <>
      <Words>{offer.description}</Words>
      {more ? <Words kind="strong">{more}</Words> : null}
    </>
  );
  return (
    <Card style={styles.card} testID={`offer-${offer.id}`}>
      <View style={[styles.top, narrow && styles.level]}>
        <OfferPicture offer={offer} size={narrow ? 76 : PLATE} />
        <View style={styles.words}>
          <Words kind="heading">{offer.name}</Words>
          {narrow ? null : about}
        </View>
      </View>
      {narrow ? <View style={styles.about}>{about}</View> : null}
      <View style={styles.bottom}>
        <Words kind="label" color="soft" style={[styles.not, beside]}>
          {t(`familyStore.not.${kindOf(offer)}`)}
        </Words>
        {instead ? (
          <View style={styles.has}>
            <Icon name="sign-check" size={24} color={colours.inkSoft} />
            <Words kind="strong" color="soft" style={styles.shrink}>
              {instead}
            </Words>
          </View>
        ) : (
          <Button
            label={price}
            kind="secondary"
            said={said}
            busy={busy}
            disabled={resting}
            onPress={onBuy}
            style={styles.price}
            testID={`buy-${offer.id}`}
          />
        )}
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.medium },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.medium },
  plate: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'center',
    borderRadius: ROUND.large,
    // the same warm felt under everything: no colour says that one of them is better
    backgroundColor: mix(colours.honey, colours.paperLight, 0.74),
  },
  level: { alignItems: 'center' },
  about: { gap: SPACE.tiny },
  words: { flex: 1, minWidth: 0, gap: SPACE.tiny },
  bottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE.medium,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.paperEdge,
    paddingTop: SPACE.medium,
  },
  not: { flexGrow: 1, flexShrink: 1 },
  // a whole line for a sentence with a name in it
  has: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  // flexShrink: a phone never wraps a row in which only one thing may both grow and shrink (docs/guides/ADD_A_SCREEN.md, 15)
  price: { minWidth: 112, marginLeft: 'auto', flexShrink: 1 },
  shrink: { flexShrink: 1 },
});
