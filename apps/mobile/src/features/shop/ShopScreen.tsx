import type { Command, CosmeticSlot, OfferDef, OfferId } from '@game/core';
import { dayKey } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  feel,
  IconButton,
  KeeperMedallion,
  Segmented,
  Shelf,
  SPACE,
  Speaker,
  toast,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { BigPicture, Chosen, KindLine, OfferPlate, Saving } from './Offer.tsx';
import type { OfferState, ShelfId } from './shelves.ts';
import { lookOf, priceOf, shelfFor, shelves, stateOf } from './shelves.ts';

const TABS: Record<ShelfId, IconName> = {
  treats: 'treats',
  helpers: 'wind-chime',
  garden: 'pot',
  clothes: 'outfit',
};
/** Wide enough for "Canasta de la panadería" in two lines. Without names a thumb and a half is enough. */
const PLATE = { roomy: 104, low: 88 };
/** Less than this: names of the plates and the ribbon with the title give their place to the keeper. */
const LOW = 700;
/** Nobody buys twice because a small finger drums: for a moment there is an answer instead of the button. */
const BOUGHT_MS = 1_800;
/** The podium shows the rest. */
const NOT_ON_PODIUM: ReadonlySet<CosmeticSlot> = new Set(['trail', 'globe']);
const WORN: ReadonlySet<CosmeticSlot> = new Set(['hat', 'outfit', 'pack']);

/**
 * The market stall of Nana Mira. The first touch is a look and costs nothing, only the button buys. Everything has one price that
 * everybody pays, and it will all still be there next month.
 */
