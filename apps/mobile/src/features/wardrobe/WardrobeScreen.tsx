import type { AvatarLook, CosmeticDef, CosmeticId } from '@game/core';
import { COSMETIC_SLOTS } from '@game/core';
import type { TextKey } from '@game/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Card,
  CosmeticMedallion,
  colours,
  feel,
  IconButton,
  KeeperMedallion,
  LOOK_CHOICES,
  LookPicker,
  Shelf,
  SPACE,
  say,
  TOUCH,
  toSay,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { DrawerId, Dress, Thing } from './drawers.ts';
import {
  canDressUp,
  comesOff,
  DRESSED,
  drawerOf,
  dressUp,
  firstDrawer,
  inOrder,
  rolledIn,
  surprise,
  wear,
  wornIn,
} from './drawers.ts';
import { About, DrawerButton, ON_WALKS, ThingPlate, whereOf } from './Things.tsx';
import { useDressing } from './use-dressing.ts';

const DRAWERS: readonly DrawerId[] = ['me', ...COSMETIC_SLOTS];
/** Less than this: smaller words, and in "Me" none, so that the keeper keeps its place. */
const LOW = 700;
/** Six tabs of "Me" side by side need a little more than the usual column of the smallest phones. */
const NARROW = 340;
/** Whoever chooses hair wants to see it, and a favourite colour is the colour of the coat: in "Me" these two hang beside the keeper. */
const COVERS = ['hat', 'outfit'] as const;
/** The second tap of a double tap does not take off again what the first one has put on. */
const DOUBLE_TAP_MS = 450;
/** A tablet has room for a larger drawing. */
const WIDE = 700;

/** Every choice has its name there. */
type LookText = Extract<TextKey, `onboarding.look.${string}`>;
/** What the dice have changed, as it was before them. */
interface Before {
  avatar?: AvatarLook;
  dress?: Dress;
}

