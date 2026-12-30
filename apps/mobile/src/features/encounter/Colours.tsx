import type { Species } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { StageCue } from '../../contracts/stage.ts';
import { COLOURS } from '../../meet/index.ts';
import { services } from '../../services/index.ts';
import { colours, RibbonTitle, SPACE, Tag, useText, useTheme } from '../../ui/index.ts';
import type { Purified } from './beats.ts';

export interface ColoursProps {
  species: Species;
  friend: Purified;
  /** Key of the friend on the stage. */
  creature: string;
  /** The theme of the globe. It comes back when the Mist bursts. */
  music: MusicId | null;
  cue(cue: StageCue): void;
  onEnd(): void;
}

/** Nobody says a word. Then the Mist bursts, the colours are back, and it has a name. */
export function Colours({ species, friend, creature, music, cue, onEnd }: ColoursProps) {
  const t = useText();
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  // the longest name is 13 letters
  const scale = Math.min(1.8, Math.max(1.15, width / 270));
  const [named, setNamed] = useState(false);
  const [open, setOpen] = useState(false);
  const latest = useRef({ species, friend, creature, music, cue, onEnd });
  latest.current = { species, friend, creature, music, cue, onEnd };

  useEffect(() => {
    const { audio, haptics } = services;
    const now = latest.current;
    const at = (ms: number, then: () => void) => setTimeout(then, ms);
    audio.music(null);
    const timers = [
      at(COLOURS.silence, () => now.cue({ cue: 'trueColours', tint: now.species.tint })),
      at(COLOURS.burst, () => {
        audio.play('mist-clears');
        audio.play('true-colours');
        haptics.play('medium');
      }),
      at(COLOURS.burst + 900, () => audio.music(now.music, { wonder: 1 })),
      at(COLOURS.touch, () => setOpen(true)),
      at(COLOURS.name, () => {
        setNamed(true);
        audio.play(`ribbon-${now.friend.grade}`);
        haptics.play('success');
      }),
      at(COLOURS.trick, () => {
        now.cue({ cue: 'trick', key: now.creature, trick: now.species.trick.id });
        audio.play('voice-happy');
      }),
      at(COLOURS.end, () => latest.current.onEnd()),
    ];
    return () => {
      for (const timer of timers) clearTimeout(timer);
      audio.music(now.music, { wonder: 1 });
    };
  }, []);

  return (
    <Pressable
      style={styles.all}
      disabled={!open}
      onPress={onEnd}
      accessibilityRole="button"
      accessibilityLabel={t('common.button.next')}
      testID="encounter-on"
    >
      {named ? (
        <Animated.View
          style={styles.name}
          testID="encounter-name"
          entering={calm ? FadeIn.duration(300) : ZoomIn.springify().damping(12).stiffness(190)}
          accessibilityLiveRegion="assertive"
        >
          <View style={{ transform: [{ scale }] }}>
            <RibbonTitle title={species.name} colour={species.tint[0]} />
          </View>
          <View>
            <Tag label={t(`common.grade.${friend.grade}`)} icon="spark" colour={colours.honey} />
          </View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center' },
  name: { alignItems: 'center', gap: SPACE.large, paddingBottom: SPACE.huge },
});
