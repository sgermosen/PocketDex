import type { RealmId } from '@game/core';
import type { ComponentRef } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import type { StageCreature } from '../../contracts/stage.ts';
import { askOnce, nav, useAwake, useLeaveGuard } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, RoomSigns, useRealRoom, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { creatureDrawing } from '../../ui/icons/creature.ts';
import {
  Button,
  feel,
  Icon,
  IconButton,
  Segmented,
  SPACE,
  TOUCH,
  TOUCH_BIG,
  Toy,
  toast,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { compose, throwAway } from './compose.ts';
import type { FrameId } from './frames.ts';
import { Print, PrintActions } from './Print.tsx';
import type { PaintedFriend } from './painted.ts';
import { KEEPER, keeperSpot, paintedLayers, spotsOf } from './painted.ts';
import type { Box, Pose, Sticker } from './picture.ts';
import {
  cornerOf,
  guestsFor,
  invite,
  marksOf,
  move,
  nextPose,
  peel,
  reframe,
  reshape,
  resize,
  shelfOf,
  stick,
} from './picture.ts';
import { FramesShelf, FriendsShelf, GlobesShelf, StickersShelf, usePlate } from './Shelves.tsx';
import type { Hill } from './Window.tsx';
import { Window } from './Window.tsx';

type Tab = 'friends' | 'globe' | 'stickers' | 'frame';
const TABS = [
  { id: 'friends', icon: 'team' },
  { id: 'globe', icon: 'globe' },
  { id: 'stickers', icon: 'star-sticker' },
  { id: 'frame', icon: 'photo' },
] as const;
/** From the finger to the picture: long enough for everybody to jump for joy. */
const CHEESE_MS = 450;
/** How far an arrow pushes a sticker, as a share of the width. */
const PUSH = 0.08;
/** A globe that was just chosen may still be behind its curtain. */
const CURTAIN_MS = 6_000;
/** On a lower screen the picture needs every point. */
const LOW = 620;
const METRES = { tiny: 0.8, normal: 1, big: 1.2 } as const;
const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Three friends, a globe, stickers and one big button. The picture stays here until a grown-up says that it may go. */
export function PhotoScreen({ params }: { params: Screens['photo'] }) {
  const t = useText();
  const { bigButtons, leftHanded } = useTheme();
  const stage = useStageApi();
  const noPicture = useStageMissing();
  const plate = usePlate();
  const { width: screen, height } = useWindowDimensions();

  const creatures = useGame((g) => g.player.creatures);
  const speciesById = useGame((g) => g.content.speciesById);
  const realms = useGame((g) => g.content.realms);
  const { avatar } = useGame((g) => g.player.profile);
  const { equipped } = useGame((g) => g.player.wardrobe);

  const [guests, setGuests] = useState(() => guestsFor(params?.uids, useGame.getState().player));
  const [shelf] = useState(() => shelfOf(useGame.getState().player, guests));
  const [withKeeper, setWithKeeper] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const [poses, setPoses] = useState<Record<string, Pose>>({});
  const [realm, setRealm] = useState<RealmId>(() => useGame.getState().player.realm);
  const [frame, setFrame] = useState<FrameId>('none');
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('friends');
  const [tall, setTall] = useState(1);
  const [busy, setBusy] = useState(false);
  const [picture, setPicture] = useState<{ uri: string; tall: number } | null>(null);
  const [working, setWorking] = useState<'keep' | 'show' | null>(null);
  const [refused, setRefused] = useState(false);
  /** How often the keeper has waved. The painted one leans to the other side every time. */
  const [waves, setWaves] = useState(0);
  const reader = useScreenReader();
  const glass = useRef<ComponentRef<typeof View>>(null);
  useAwake();

  const here = useMemo(
    () => guests.filter((uid) => speciesById.has(creatures[uid]?.speciesId ?? '')),
    [guests, creatures, speciesById],
  );
  // nobody has an empty picture: without a friend the keeper stands there alone
  const keeperOn = withKeeper || here.length === 0;
  const friends = useMemo(
    () =>
      here.map((uid): StageCreature & { clip: Pose } => {
        const { speciesId, prismatic, size } = creatures[uid]!;
        return { key: uid, speciesId, prismatic, size, clip: poses[uid] ?? 'idle' };
      }),
    [here, creatures, poses],
  );

  // ---------------------------------------------------------------- where: in front of a globe, or in the own room

  // the keeper stays on the other side of the camera
  const room = useRealRoom(friends.length ? { mode: 'photo', creatures: friends } : null);
  /** Whoever comes from the page of a friend wants to see it here. It is only chosen: the camera waits for a finger. */
  const [wish, setWish] = useState<'room' | 'globe'>(params?.uids?.length ? 'room' : 'globe');
  const place = room.can || room.open ? wish : 'globe';
  const goIn = async (): Promise<void> => {
    setWish('room');
    if (tab === 'globe') setTab('friends');
    // with a "no" everything is as it was, and the big button makes pictures at once
    if (!(await room.enter())) setWish('globe');
  };
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !room.open) setWish('globe');
    wasOpen.current = room.open;
  }, [room.open]);

  const globe = realms.find(({ id }) => id === realm) ?? realms[0];
  const accent = globe?.theme.accent ?? '#e4574c';

  // ---------------------------------------------------------------- playing

  const pose = useCallback((uid: string): void => {
    setPoses((old) => ({ ...old, [uid]: nextPose(old[uid]) }));
  }, []);
  const wave = useCallback((): void => {
    stage.cue({ cue: 'clip', key: KEEPER, clip: 'wave' });
    setWaves((old) => old + 1);
  }, [stage]);
  useEffect(
    () =>
      stage.onTap((tap) => {
        if (tap.on !== 'creature' && tap.on !== 'keeper') return;
        feel.tap();
        setChosen(null);
        if (tap.on === 'creature') pose(tap.key);
        else wave();
      }),
    [stage, pose, wave],
  );
  function everybodyMoves(): void {
    setChosen(null);
    const next = nextPose(here[0] ? poses[here[0]] : 'idle');
    setPoses((old) => ({ ...old, ...Object.fromEntries(here.map((uid) => [uid, next])) }));
    if (keeperOn) wave();
  }
  const shape = useCallback((next: number): void => {
    const before = now.current.tall;
    setTall(next);
    setStickers((old) => reshape(old, before, next));
  }, []);
  function hang(next: FrameId): void {
    const framed = next !== 'none';
    if (framed !== (frame !== 'none')) setStickers(reframe(stickers, tall, framed));
    setFrame(next);
  }
  function glue(icon: Sticker['icon']): void {
    services.audio.play('sticker-press');
    services.haptics.play('tick');
    const next = stick(stickers, icon, tall, frame !== 'none');
    const made = next[next.length - 1]!;
    setStickers(next);
    // for those who move it with buttons it is in the hand already
    setChosen(bigButtons || reader ? made.id : null);
    AccessibilityInfo.announceForAccessibility(whereIs(made));
  }
  const whereIs = (one: Sticker): string =>
    t('photo.stickerAt', { name: t(`photo.sticker.${one.icon}`), place: t(`photo.place.${cornerOf(one, tall)}`) });

  // ---------------------------------------------------------------- the picture

  const pictures = usePictures();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `pictures` says that the pack of a friend has arrived
  const hill = useCallback(
    (high: number): Hill => {
      const painted = friends.map(
        ({ key, speciesId, size = 'normal', prismatic = false, clip }): PaintedFriend => ({
          key,
          prismatic,
          picture: services.assets.image(speciesId) ?? creatureDrawing(speciesById.get(speciesId)!, 'friend'),
          height: METRES[size],
          pose: clip,
        }),
      );
      return {
        theme: globe!.theme,
        layers: paintedLayers(globe!.theme, high, painted, keeperOn ? { avatar, waves } : null),
        friends: [
          ...(keeperOn ? [{ ...keeperSpot(painted.length, high), name: t('photo.me') }] : []),
          ...spotsOf(painted, high).map((spot) => ({
            ...spot,
            name: creatures[spot.key]?.nickname ?? speciesById.get(creatures[spot.key]!.speciesId)!.name,
          })),
        ],
      };
    },
    [friends, speciesById, globe, keeperOn, avatar, waves, creatures, t, pictures],
  );
  /** Small hands go on playing while the picture is made. What is on the screen then is on it. */
  const now = useRef({ frame, stickers, tall, accent, hill });
  now.current = { frame, stickers, tall, accent, hill };
  /** Another screen may have come over this one. Its picture is nobody's business. */
  const stillHere = (): boolean => mounted.current && nav.current === 'photo';

  async function look(): Promise<string | null> {
    if (!stillHere()) return null;
    const window = await new Promise<Box>((found) =>
      glass.current!.measureInWindow((x, y, width, height) => found({ x, y, width, height })),
    );
    const { frame, stickers, tall, accent, hill } = now.current;
    const marks = marksOf(frame, stickers, tall, accent);
    if (noPicture) {
      const { theme, layers } = hill(tall);
      return compose({ shot: null, painted: { sky: theme.sky, layers }, marks, tall });
    }
    try {
      const uri = (await stage.snapshot()) ?? (stillHere() ? await stage.snapshot() : null);
      if (!stillHere()) return null;
      return uri && (await compose({ shot: { uri, window, screen }, painted: null, marks, tall }));
    } finally {
      // the whole picture of the stage has done its work
      void stage.forgetPicture();
    }
  }
  async function curtain(): Promise<void> {
    for (let waited = 0; !noPicture && !stage.ready() && waited < CURTAIN_MS; waited += 100) await pause(100);
  }
  async function shoot(): Promise<void> {
    // two fingers at once are quicker than the next picture of the screen
    if (shooting.current) return;
    shooting.current = true;
    setBusy(true);
    setChosen(null);
    await curtain();
    services.audio.play('sticker-press');
    services.haptics.play('soft');
    // whoever was told to sleep or to wave goes on with it: that is how the child wants the picture
    for (const { key, clip } of friends) if (clip === 'idle') stage.cue({ cue: 'clip', key, clip: 'happy' });
    if (keeperOn) stage.cue({ cue: 'clip', key: KEEPER, clip: 'happy' });
    await pause(CHEESE_MS);
    // somebody may have closed the camera in the middle of it: then it is a picture of the globe, and not of a curtain
    await curtain();
    const uri = await look().catch(() => null);
    shooting.current = false;
    // also when another screen has come over this one: it sleeps then, and it will wake up again
    setBusy(false);
    if (!stillHere()) return void throwAway();
    if (!uri) return toast({ text: t('photo.blurry'), icon: 'camera', key: 'photo' });
    made.current = true;
    setRefused(false);
    setPicture({ uri, tall: now.current.tall });
    AccessibilityInfo.announceForAccessibility(t('photo.print.ready'));
  }

  const shooting = useRef(false);
  const made = useRef(false);
  const forget = useCallback((): void => {
    if (made.current) void throwAway();
    made.current = false;
    setPicture(null);
    setRefused(false);
    setWorking(null);
  }, []);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      forget();
    };
  }, [forget]);
  /** While the phone puts it to the others nobody may pull it away. */
  const goOn = (): void => {
    if (asked.current !== 'keep') forget();
  };
  // the way back leads to the friends, not out of the screen, and out of the real room before that
  useLeaveGuard(
    picture || room.open
      ? () => {
          if (picture) goOn();
          else room.leave();
          return false;
        }
      : null,
  );

  const asked = useRef<'keep' | 'show' | null>(null);
  /** The question comes every time, before the phone asks its own. No = nothing happens, and nobody says a word about it. */
  async function handOver(how: 'keep' | 'show'): Promise<void> {
    if (!picture || asked.current) return;
    asked.current = how;
    setWorking(how);
    try {
      if (!(await askOnce())) return;
      if (how === 'show') return await services.device.shareImage(picture.uri).catch(() => feel.softNo());
      if (!(await services.device.saveImage(picture.uri).catch(() => false))) return setRefused(true);
      forget();
      toast({ text: t('photo.print.kept'), icon: 'photo', key: 'photo' });
    } finally {
      asked.current = null;
      setWorking(null);
    }
  }

  const scene = {
    kind: 'photo' as const,
    creatures: friends,
    realm,
    ...(keeperOn ? { keeper: { avatar, equipped } } : {}),
  };
  if (picture) {
    return (
      <View style={styles.screen}>
        <View style={styles.dusk} />
        <OnStage
          scene={scene}
          title={t('photo.print.ready')}
          onBack={nav.back}
          footer={
            <PrintActions
              working={working}
              refused={refused}
              onAnother={goOn}
              onKeep={() => void handOver('keep')}
              onShow={() => void handOver('show')}
            />
          }
        >
          <Print uri={picture.uri} tall={picture.tall} />
        </OnStage>
      </View>
    );
  }

  const push = (x: number, y: number) => () => {
    const before = stickers.find(({ id }) => id === chosen);
    if (!before) return;
    const next = move(stickers, before.id, { x: x * PUSH, y: y * PUSH }, tall);
    setStickers(next);
    const after = next.find(({ id }) => id === before.id)!;
    if (cornerOf(after, tall) !== cornerOf(before, tall)) AccessibilityInfo.announceForAccessibility(whereIs(after));
  };
  /** The room is chosen, and the camera waits for a finger. */
  const opens = place === 'room' && !room.open;
  /** Two more names would cut the shelf in half there, so the corner that closes the camera leads into the room and back to the globe. */
  const low = height < LOW;
  const globeName = globe?.name ?? t('photo.tabs.globe');
  const arrows = !opens && chosen !== null && (bigButtons || reader);
  return (
    <OnStage
      scene={scene}
      title={t('photo.title')}
      onBack={nav.back}
      action={
        room.open ? (
          <IconButton
            icon="sign-close"
            label={t('ar.button.leave')}
            feeling="close"
            onPress={room.leave}
            testID="photo-leave-room"
          />
        ) : low && room.can ? (
          <IconButton
            icon={opens ? 'globe' : 'room'}
            label={opens ? globeName : t('ar.button.room')}
            onPress={() => (opens ? setWish('globe') : void goIn())}
            testID="photo-where"
          />
        ) : null
      }
      under={
        room.open ? (
          <RoomSigns room={room} small />
        ) : room.can && !low ? (
          <Segmented
            label={t('photo.where')}
            value={place}
            choices={[
              { id: 'room', icon: 'room', label: t('ar.button.room') },
              { id: 'globe', icon: 'globe', label: globeName },
            ]}
            onChange={(next) => (next === 'room' ? void goIn() : setWish('globe'))}
            testID="photo-where"
          />
        ) : null
      }
      panel={
        <>
          <Segmented
            label={t('photo.choose')}
            value={tab}
            choices={TABS.filter(({ id }) => id !== 'globe' || place === 'globe').map(({ id, icon }) => ({
              id,
              icon,
              label: t(`photo.tabs.${id}`),
            }))}
            onChange={(next) => {
              setTab(next);
              setChosen(null);
            }}
          />
          <View style={[styles.shelf, { height: plate + SPACE.small }]} testID="photo-panel">
            {arrows ? (
              <View style={styles.arrows}>
                <IconButton icon="sign-left" label={t('photo.left')} onPress={push(-1, 0)} />
                <IconButton icon="sign-up" label={t('photo.up')} onPress={push(0, -1)} />
                <IconButton icon="sign-down" label={t('photo.down')} onPress={push(0, 1)} />
                <IconButton icon="sign-right" label={t('photo.right')} onPress={push(1, 0)} />
              </View>
            ) : tab === 'friends' ? (
              <FriendsShelf
                uids={shelf}
                guests={here}
                keeper={place === 'room' ? null : keeperOn}
                last={last}
                onFriend={(uid) => {
                  setGuests(invite(here, uid));
                  setLast(uid);
                }}
                onKeeper={() => {
                  setWithKeeper(!keeperOn || here.length === 0);
                  setLast('keeper');
                }}
              />
            ) : tab === 'globe' ? (
              <GlobesShelf realm={realm} onRealm={setRealm} />
            ) : tab === 'stickers' ? (
              <StickersShelf onSticker={glue} />
            ) : (
              <FramesShelf frame={frame} realm={globe} onFrame={hang} />
            )}
          </View>
        </>
      }
      footer={
        <View style={[styles.foot, leftHanded && styles.mirrored]}>
          {opens ? null : (
            <View style={styles.beside}>
              {arrows ? (
                // the shelf comes back, for the next sticker
                <IconButton
                  icon="sign-check"
                  label={t('common.button.done')}
                  onPress={() => setChosen(null)}
                  testID="sticker-done"
                />
              ) : null}
            </View>
          )}
          {opens ? (
            <Button
              label={t('ar.button.open')}
              icon="camera"
              size="big"
              onPress={() => void goIn()}
              style={styles.opener}
              testID="photo-open-camera"
            />
          ) : (
            // nobody takes a picture of an empty carpet
            <Shutter
              label={t('photo.take')}
              busy={busy}
              waits={room.open && !room.there}
              onPress={() => void shoot()}
            />
          )}
          <View style={styles.beside}>
            <IconButton icon="emote-hi" label={t('photo.pose')} onPress={everybodyMoves} testID="photo-pose" />
          </View>
        </View>
      }
    >
      <Window
        glass={glass}
        onShape={shape}
        hill={noPicture && globe ? hill : null}
        frame={frame}
        accent={accent}
        stickers={stickers}
        chosen={chosen}
        onChoose={setChosen}
        onMove={(id, by) => setStickers((old) => move(old, id, by, tall))}
        onResize={(id) => setStickers((old) => resize(old, id, tall))}
        onPeel={(id) => {
          setStickers((old) => peel(old, id));
          setChosen(null);
        }}
        onFriend={(key) => (key === KEEPER ? wave() : pose(key))}
      />
    </OnStage>
  );
}