/** A child dresses its keeper: open a drawer, touch a hat, it sits on the head. Nothing here is stronger than anything else. */
export function WardrobeScreen() {
  const t = useText();
  const { leftHanded, readAloud, language, bigButtons } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const narrow = width < NARROW;
  // large letters make every phone lower
  const low = height - insets.top - insets.bottom < LOW * Math.min(1.5, Math.max(1, fontScale));
  const stage = useStageApi();
  const noPicture = useStageMissing();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const { worn, avatar, putOn, become } = useDressing();

  const dressed = useMemo(() => ({ wardrobe: { ...player.wardrobe, equipped: worn } }), [player.wardrobe, worn]);
  const [open, setOpen] = useState(() => firstDrawer(player, content));
  /** The order of the drawer from when it was opened: nothing jumps away under the finger. */
  const [order, setOrder] = useState<readonly CosmeticId[]>(() => orderOf(open));
  /** A sleeping thing that was touched last. */
  const [looked, setLooked] = useState<CosmeticId | null>(null);
  const [before, setBefore] = useState<Before>({});
  /** Several throws in a row are one: what comes back is the last thing that somebody chose. */
  const rolled = useRef({ avatar: false, dress: false });
  const putOnAt = useRef(0);

  function orderOf(id: DrawerId): readonly CosmeticId[] {
    return id === 'me' ? [] : drawerOf(id, dressed, content).map(({ look }) => look.id);
  }
  const things = useMemo(
    () => (open === 'me' ? [] : inOrder(drawerOf(open, dressed, content), order)),
    [open, dressed, content, order],
  );
  const wornHere = things.find(({ state }) => state === 'worn') ?? null;
  // bought at the stall in the meantime: it is awake now
  const waiting = things.find(({ look, state }) => look.id === looked && state === 'asleep') ?? null;
  const shown = waiting ?? wornHere;

  const hush = useRef<() => void>(undefined);
  useEffect(() => () => hush.current?.(), []);
  const speak = (text: string): void => {
    if (readAloud) hush.current = say({ text, language });
  };
  const tell = (text: string): void => {
    AccessibilityInfo.announceForAccessibility(text);
    speak(text);
  };
  /** What is in a drawer, for whoever cannot read. */
  const introduce = (id: DrawerId): string => {
    if (id === 'me') return t('wardrobe.me');
    const inside = drawerOf(id, dressed, content);
    const on = inside.find(({ state }) => state === 'worn');
    const awake = inside.some(({ state }) => state !== 'asleep');
    return toSay(t(`common.slot.${id}`), on?.look.name ?? t(awake ? 'wardrobe.idle.tryOn' : 'wardrobe.idle.asleep'));
  };
  /** A screen reader reads the title of the page now, so only the voice of the game speaks. */
  const first = useRef(() => speak(introduce(open)));
  useEffect(() => first.current(), []);
  const cheer = (): void => {
    services.audio.play('sticker-press');
    services.haptics.play('tick');
    stage.cue({ cue: 'clip', key: 'keeper', clip: 'happy' });
  };

  const turnTo = (id: DrawerId): void => {
    if (id === open) return;
    setOpen(id);
    setOrder(orderOf(id));
    setLooked(null);
    speak(introduce(id));
  };
  const touch = ({ look, state, origin }: Thing): void => {
    if (state === 'asleep') {
      setLooked(look.id);
      return tell(toSay(look.name, whereOf(origin, t)));
    }
    setLooked(null);
    if (DRESSED.some((slot) => slot === look.slot)) rolled.current.dress = false;
    if (state === 'worn' && comesOff(look.slot)) {
      if (services.clock.now() - putOnAt.current < DOUBLE_TAP_MS) return;
      feel.off();
      putOn({ [look.slot]: null });
      return tell(t('wardrobe.off', { name: look.name }));
    }
    if (state === 'owned') {
      putOnAt.current = services.clock.now();
      putOn({ [look.slot]: look.id });
    }
    cheer();
    tell(toSay(look.name, look.description, ON_WALKS.has(look.slot) ? t('wardrobe.nextWalk') : undefined));
  };
  const change = (next: AvatarLook): void => {
    rolled.current.avatar = false;
    become(next);
  };

  /** The dice change several things at once: whoever does not see them hears what they are. */
  const tellDress = (dress: Dress): void => {
    const next = { wardrobe: { ...player.wardrobe, equipped: wear(worn, dress) } };
    tell(toSay(...DRESSED.map((slot) => content.cosmeticById.get(wornIn(slot, next) ?? '')?.name)));
  };
  const tellLook = (next: AvatarLook): void =>
    tell(
      toSay(
        ...(['hair', 'hairColor', 'color'] as const).map((part) => {
          const id = LOOK_CHOICES[part].find(({ value }) => value === next[part])?.id;
          return id && toSay(t(`onboarding.look.parts.${part}`), t(`onboarding.look.${part}.${id}` as LookText));
        }),
      ),
    );

  const roll = (): void => {
    const seed = services.clock.now();
    setLooked(null);
    if (open === 'me') {
      if (!rolled.current.avatar) setBefore((old) => ({ ...old, avatar }));
      rolled.current.avatar = true;
      const next = surprise(avatar, seed);
      become(next);
      tellLook(next);
    } else {
      const dress = Object.fromEntries(rolledIn(dressed, content).map((slot) => [slot, worn[slot] ?? null]));
      if (!rolled.current.dress) setBefore((old) => ({ ...old, dress }));
      rolled.current.dress = true;
      const next = dressUp(dressed, content, seed);
      putOn(next);
      tellDress(next);
    }
    cheer();
  };
  /** The dice of this drawer: nobody loses the clothes because of a haircut. */
  const back = open === 'me' ? before.avatar : before.dress;
  const undo = (): void => {
    if (open === 'me' && before.avatar) {
      become(before.avatar);
      tellLook(before.avatar);
      rolled.current.avatar = false;
      setBefore(({ dress }) => (dress ? { dress } : {}));
    } else if (before.dress) {
      putOn(before.dress);
      tellDress(before.dress);
      rolled.current.dress = false;
      setBefore(({ avatar: own }) => (own ? { avatar: own } : {}));
    }
    setLooked(null);
    cheer();
  };

  /** What cannot be seen on the keeper lies beside it. */
  const beside: CosmeticDef | null = shown && (noPicture || waiting || ON_WALKS.has(open)) ? shown.look : null;
  const others = DRESSED.flatMap((slot) => {
    const look = slot === beside?.slot || slot === open ? undefined : content.cosmeticById.get(worn[slot] ?? '');
    return look ? [look] : [];
  });
  const drawer = bigButtons ? TOUCH + 8 : TOUCH;
  const plate = bigButtons ? 88 : 76;
  const drawn = width < WIDE ? 1 : 1.6;
  /** What the keeper has taken off for a moment to look at itself. */
  const hung = open === 'me' ? COVERS.flatMap((slot) => content.cosmeticById.get(worn[slot] ?? '') ?? []) : [];
  const figure = useMemo(() => (open === 'me' ? wear(worn, { hat: null, outfit: null }) : worn), [open, worn]);

  return (
    <OnStage
      scene={{ kind: 'showcase', subject: { keeper: { avatar, equipped: figure } }, realm: player.realm }}
      title={t('wardrobe.title')}
      onBack={nav.back}
      side={
        <>
          {open === 'me' || canDressUp(dressed, content) ? (
            <IconButton
              icon="dice"
              label={t('wardrobe.dice')}
              colour={colours.honey}
              feeling={null}
              size={64}
              onPress={roll}
              testID="dice"
            />
          ) : null}
          {nav.has('photo') ? (
            <IconButton icon="photo" label={t('wardrobe.photo')} onPress={() => nav.push('photo')} testID="to-photo" />
          ) : null}
          {back ? (
            <IconButton icon="sign-undo" label={t('wardrobe.undo')} feeling={null} onPress={undo} testID="undo" />
          ) : null}
        </>
      }
      footer={
        <Card
          stitched={!narrow}
          style={[styles.paper, low && styles.low, narrow && styles.wider, width >= WIDE && styles.broad]}
          testID="drawers"
        >
          {open !== 'me' ? (
            <View style={narrow && styles.inset}>
              <About thing={shown} drawer={open} something={things.some(({ state }) => state !== 'asleep')} low={low} />
            </View>
          ) : low ? null : (
            <Words kind="heading" lines={1}>
              {t.nickname(player.profile.nickname)}
            </Words>
          )}
          <Shelf
            items={DRAWERS}
            keyOf={(id) => id}
            chosen={open}
            plate={{ least: drawer, most: drawer + 6 }}
            label={t('wardrobe.drawers')}
            role="tablist"
            draw={(id) => (
              <DrawerButton id={id} open={id === open} avatar={avatar} size={drawer} onPress={() => turnTo(id)} />
            )}
          />
          {open === 'me' ? (
            <LookPicker look={avatar} onChange={change} />
          ) : (
            <Shelf
              key={open}
              items={things}
              keyOf={({ look }) => look.id}
              chosen={shown?.look.id ?? null}
              plate={{ least: plate, most: plate + 14 }}
              label={t(`common.slot.${open}`)}
              draw={(thing) => (
                <ThingPlate thing={thing} looked={thing === waiting} size={plate} onPress={() => touch(thing)} />
              )}
              testID="things"
            />
          )}
        </Card>
      }
      instead={
        <View style={styles.instead}>
          <View style={styles.line}>
            <KeeperMedallion avatar={avatar} size={160 * drawn} label={t.nickname(player.profile.nickname)} />
            {beside ? <CosmeticMedallion cosmetic={beside} size={116 * drawn} /> : null}
          </View>
          {others.length ? (
            <View style={styles.line}>
              {others.map((look) => (
                <CosmeticMedallion key={look.id} cosmetic={look} size={60 * drawn} />
              ))}
            </View>
          ) : null}
        </View>
      }
      testID="wardrobe"
    >
      {hung.length && !noPicture ? (
        <View style={[styles.beside, leftHanded ? styles.right : styles.left]} pointerEvents="none" testID="hung">
          {hung.map((look) => (
            <CosmeticMedallion key={look.id} cosmetic={look} size={low ? 60 : 72} />
          ))}
        </View>
      ) : null}
      {beside && !noPicture ? (
        <View style={[styles.beside, leftHanded ? styles.right : styles.left]} pointerEvents="none">
          <CosmeticMedallion cosmetic={beside} size={low ? 96 : 104} />
        </View>
      ) : null}
    </OnStage>
  );
}

const styles = StyleSheet.create({
  paper: { gap: SPACE.small },
  low: { paddingVertical: SPACE.medium, gap: SPACE.tiny },
  // the shelves run out right at the edge here, and its round corners stay round
  wider: { marginHorizontal: -SPACE.small, paddingHorizontal: SPACE.small, overflow: 'hidden' },
  // all eight drawers side by side, each as large as a thumb
  broad: { marginHorizontal: -SPACE.large },
  inset: { paddingHorizontal: SPACE.tiny },
  instead: { alignItems: 'center', gap: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  beside: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', gap: SPACE.small },
  left: { left: SPACE.normal },
  right: { right: SPACE.normal },
});
