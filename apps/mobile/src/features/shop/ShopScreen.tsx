import type { Command, CosmeticDef, CosmeticSlot, OfferDef, OfferId } from '@game/core';
import { dayKey } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  CosmeticMedallion,
  feel,
  IconButton,
  KeeperMedallion,
  Segmented,
  Shelf,
  SPACE,
  Speaker,
  say,
  toast,
  toSay,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { Chosen, KindLine, lineOf, OfferPlate, Saving } from './Offer.tsx';
import type { OfferState, ShelfId } from './shelves.ts';
import { lookOf, priceOf, shelfFor, shelves, stateOf } from './shelves.ts';

const TABS: Record<ShelfId, IconName> = {
  treats: 'treats',
  helpers: 'wind-chime',
  garden: 'pot',
  clothes: 'outfit',
};
/** Wide enough for "Frasco de luciérnagas" in two lines. Without names a thumb and a half is enough. */
const PLATE = { roomy: { least: 98, most: 120 }, low: { least: 76, most: 96 } };
/** Less than this: names of the plates and the ribbon with the title give their place to the keeper. */
const LOW = 700;
/** Nobody buys twice because a small finger drums: for a moment there is an answer instead of the button. */
const BOUGHT_MS = 1_800;
/** Two taps on "Buy" mean "Buy", not "Buy and put it on". */
const DOUBLE_TAP_MS = 600;
/** The podium shows the rest. */
const NOT_ON_PODIUM: ReadonlySet<CosmeticSlot> = new Set(['trail', 'globe']);
const WORN: ReadonlySet<CosmeticSlot> = new Set(['hat', 'outfit', 'pack']);

/**
 * The market stall of Nana Mira. The first touch is a look and costs nothing, only the button buys. Everything has one price that
 * everybody pays, and it will all still be there next month.
 */
export function ShopScreen({ params }: { params: Screens['shop'] }) {
  const t = useText();
  const { leftHanded, readAloud, language } = useTheme();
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
  /** Was bought a moment ago. Every touch in between makes a new one, and the moment begins again. */
  const [bought, setBought] = useState<{ id: OfferId } | null>(null);
  const boughtAt = useRef(0);
  /** Nana Mira has seen how good it looks. */
  const [suits, setSuits] = useState(false);
  useEffect(() => {
    if (!bought) return;
    const timer = setTimeout(() => setBought(null), BOUGHT_MS);
    return () => clearTimeout(timer);
  }, [bought]);

  const hush = useRef<() => void>(undefined);
  useEffect(() => () => hush.current?.(), []);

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

  /** Where the thing is now that was just bought. */
  const arrived = t(shelf?.id === 'garden' ? 'shop.line.inGarden' : 'shop.line.inBag');
  const turnTo = (id: ShelfId): void => {
    setOpen(id);
    setChosen(null);
    setSuits(false);
  };
  /** For whoever listens with a screen reader, and for families who have everything read aloud. */
  const tell = (forReader: string, aloud = forReader): void => {
    AccessibilityInfo.announceForAccessibility(forReader);
    if (readAloud) hush.current = say({ text: aloud, language });
  };
  const touch = (offer: OfferDef, state: OfferState): void => {
    setChosen(offer.id);
    setSuits(false);
    const rest = toSay(offer.description, lineOf(state, t)?.text);
    tell(rest, toSay(offer.name, rest));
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
    boughtAt.current = services.clock.now();
    if (lookOf(offer, content)) {
      // Nana Mira says the rest
      AccessibilityInfo.announceForAccessibility(t('shop.line.yours'));
      return setSuits(true);
    }
    setBought({ id: offer.id });
    tell(arrived);
  };
  const putOn = ({ slot, id }: CosmeticDef): void => {
    if (services.clock.now() - boughtAt.current < DOUBLE_TAP_MS) return;
    if (!run({ type: 'wardrobe.equip', slot, id })) return;
    stage.cue({ cue: 'clip', key: 'keeper', clip: 'happy' });
  };

  const next = (offer: OfferDef, state: OfferState): React.ReactNode => {
    if (bought?.id === offer.id)
      return (
        <View
          onStartShouldSetResponderCapture={() => {
            setBought({ id: offer.id });
            return false;
          }}
        >
          <KindLine icon="sign-check" text={arrived} low={low} />
        </View>
      );
    if (state.is === 'open')
      return (
        <Button
          label={t('shop.buy')}
          hint={offer.name}
          size={low ? 'normal' : 'big'}
          wide
          price={{
            text: t.number(priceOf(offer)),
            icon: 'buttons',
            said: t('common.count.buttons', { count: priceOf(offer) }),
          }}
          onPress={() => buy(offer)}
          testID="buy"
        />
      );
    const line = lineOf(state, t);
    if (state.is === 'saving' && line)
      return <Saving offer={offer} missing={state.missing} text={line.text} low={low} />;
    if (line) return <KindLine {...line} low={low} />;
    if (look && equipped[look.slot] !== look.id)
      return (
        <Button
          label={t(WORN.has(look.slot) ? 'shop.putOn' : 'shop.useIt')}
          hint={offer.name}
          picture={<CosmeticMedallion cosmetic={look} size={low ? 40 : 50} />}
          size={low ? 'normal' : 'big'}
          wide
          onPress={() => putOn(look)}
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
    return <KindLine icon="sign-check" text={t('shop.line.yours')} low={low} />;
  };

  const speaks = !thing || suits;
  /** What the podium cannot show lies beside it. */
  const beside = look && (noPicture || NOT_ON_PODIUM.has(look.slot));
  const card = thing ? <Chosen offer={thing.offer} low={low} pictured={!beside} /> : null;
  /** On a small phone the card takes the place of the title, so that the keeper can still be seen. */
  const above = low && card !== null;
  // with large letters on a small phone the goods need the place of her small talk
  const quiet = low && fontScale > 1.3 && !suits;
  const nana = speaks && shelf && !quiet && (
    <Speaker
      who="nana"
      face="happy"
      size={above ? 52 : low ? 60 : 72}
      text={t(
        !suits ? `shop.nana.${shelf.id}` : look && !WORN.has(look.slot) ? 'shop.nana.lovely' : 'shop.nana.suitsYou',
      )}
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
                    onPress={() => touch(offer, state)}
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
          {look ? <CosmeticMedallion cosmetic={look} size={132} /> : null}
        </View>
      }
      testID="shop"
    >
      {look && beside && !noPicture ? (
        <View style={[styles.big, leftHanded ? styles.left : styles.right]} pointerEvents="none">
          <CosmeticMedallion cosmetic={look} size={bigSize} />
        </View>
      ) : null}
    </OnStage>
  );
}

const styles = StyleSheet.create({
  above: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.small },
  beside: { flex: 1 },
  card: { flex: 1, paddingVertical: SPACE.small, paddingHorizontal: SPACE.medium },
  counter: { gap: SPACE.small },
  counterLow: { paddingVertical: SPACE.medium, gap: SPACE.tiny },
  instead: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal },
  big: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  left: { left: SPACE.normal },
  right: { right: SPACE.normal },
});
