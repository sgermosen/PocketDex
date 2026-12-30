/** The four shelves below the picture: who, where, what is glued on, and the frame. */
import type { AvatarLook, RealmDef, RealmId } from '@game/core';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import { Drawn, KeeperMedallion, Plate, Portrait, Shelf, useText } from '../../ui/index.ts';
import type { FrameId } from './frames.ts';
import { FRAMES, frameMarks } from './frames.ts';
import { Marks } from './Marks.tsx';
import { backdropOf, globeDrawing, HORIZON, KEEPER } from './painted.ts';
import type { StickerIcon } from './picture.ts';
import { STICKERS, stickerDrawing } from './picture.ts';

/** Every plate has the same size on every shelf: the picture above must not change its shape when another shelf comes. */
export const usePlate = (): number => (useWindowDimensions().height < 620 ? 56 : 74);

export interface FriendsShelfProps {
  /** In the order in which they stood there when the screen was opened. */
  uids: readonly string[];
  guests: readonly string[];
  /** null = the keeper cannot be on this picture. */
  keeper: boolean | null;
  /** Whoever was touched last comes to the middle. */
  last: string | null;
  onFriend: (uid: string) => void;
  onKeeper: () => void;
}
export function FriendsShelf({ uids, guests, keeper, last, onFriend, onKeeper }: FriendsShelfProps) {
  const t = useText();
  const plate = usePlate();
  const { avatar } = useGame((g) => g.player.profile);
  const creatures = useGame((g) => g.player.creatures);
  const speciesById = useGame((g) => g.content.speciesById);
  const everybody = useMemo(
    () => [
      ...(keeper === null ? [] : [KEEPER]),
      ...uids.filter((uid) => speciesById.has(creatures[uid]?.speciesId ?? '')),
    ],
    [keeper === null, uids, creatures, speciesById],
  );
  return (
    <Shelf
      items={everybody}
      keyOf={(uid) => uid}
      chosen={last}
      plate={plate}
      label={t('photo.tabs.friends')}
      role="list"
      draw={(uid) => {
        const one = creatures[uid];
        const species = one && speciesById.get(one.speciesId);
        const on = one ? guests.includes(uid) : keeper === true;
        return (
          <Plate
            label={one ? (one.nickname ?? species?.name ?? '') : t('photo.me')}
            role="checkbox"
            selected={on}
            tick={on}
            onPress={() => (one ? onFriend(uid) : onKeeper())}
            style={{ height: plate }}
          >
            <View aria-hidden>
              {species ? (
                <Portrait species={species} prismatic={one.prismatic} size={plate - 14} />
              ) : (
                <Me avatar={avatar} size={plate - 16} label={t('photo.me')} />
              )}
            </View>
          </Plate>
        );
      }}
    />
  );
}
const Me = ({ avatar, size, label }: { avatar: AvatarLook; size: number; label: string }) => (
  <KeeperMedallion avatar={avatar} size={size} label={label} />
);

export function GlobesShelf({ realm, onRealm }: { realm: RealmId; onRealm: (id: RealmId) => void }) {
  const t = useText();
  const plate = usePlate();
  const realms = useGame((g) => g.content.realms);
  const mine = useGame((g) => g.player.realms);
  const awake = useMemo(
    () =>
      realms.filter(({ id }) => id === realm || mine[id]?.unlocked).map((one) => ({ one, look: globeDrawing(one) })),
    [realms, mine, realm],
  );
  return (
    <Shelf
      items={awake}
      keyOf={({ one }) => one.id}
      chosen={realm}
      plate={plate}
      label={t('photo.tabs.globe')}
      draw={({ one, look }) => (
        <Plate label={one.name} selected={one.id === realm} onPress={() => onRealm(one.id)} style={{ height: plate }}>
          <Drawn drawing={look} size={plate - 16} />
        </Plate>
      )}
    />
  );
}

export function StickersShelf({ onSticker }: { onSticker: (icon: StickerIcon) => void }) {
  const t = useText();
  const plate = usePlate();
  return (
    <Shelf
      items={STICKERS}
      keyOf={(icon) => icon}
      plate={plate}
      label={t('photo.tabs.stickers')}
      role="list"
      draw={(icon) => (
        <Plate
          label={t(`photo.sticker.${icon}`)}
          role="button"
          feeling={null}
          onPress={() => onSticker(icon)}
          style={{ height: plate }}
        >
          <Drawn drawing={stickerDrawing(icon)} size={plate - 10} />
        </Plate>
      )}
    />
  );
}

/** Every frame hangs there as it will look, around a little piece of the globe. */
export function FramesShelf({
  frame,
  realm,
  onFrame,
}: {
  frame: FrameId;
  realm: RealmDef | undefined;
  onFrame: (id: FrameId) => void;
}) {
  const t = useText();
  const plate = usePlate();
  const theme = realm?.theme;
  const looks = useMemo(() => {
    if (!theme) return [];
    const { far, near } = backdropOf(theme, 1);
    return FRAMES.map((id) => ({ id, marks: [...far, ...near, ...frameMarks(id, 1, theme.accent)] }));
  }, [theme]);
  const size = plate - 18;
  return (
    <Shelf
      items={looks}
      keyOf={({ id }) => id}
      chosen={frame}
      plate={plate}
      label={t('photo.tabs.frame')}
      draw={({ id, marks }) => (
        <Plate
          label={t(`photo.frame.${id}`)}
          selected={id === frame}
          onPress={() => onFrame(id)}
          style={{ height: plate }}
        >
          <View
            style={[
              styles.little,
              {
                width: size,
                height: size,
                backgroundImage: `linear-gradient(to bottom, ${theme?.sky[0]} 0%, ${theme?.sky[1]} ${HORIZON * 100}%)`,
              },
            ]}
          >
            <Marks marks={marks} width={size} tall={1} />
          </View>
        </Plate>
      )}
    />
  );
}

const styles = StyleSheet.create({ little: { borderRadius: 5, overflow: 'hidden' } });
