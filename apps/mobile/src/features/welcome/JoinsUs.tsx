import type { Species } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { StageCue } from '../../contracts/stage.ts';
import { COLOURS, pauseFor } from '../../meet/index.ts';
import { services } from '../../services/index.ts';
import { RibbonTitle, SPACE, say, useText, useTheme } from '../../ui/index.ts';
import { PACE } from './meeting.ts';

export interface JoinsUsProps {
  species: Species;
  /** Key of the friend on the stage. */
  creature: string;
  /** Falls silent for a breath, and comes back when the Mist bursts. */
  music: MusicId | null;
  cue(cue: StageCue): void;
  onEnd(): void;
}

/** The ribbon is tied. Nobody says a word, the Mist bursts, the colours are back, and somebody comes along. */
export function JoinsUs({ species, creature, music, cue, onEnd }: JoinsUsProps) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const [named, setNamed] = useState(false);
  const [open, setOpen] = useState(false);
  const joined = t('onboarding.meeting.joined', { name: species.name });
  const latest = useRef({ species, creature, music, cue, onEnd, joined, readAloud, language });
  latest.current = { species, creature, music, cue, onEnd, joined, readAloud, language };

  useEffect(() => {
    const { audio, haptics } = services;
    const now = latest.current;
    const at = (ms: number, then: () => void) => setTimeout(then, ms);
    let quiet: (() => void) | undefined;
    audio.music(null);
    const timers = [
      at(COLOURS.silence, () => now.cue({ cue: 'trueColours', tint: now.species.tint })),
      at(COLOURS.burst, () => {
        audio.play('mist-clears');
        audio.play('true-colours');
        haptics.play('medium');
      }),
      at(COLOURS.burst + 900, () => audio.music(now.music, { wonder: 1 })),
      at(COLOURS.name, () => {
        setNamed(true);
        haptics.play('success');
        if (now.readAloud) quiet = say({ text: now.joined, language: now.language });
      }),
      at(COLOURS.name + PACE.seen, () => setOpen(true)),
      at(COLOURS.trick, () => {
        now.cue({ cue: 'trick', key: now.creature, trick: now.species.trick.id });
        audio.play('voice-happy');
      }),
      // a sentence that is read to somebody is never cut off
      at(Math.max(COLOURS.end, now.readAloud ? COLOURS.name + pauseFor(now.joined) : 0), () => latest.current.onEnd()),
    ];
    return () => {
      for (const timer of timers) clearTimeout(timer);
      quiet?.();
      audio.music(now.music, { wonder: 1 });
    };
  }, []);

  return (
    <>
      <Pressable
        style={StyleSheet.absoluteFill}
        disabled={!open}
        onPress={onEnd}
        accessibilityRole="button"
        accessibilityLabel={t('common.button.next')}
        testID="meeting-on"
      />
      {/* beside the button and not inside of it: there a screen reader would not say who comes along */}
      <View style={styles.all} pointerEvents="none" accessibilityLiveRegion="assertive">
        {named ? (
          <Animated.View
            style={styles.name}
            entering={calm ? FadeIn.duration(300) : ZoomIn.springify().damping(12).stiffness(190)}
          >
            <RibbonTitle title={joined} colour={species.tint[0]} />
          </Animated.View>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center' },
  name: { alignItems: 'center', paddingBottom: SPACE.huge, paddingHorizontal: SPACE.normal },
});
