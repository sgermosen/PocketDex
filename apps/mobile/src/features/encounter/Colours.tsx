import type { Species } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { StageCue } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { RibbonTitle, SPACE, Tag, useText, useTheme } from '../../ui/index.ts';
import type { Purified } from './beats.ts';
import { COLOURS } from './pace.ts';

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
      testID="encounter-colours"
    >
      {named ? (
        <Animated.View
          style={styles.name}
          entering={calm ? FadeIn.duration(300) : ZoomIn.springify().damping(12).stiffness(190)}
          accessibilityLiveRegion="assertive"
        >
          <RibbonTitle title={species.name} colour={species.tint[0]} />
          <View style={styles.grade}>
            <Tag label={t(`common.grade.${friend.grade}`)} icon="spark" />
          </View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center' },
  name: { alignItems: 'center', gap: SPACE.small, paddingBottom: SPACE.huge },
  grade: { alignItems: 'center' },
});
