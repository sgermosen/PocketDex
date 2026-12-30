import type { EmoteId } from '@game/core';
import { EMOTES } from '@game/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useParty } from '../../../state/index.ts';
import { Card, Icon, IconButton, ROUND, SPACE, TOUCH, Toy, toyColour, useText, useTheme } from '../../../ui/index.ts';

/** One picture has to be seen before the next one comes. */
const RESTS_MS = 1_500;

/** Sends a picture, and rests for a moment. The own one comes back from the server like everybody else's. */
export function useSending(): { rests: boolean; send(id: EmoteId): void } {
  const [rests, setRests] = useState(false);
  useEffect(() => {
    if (!rests) return;
    const timer = setTimeout(() => setRests(false), RESTS_MS);
    return () => clearTimeout(timer);
  }, [rests]);
  return {
    rests,
    send(id) {
      if (rests) return;
      setRests(true);
      useParty.getState().emote(id);
    },
  };
}

/** The heart turns into a cross under the finger. Children touch twice, and the second touch must not take the pictures away again. */
const JUST_OPEN_MS = 450;

/** Are the twelve pictures there? */
export function useTray(): { open: boolean; toggle(): void; close(): void } {
  const [open, setOpen] = useState(false);
  const since = useRef(0);
  const close = useCallback(() => setOpen(false), []);
  return {
    open,
    toggle() {
      const now = performance.now();
      if (now - since.current < JUST_OPEN_MS) return;
      since.current = now;
      setOpen(!open);
    },
    close,
  };
}

/** Twelve pictures instead of words: nobody can write anything to somebody here. */
export function EmoteGrid({
  rests,
  wide = false,
  onSend,
}: {
  rests: boolean;
  /** Six in a row instead of four. */
  wide?: boolean;
  onSend(id: EmoteId): void;
}) {
  const t = useText();
  const { accent } = useTheme();
  const colour = toyColour('secondary', accent);
  return (
    <View style={styles.grid}>
      {EMOTES.map((id) => (
        <View key={id} style={[styles.cell, wide && styles.six]}>
          <Toy
            label={t(`common.emote.${id}`)}
            colour={colour}
            round={ROUND.medium}
            thick={5}
            disabled={rests}
            onPress={() => onSend(id)}
            style={styles.picture}
            testID={`send-${id}`}
          >
            <Icon name={`emote-${id}`} size={34} />
          </Toy>
        </View>
      ))}
    </View>
  );
}

export function EmoteButton({ open, rests, onPress }: { open: boolean; rests: boolean; onPress(): void }) {
  const t = useText();
  return (
    <IconButton
      icon={open ? 'sign-close' : 'emote-heart'}
      label={t(open ? 'together.emote.close' : 'together.emote.open')}
      disabled={rests && !open}
      onPress={onPress}
      testID="emotes"
    />
  );
}

/** The pictures on a card of their own. It closes with the first one, so that the table is seen again. */
export function EmoteTray({ style, onSend }: { style?: StyleProp<ViewStyle>; onSend(id: EmoteId): void }) {
  const { calm } = useTheme();
  return (
    <Animated.View
      entering={calm ? FadeIn.duration(150) : ZoomIn.duration(180)}
      exiting={FadeOut.duration(120)}
      style={[styles.tray, style]}
      testID="emote-tray"
    >
      <Card style={styles.card}>
        <EmoteGrid rests={false} onSend={onSend} />
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: SPACE.small },
  /** Four in a row: twelve make three whole rows. */
  cell: { width: '25%', alignItems: 'center' },
  six: { width: `${100 / 6}%` },
  picture: { width: TOUCH + 4, height: TOUCH },
  tray: { zIndex: 8, maxWidth: 340 },
  card: { padding: SPACE.medium },
});
