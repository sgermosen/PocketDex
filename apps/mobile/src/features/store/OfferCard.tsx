import type { CosmeticDef, OfferDef } from '@game/core';
import { StyleSheet, View } from 'react-native';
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
  useTheme,
  Words,
} from '../../ui/index.ts';
import { kindOf } from './store.ts';

const PLATE = 92;

/** The very things that somebody gets, or the sign of the offer. Nothing shines and nothing moves: this is a list, no window of a shop. */
export function OfferPicture({ offer, size = PLATE }: { offer: OfferDef; size?: number }) {
  const looks = useGame((g) => g.content.cosmeticById);
  const { accent } = useTheme();
  const things =
    kindOf(offer) === 'look'
      ? offer.grants
          .map((grant) => (grant.type === 'cosmetic' ? looks.get(grant.id) : undefined))
          .filter((one): one is CosmeticDef => one !== undefined)
      : [];
  const several = things.length > 1;
  return (
    <View
      aria-hidden
      style={[
        styles.plate,
        { width: size, height: size, backgroundColor: mix(accent.face, colours.paperLight, 0.84) },
        several && { padding: size * 0.05 },
      ]}
    >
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
export function OfferCard({ offer, price, instead, more, busy, resting, onBuy, children }: OfferCardProps) {
  const t = useText();
  return (
    <Card style={styles.card} testID={`offer-${offer.id}`}>
      <View style={styles.top}>
        <OfferPicture offer={offer} />
        <View style={styles.words}>
          <Words kind="heading">{offer.name}</Words>
          <Words>{offer.description}</Words>
        </View>
      </View>
      <View style={styles.not}>
        <Icon name="sign-info" size={22} color={colours.inkSoft} />
        <Words kind="label" color="soft" style={styles.grow}>
          {t(`familyStore.not.${kindOf(offer)}`)}
        </Words>
      </View>
      <View style={styles.bottom}>
        {more ? (
          <Words kind="label" style={styles.grow}>
            {more}
          </Words>
        ) : null}
        {instead ? (
          <View style={[styles.has, styles.grow]}>
            <Icon name="sign-check" size={24} color={colours.inkSoft} />
            <Words kind="strong" color="soft" style={styles.shrink}>
              {instead}
            </Words>
          </View>
        ) : (
          <Button
            label={price}
            kind="secondary"
            hint={offer.name}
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
  },
  words: { flex: 1, minWidth: 0, gap: SPACE.tiny },
  not: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.small,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.paperEdge,
    paddingTop: SPACE.medium,
  },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: SPACE.medium },
  has: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, minHeight: 40 },
  price: { minWidth: 112 },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
});
