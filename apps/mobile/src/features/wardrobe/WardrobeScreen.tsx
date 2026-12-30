import type { AvatarLook, CosmeticDef, CosmeticId } from '@game/core';
import { COSMETIC_SLOTS } from '@game/core';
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
import { canDressUp, comesOff, DRESSED, drawerOf, dressUp, firstDrawer, inOrder, surprise } from './drawers.ts';
import { About, DrawerButton, ON_WALKS, ThingPlate, whereOf } from './Things.tsx';
import { useDressing } from './use-dressing.ts';

const DRAWERS: readonly DrawerId[] = ['me', ...COSMETIC_SLOTS];
/** Less than this: smaller words, and in "Me" none, so that the keeper keeps its place. */
const LOW = 700;
/** Six tabs of "Me" side by side need a little more than the usual column of the smallest phones. */
const NARROW = 340;
/** A tablet has room for a larger drawing. */
const WIDE = 700;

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
    speak(id === 'me' ? t('wardrobe.me') : t(`common.slot.${id}`));
  };
  const touch = ({ look, state, origin }: Thing): void => {
    if (state === 'asleep') {
      setLooked(look.id);
      return tell(toSay(look.name, whereOf(origin, t)));
    }
    setLooked(null);
    if (DRESSED.some((slot) => slot === look.slot)) rolled.current.dress = false;
    if (state === 'worn' && comesOff(look.slot)) {
      feel.off();
      return putOn({ [look.slot]: null });
    }
    if (state === 'owned') putOn({ [look.slot]: look.id });
    cheer();
    tell(toSay(look.name, look.description, ON_WALKS.has(look.slot) ? t('wardrobe.nextWalk') : undefined));
  };
  const change = (next: AvatarLook): void => {
    rolled.current.avatar = false;
    become(next);
  };

  const roll = (): void => {
    const seed = services.clock.now();
    setLooked(null);
    if (open === 'me') {
      if (!rolled.current.avatar) setBefore((old) => ({ ...old, avatar }));
      rolled.current.avatar = true;
      become(surprise(avatar, seed));
    } else {
      const dress = Object.fromEntries(DRESSED.map((slot) => [slot, worn[slot] ?? null]));
      if (!rolled.current.dress) setBefore((old) => ({ ...old, dress }));
      rolled.current.dress = true;
      putOn(dressUp(dressed, content, seed));
    }
    cheer();
  };
  const undo = (): void => {
    if (before.avatar) become(before.avatar);
    if (before.dress) putOn(before.dress);
    rolled.current = { avatar: false, dress: false };
    setBefore({});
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

  return (
    <OnStage
      scene={{ kind: 'showcase', subject: { keeper: { avatar, equipped: worn } }, realm: player.realm }}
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
          {before.avatar || before.dress ? (
            <IconButton icon="sign-undo" label={t('wardrobe.undo')} feeling={null} onPress={undo} testID="undo" />
          ) : null}
        </>
      }
      footer={
        <Card stitched={!narrow} style={[styles.paper, low && styles.low, narrow && styles.wider]} testID="drawers">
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
            {beside ? <CosmeticMedallion cosmetic={beside} size={132 * drawn} /> : null}
          </View>
          {others.length ? (
            <View style={styles.line}>
              {others.map((look) => (
                <CosmeticMedallion key={look.id} cosmetic={look} size={64 * drawn} />
              ))}
            </View>
          ) : null}
        </View>
      }
      testID="wardrobe"
    >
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
  inset: { paddingHorizontal: SPACE.tiny },
  instead: { alignItems: 'center', gap: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  beside: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  left: { left: SPACE.normal },
  right: { right: SPACE.normal },
});