/** The one big button. Not the usual one: everybody knows how a camera looks. */
interface ShutterProps {
  label: string;
  busy: boolean;
  /** There is nobody to see yet. */
  waits: boolean;
  onPress: () => void;
}
function Shutter({ label, busy, waits, onPress }: ShutterProps) {
  const { accent } = useTheme();
  const { height } = useWindowDimensions();
  const size = height < LOW ? TOUCH_BIG : 84;
  return (
    <Toy
      label={label}
      onPress={onPress}
      colour={accent}
      round={size / 2}
      thick={8}
      disabled={busy || waits}
      state={{ busy }}
      feeling={null}
      style={{ width: size, height: size + 8 }}
      testID="photo-take"
    >
      {busy ? (
        <ActivityIndicator color={accent.on} size="large" />
      ) : (
        <Icon name="sign-camera" size={Math.round(size * 0.55)} />
      )}
    </Toy>
  );
}

/** Changes when stickers of friends have arrived on the phone. */
let arrivals = 0;
function usePictures(): number {
  return useSyncExternalStore(
    (listener) =>
      services.assets.onChange(() => {
        arrivals++;
        listener();
      }),
    () => arrivals,
  );
}

function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // a browser cannot know it and always says yes
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setOn);
    const listening = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => listening?.remove();
  }, []);
  return on;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  dusk: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(43,37,64,0.45)' },
  shelf: { justifyContent: 'center' },
  arrows: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.small },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.large },
  mirrored: { flexDirection: 'row-reverse' },
  beside: { width: TOUCH, alignItems: 'center' },
  opener: { flex: 1 },
});
