import type { MemberInfo, OrderInfo } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import brand from '../../../../../brand.json';
import { services } from '../../services/index.ts';
import { payments, useGame } from '../../state/index.ts';
import { Button, Icon, Rows, SPACE, toast, useText, Words } from '../../ui/index.ts';
import { OfferPicture } from './OfferCard.tsx';
import type { Bought } from './store.ts';
import { wayBack } from './store.ts';

/** So many are enough for most questions. The others are one touch away. */
const FEW = 3;
const yearOf = (at: number): number => new Date(at).getUTCFullYear();

export interface OrdersProps {
  orders: readonly Bought<OrderInfo>[];
  people: readonly MemberInfo[];
  look(): Promise<void>;
}

/** The drawer with the receipts: what, for whom, when, and whether it has arrived. */
export function Orders({ orders, people, look }: OrdersProps) {
  const t = useText();
  const offers = useGame((g) => g.content.offerById);
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const { supportEmail: email } = brand;

  async function askAgain(): Promise<void> {
    setAsking(true);
    try {
      await payments.settle();
      setAsked(true);
    } catch {
      toast({ text: t('familyStore.silent'), key: 'refused' });
    }
    await look();
    setAsking(false);
  }

  return (
    <View style={styles.group} testID="store-orders">
      <Words kind="heading" style={styles.heading}>
        {t('familyStore.bought.title')}
      </Words>
      <Rows>
        {(all ? orders : orders.slice(0, FEW)).map((order) => {
          const offer = offers.get(order.offerId);
          const person = people.find((one) => one.playerId === order.forPlayerId);
          const line = t('familyStore.bought.line', {
            name: person ? t.nickname(person.nickname) : t('familyStore.bought.somebody'),
            date: t.date(order.createdAt, yearOf(order.createdAt) === yearOf(services.clock.now()) ? 'long' : 'full'),
          });
          return (
            <View key={order.id} style={styles.order} testID="store-order">
              {offer ? <OfferPicture offer={offer} size={56} /> : <Icon name="gift" size={56} />}
              <View style={styles.words}>
                <Words kind="strong">{offer?.name ?? t('familyStore.bought.something')}</Words>
                <Words kind="label" color="soft">
                  {line}
                </Words>
                <Words kind="label" color={order.status === 'granted' ? 'good' : 'ink'}>
                  {order.needless
                    ? t('familyStore.bought.needless', { back: t(wayBack(order.provider)) })
                    : t(`familyStore.bought.${order.status}`)}
                </Words>
              </View>
            </View>
          );
        })}
      </Rows>
      {asked ? (
        <Words align="center" accessibilityLiveRegion="polite">
          {t('familyStore.bought.asked', { email })}
        </Words>
      ) : null}
      <View style={styles.buttons}>
        {orders.length > FEW && !all ? (
          <Button label={t('familyStore.bought.all')} kind="quiet" onPress={() => setAll(true)} />
        ) : null}
        <Button
          label={t('familyStore.bought.missing')}
          kind="quiet"
          busy={asking}
          onPress={() => void askAgain()}
          testID="store-missing"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACE.small },
  heading: { marginLeft: SPACE.tiny },
  order: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
  },
  words: { flex: 1, minWidth: 0, gap: 2 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.small },
});