export function ShopScreen({ params }: { params: Screens['shop'] }) {
  const t = useText();
  const { leftHanded } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // large letters make every phone lower
  const low = height - insets.top - insets.bottom < LOW * Math.min(1.5, Math.max(1, fontScale));
  const stage = useStageApi();
  const noPicture = useStageMissing();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const { avatar } = player.profile;
  const { equipped } = player.wardrobe;

  const [open, setOpen] = useState<ShelfId>(() => shelfFor(params));
  const [chosen, setChosen] = useState<OfferId | null>(null);
  /** Was bought a moment ago. */
  const [bought, setBought] = useState<OfferId | null>(null);
  /** Nana Mira has seen how good it looks. */
  const [suits, setSuits] = useState(false);
  useEffect(() => {
    if (!bought) return;
    const timer = setTimeout(() => setBought(null), BOUGHT_MS);
    return () => clearTimeout(timer);
  }, [bought]);

  // what the rules say changes with the player and with the day, not with every touch
  const clock = { now: services.clock.now(), tz: services.clock.tz() };
  const day = dayKey(clock);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a festival begins and ends with the day
  const stall = useMemo(() => shelves(content, clock), [content, day]);
  const shelf = stall.find(({ id }) => id === open) ?? stall[0];
  // biome-ignore lint/correctness/useExhaustiveDependencies: what is enough for today begins again with the day
  const things = useMemo(
    () =>
      (shelf?.offers ?? []).flatMap((offer) => {
        const state = stateOf(offer, player, content, clock);
        return state ? [{ offer, state }] : [];
      }),
    [shelf, player, content, day],
  );
  const thing = things.find(({ offer }) => offer.id === chosen);
  const look = thing && lookOf(thing.offer, content);
  const wears = useMemo(() => (look ? { ...equipped, [look.slot]: look.id } : equipped), [equipped, look]);

  const turnTo = (id: ShelfId): void => {
    setOpen(id);
    setChosen(null);
    setSuits(false);
  };
  const touch = (offer: OfferDef): void => {
    setChosen(offer.id);
    setSuits(false);
  };
  const run = (command: Command): boolean => {
    const result = useGame.getState().run(command);
    if (!result.ok) {
      feel.softNo();
      toast({ text: t(`common.error.${result.error}`), key: 'refused' });
    }
    return result.ok;
  };
  const buy = (offer: OfferDef): void => {
    if (!run({ type: 'shop.buy', offer: offer.id })) return;
    stage.cue({ cue: 'clip', key: 'keeper', clip: 'happy' });
    if (lookOf(offer, content)) return setSuits(true);
    setBought(offer.id);
    AccessibilityInfo.announceForAccessibility(t(shelf?.id === 'garden' ? 'shop.line.inGarden' : 'shop.line.inBag'));
  };

  const next = (offer: OfferDef, state: OfferState): React.ReactNode => {
    if (bought === offer.id)
      return <KindLine icon="sign-check" text={t(shelf?.id === 'garden' ? 'shop.line.inGarden' : 'shop.line.inBag')} />;
    if (state.is === 'open')
      return (
        <Button
          label={t('shop.buy')}
          hint={offer.name}
          size={low ? 'normal' : 'big'}
          wide
          price={{ text: t.number(priceOf(offer)), icon: 'buttons' }}
          onPress={() => buy(offer)}
          testID="buy"
        />
      );
    if (state.is === 'saving') return <Saving offer={offer} missing={state.missing} low={low} />;
    if (state.is === 'asleep')
      return <KindLine icon="sign-lock" text={t('shop.line.asleep', { level: state.level })} />;
    if (state.is === 'enough') return <KindLine icon="moon" text={t('common.error.dailyCap')} />;
    if (look && equipped[look.slot] !== look.id)
      return (
        <Button
          label={t(WORN.has(look.slot) ? 'shop.putOn' : 'shop.useIt')}
          hint={offer.name}
          icon={`slot-${look.slot}`}
          size={low ? 'normal' : 'big'}
          wide
          onPress={() => {
            if (!run({ type: 'wardrobe.equip', slot: look.slot, id: look.id })) return;
            stage.cue({ cue: 'clip', key: 'keeper', clip: 'happy' });
          }}
          testID="put-on"
        />
      );
    if (!look && shelf?.id === 'garden' && nav.has('garden'))
      return (
        <Button
          label={t('shop.toGarden')}
          icon="tab-garden"
          size={low ? 'normal' : 'big'}
          wide
          onPress={() => nav.reset('garden')}
          testID="to-garden"
        />
      );
    return <KindLine icon="sign-check" text={t('shop.line.yours')} />;
  };

  const speaks = !thing || suits;
  const card = thing ? <Chosen offer={thing.offer} low={low} /> : null;
  /** On a small phone the card takes the place of the title, so that the keeper can still be seen. */
  const above = low && card !== null;
  const nana = speaks && shelf && (
    <Speaker
      who="nana"
      face="happy"
      size={above ? 52 : 72}
      text={t(suits ? 'shop.nana.suitsYou' : `shop.nana.${shelf.id}`)}
    />
  );
  const bigSize = low ? 92 : 116;

  return (
    <OnStage
      scene={{ kind: 'showcase', subject: { keeper: { avatar, equipped: wears } }, realm: player.realm }}
      {...(above ? {} : { title: t('shop.title'), onBack: nav.back })}
      under={
        above ? (
          <View style={styles.above}>
            <IconButton
              icon="sign-back"
              label={t('common.button.back')}
              feeling="back"
              onPress={nav.back}
              testID="back"
            />
            {nana ? <View style={styles.beside}>{nana}</View> : <Card style={styles.card}>{card}</Card>}
          </View>
        ) : (
          nana
        )
      }
      panel={low ? null : card}
      footer={
        shelf ? (
          <>
            {thing ? next(thing.offer, thing.state) : null}
            <Card style={[styles.counter, low && styles.counterLow]} testID="counter">
              <Segmented
                label={t('shop.shelves')}
                value={shelf.id}
                onChange={turnTo}
                choices={stall.map(({ id }) => ({ id, label: t(`shop.shelf.${id}`), icon: TABS[id] }))}
              />
              <Shelf
                key={shelf.id}
                items={things}
                keyOf={({ offer }) => offer.id}
                chosen={chosen}
                plate={low ? PLATE.low : PLATE.roomy}
                label={t(`shop.shelf.${shelf.id}`)}
                draw={({ offer, state }) => (
                  <OfferPlate
                    offer={offer}
                    state={state}
                    selected={offer.id === chosen}
                    low={low}
                    onPress={() => touch(offer)}
                  />
                )}
                testID="shelf"
              />
            </Card>
          </>
        ) : null
      }
      instead={
        <View style={styles.instead}>
          <KeeperMedallion avatar={avatar} size={look ? 132 : 160} label={t.nickname(player.profile.nickname)} />
          {look ? <BigPicture look={look} size={132} /> : null}
        </View>
      }
      testID="shop"
    >
      {look && !noPicture && NOT_ON_PODIUM.has(look.slot) ? (
        <View style={[styles.big, leftHanded ? styles.left : styles.right]} pointerEvents="none">
          <BigPicture look={look} size={bigSize} />
        </View>
      ) : null}
    </OnStage>
  );
}

const styles = StyleSheet.create({
  above: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.small },
  beside: { flex: 1 },
  card: { flex: 1, padding: SPACE.medium },
  counter: { gap: SPACE.small },
  counterLow: { paddingVertical: SPACE.medium, gap: SPACE.tiny },
  instead: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal },
  big: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  left: { left: SPACE.normal },
  right: { right: SPACE.normal },
});
