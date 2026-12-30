import type { OfferDef, OfferId } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NetError } from '../../contracts/services.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { payments, useGame, useSession } from '../../state/index.ts';
import type { PurchaseResult } from '../../state/payments.ts';
import { useAbout } from '../../state/use-about.ts';
import {
  ask,
  Button,
  Card,
  feel,
  Loading,
  Page,
  PeoplePicker,
  problemText,
  Row,
  Rows,
  SPACE,
  tell,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import { Below } from './Below.tsx';
import { OfferCard, OfferPicture } from './OfferCard.tsx';
import type { Buyer } from './store.ts';
import { enoughToday, fits, isComing, kindOf, mine, onItsWay, shown, spentThisMonth, wayBack } from './store.ts';
import type { Books, Till } from './use-till.ts';
import { booksNow, problemNow, usePrices } from './use-till.ts';
import { Who } from './Who.tsx';

type Refusal = { offer: OfferId; is: 'limit' | 'notOnSale' } | { offer: OfferId; is: 'problem'; error: unknown };

const OVERTAKEN: ReadonlySet<string> = new Set(['conflict', 'monthlyCap']);

/** Purchases are on: what lies here, for whom, and what it costs. */
export function Open({ books, till, wanted }: { books: Books; till: Till; wanted: OfferId | undefined }) {
  const t = useText();
  const { prices, state, again } = usePrices();
  const content = useGame((g) => g.content);
  const playerId = useSession((s) => s.playerId);
  const owned = useGame((g) => g.player.wardrobe.owned);
  const passDays = useGame((g) => g.player.passDays);
  const people = useSession((s) => s.family?.members) ?? [];
  const [picked, choose] = useState<string | null>(null);
  // whoever is alone is not asked for whom
  const chosen = picked ?? (people.length === 1 ? people[0]!.playerId : null);
  const [busy, setBusy] = useState<OfferId | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  /** Two quick touches come before the page knows that it is busy. */
  const paying = useRef(false);

  const now = services.clock.now();
  const { orders } = books;
  const offers = shown(content.offers, prices, content.live.flags, wanted);
  const person = people.find((one) => one.playerId === chosen);
  const buyer = (id: string): Buyer => ({ playerId: id, ...(id === playerId ? { owned } : {}) });

  function instead(offer: OfferDef): string | null {
    if (!person) return null;
    const name = t.nickname(person.nickname);
    if (mine(offer, buyer(person.playerId), orders, now))
      return t(isComing(offer, buyer(person.playerId), orders, now) ? 'familyStore.coming' : 'familyStore.has', {
        name,
      });
    if (enoughToday(offer, buyer(person.playerId), orders, now)) return t('familyStore.enough', { name });
    return null;
  }

  /**
   * May this be paid now? With the clock and the orders of this moment: the page may lie open since last month, and another grown-up may have bought
   * the same a moment ago, or chosen to pay it with cash. null = no, and whoever asked knows why.
   */
  async function mayPay(offer: OfferDef, forId: string, name: string): Promise<'once' | 'again' | null> {
    await till.look();
    const problem = problemNow();
    if (problem) throw problem;
    const { orders, purchases, capCents } = booksNow() ?? books;
    const [who, at] = [buyer(forId), services.clock.now()];
    // the page says it by itself
    if (purchases === 'off' || mine(offer, who, orders, at) || enoughToday(offer, who, orders, at)) return null;
    const room = fits(offer, forId, orders, capCents, at);
    const title = t('familyStore.again.title');
    const picture = <OfferPicture offer={offer} size={112} />;
    if (!onItsWay(offer, forId, orders, at)) {
      if (room) return 'once';
      feel.softNo();
      setRefusal({ offer: offer.id, is: 'limit' });
      return null;
    }
    if (!room) {
      // first of all that there is no need to pay: "more than your limit" alone sends somebody to the rules, to make room for the same thing
      await tell({ title, text: t('familyStore.again.full', { name }), picture, grownUp: true });
      return null;
    }
    const yes = await ask({
      title,
      text: t('familyStore.again.text', { name }),
      picture,
      yes: { label: t('familyStore.again.yes'), kind: 'secondary' },
      no: { label: t('familyStore.again.no'), kind: 'primary' },
      grownUp: true,
    });
    return yes ? 'again' : null;
  }

  async function buy(offer: OfferDef, forId: string): Promise<void> {
    const one = people.find(({ playerId: id }) => id === forId);
    const price = prices[offer.id];
    if (!one || !price || paying.current) return;
    setRefusal(null);
    paying.current = true;
    setBusy(offer.id);
    const name = t.nickname(one.nickname);
    const reason = t('familyStore.reason', { offer: offer.name, name, price: price.text });
    const pay = async (): Promise<PurchaseResult | null> => {
      const how = await mayPay(offer, forId, name);
      return how && payments.buy(offer.id, forId, reason, how === 'again');
    };
    try {
      const result = await pay().catch((error: unknown) => {
        // while this grown-up was being asked, another one was quicker. The books say with what
        if (error instanceof NetError && OVERTAKEN.has(error.code)) return pay();
        throw error;
      });
      if (!result) return;
      void till.look();
      say(offer, name, result);
    } catch (error) {
      feel.softNo();
      const code = error instanceof NetError ? error.code : null;
      if (code === 'monthlyCap') setRefusal({ offer: offer.id, is: 'limit' });
      else if (code === 'offerUnavailable') setRefusal({ offer: offer.id, is: 'notOnSale' });
      else setRefusal({ offer: offer.id, is: 'problem', error });
      // switched off, owned, or bought on another phone: the page shows how it is now, also what the operators have changed
      void till.look();
      void useGame
        .getState()
        .syncNow()
        .catch(() => undefined);
    } finally {
      paying.current = false;
      setBusy(null);
    }
  }

  function say(offer: OfferDef, name: string, result: PurchaseResult): void {
    const picture = <OfferPicture offer={offer} size={128} />;
    switch (result.status) {
      // somebody has changed their mind, and that needs no words
      case 'cancelled':
        return;
      case 'delivered': {
        const pass = offer.grants.find((grant) => grant.type === 'pass');
        const text = t(`familyStore.there.${kindOf(offer)}`, { name, days: pass?.days ?? 0 });
        return void tell({ title: t('familyStore.there.title'), text, picture, grownUp: true });
      }
      case 'pending':
      case 'checking': {
        const text = t(`familyStore.${result.status}.text`);
        return void tell({ title: t(`familyStore.${result.status}.title`), text, picture, grownUp: true });
      }
      case 'failed': {
        if (result.needless) {
          const text = t('familyStore.needless.text', { name, back: t(wayBack(services.store.provider)) });
          return void tell({ title: t('familyStore.needless.title'), text, icon: 'purse', grownUp: true });
        }
        const text = result.paid ? problemText(t, 'receiptRefused') : t('familyStore.failed.text');
        return void tell({ title: t('familyStore.failed.title'), text, icon: 'purse', grownUp: true });
      }
    }
  }

  // the operators may take something off the shelf while somebody decides: then there is no card any more that could say why nothing happens
  const homeless = refusal !== null && !offers.some(({ id }) => id === refusal.offer);
  useEffect(() => {
    if (!homeless) return;
    toast({ text: t('familyStore.notOnSale'), key: 'refused' });
    setRefusal(null);
  }, [homeless, t]);

  function touch(offer: OfferDef): void {
    if (paying.current) return;
    if (chosen) return void buy(offer, chosen);
    nav.tray(Who, {
      people,
      onPick(id: string) {
        choose(id);
        nav.back();
        void buy(offer, id);
      },
    });
  }

  return (
    <Page title={t('familyStore.title')} ground="paper" onBack={nav.back} testID="store-open">
      <Month books={books} now={now} />
      {people.length > 1 && offers.length > 0 ? (
        <View style={styles.who} pointerEvents={busy ? 'none' : 'auto'}>
          <Words kind="heading" align="center">
            {t('familyStore.who')}
          </Words>
          <PeoplePicker
            people={people}
            value={chosen}
            onChange={(id) => {
              choose(id);
              setRefusal(null);
            }}
            label={t('familyStore.who')}
            testID="store-who"
          />
        </View>
      ) : null}
      {offers.map((offer) => (
        <OfferCard
          key={offer.id}
          offer={offer}
          price={prices[offer.id]!.text}
          said={
            person
              ? t('familyStore.reason', {
                  offer: offer.name,
                  name: t.nickname(person.nickname),
                  price: prices[offer.id]!.text,
                })
              : `${offer.name}, ${prices[offer.id]!.text}`
          }
          instead={instead(offer)}
          more={
            kindOf(offer) === 'pass' && chosen === playerId && passDays > 0
              ? t('familyStore.passLeft', { count: passDays })
              : undefined
          }
          busy={busy === offer.id}
          resting={busy !== null && busy !== offer.id}
          onBuy={() => touch(offer)}
        >
          {refusal?.offer === offer.id ? (
            <View style={styles.refusal}>
              <Words kind="strong" align="center" accessibilityLiveRegion="polite" testID="store-refusal">
                {refusal.is === 'problem' ? problemText(t, refusal.error) : t(`familyStore.${refusal.is}`)}
              </Words>
              <Words align="center" color="soft">
                {t('familyStore.nothingPaid')}
              </Words>
              {refusal.is === 'limit' ? (
                <Button
                  label={t('familyStore.rules')}
                  kind="quiet"
                  onPress={() => nav.push('safety')}
                  testID="store-rules"
                />
              ) : null}
            </View>
          ) : null}
        </OfferCard>
      ))}
      {offers.length === 0 && state === 'loading' ? <Loading /> : null}
      {offers.length === 0 && state !== 'loading' ? (
        <Card style={styles.silent} testID="store-silent">
          <Words align="center">{t('familyStore.silent')}</Words>
          <Button label={t('common.button.tryAgain')} icon="sign-again" kind="secondary" onPress={again} />
        </Card>
      ) : null}
      <Below books={books} till={till} resting={busy !== null} />
    </Page>
  );
}

/** How much of the limit is used, in one calm line. In the money of this store, or in dollars as long as nobody knows better. */
function Month({ books: { orders, capCents }, now }: { books: Books; now: number }) {
  const t = useText();
  const spent = spentThisMonth(orders, now);
  const about = useAbout(spent, capCents);
  return (
    <Rows>
      <Row
        icon="calendar"
        title={
          about
            ? t('familyStore.month', { spent: about[0]!, cap: about[1]! })
            : t('familyStore.monthDollars', { spent: t.number(spent / 100), cap: t.number(capCents / 100) })
        }
        text={t('familyStore.monthText')}
        onPress={() => nav.push('safety')}
        testID="store-month"
      />
    </Rows>
  );
}

const styles = StyleSheet.create({
  who: { gap: SPACE.medium },
  refusal: { alignItems: 'center', gap: SPACE.tiny },
  silent: { alignItems: 'center', gap: SPACE.medium },
});
