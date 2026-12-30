import type { AvatarLook } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { Person } from '../../state/people.ts';
import { useText } from '../../ui/index.ts';
import { TwoHands } from './TwoHands.tsx';
import { LOWEST } from './table.ts';

/** The table before anybody lies on it: the own hand is there already, and whoever is chosen holds out a hand, too. It only takes the room that is left. */
export function EmptyTable({ other }: { other: Person | null }) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  const [room, setRoom] = useState(0);
  const seat = (name: string, avatar: AvatarLook) => ({ name, avatar, offer: null, nodded: false });
  return (
    <View style={styles.room} onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)} aria-hidden>
      {room >= LOWEST ? (
        <View style={StyleSheet.absoluteFill}>
          <TwoHands mine={seat(t('family.you'), own)} other={other && seat(t.nickname(other.nickname), other.avatar)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ room: { flexGrow: 1 } });
