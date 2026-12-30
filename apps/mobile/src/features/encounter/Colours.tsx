import type { Species } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { StageCue } from '../../contracts/stage.ts';
import { COLOURS, pauseFor } from '../../meet/index.ts';
import { services } from '../../services/index.ts';
import { colours, Live, RibbonTitle, SPACE, Tag, toSay, useReader, useText, useTheme } from '../../ui/index.ts';
import type { Purified } from './beats.ts';
import { Onward } from './Onward.tsx';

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
  const grade = t(`common.grade.${friend.grade}`);
  /** For the reader of a phone. Our own voice waits for the card: here the music is everything. */
  const says = toSay(species.name, grade);
  const listens = useReader();
  const latest = useRef({ species, friend, creature, music, cue, onEnd, says, listens });
  latest.current = { species, friend, creature, music, cue, onEnd, says, listens };

  useEffect(() => {
    const { audio, haptics } = services;
    const now = latest.current;
    const at = (ms: number, then: () => void) => setTimeout(then, ms);
    let silent = true;
    audio.music(null);
    const play = () => {
      if (silent) audio.music(now.music, { wonder: 1 });
      silent = false;
    };
    const timers = [
      at(COLOURS.silence, () => now.cue({ cue: 'trueColours', tint: now.species.tint })),
      at(COLOURS.burst, () => {
        audio.play('mist-clears');
        audio.play('true-colours');
        haptics.play('medium');
      }),
      at(COLOURS.burst + 900, play),
      at(COLOURS.name, () => {
        setNamed(true);
        audio.play(`ribbon-${now.friend.grade}`);
        haptics.play('success');
      }),
      at(COLOURS.trick, () => {
        now.cue({ cue: 'trick', key: now.creature, trick: now.species.trick.id });
        audio.play('voice-happy');
      }),
      // a sentence that is read to somebody is never cut off
      at(Math.max(COLOURS.end, now.listens ? COLOURS.name + pauseFor(now.says) : 0), () => latest.current.onEnd()),
    ];
    return () => {
      for (const timer of timers) clearTimeout(timer);
      play();
    };
  }, []);

  return (
    <>
      <Onward after={COLOURS.touch} onPress={onEnd} />
      {/* beside the button and not inside of it: there a screen reader would not say the name */}
      <Live style={styles.all} pointerEvents="none" says={named ? says : null} how="assertive">
        {named ? (
          <Animated.View
            style={styles.name}
            testID="encounter-name"
            entering={calm ? FadeIn.duration(300) : ZoomIn.springify().damping(12).stiffness(190)}
          >
            <View style={{ transform: [{ scale }] }}>
              <RibbonTitle title={species.name} colour={species.tint[0]} />
            </View>
            <View>
              <Tag label={grade} icon="spark" colour={colours.honey} />
            </View>
          </Animated.View>
        ) : null}
      </Live>
    </>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center' },
  name: { alignItems: 'center', gap: SPACE.large, paddingBottom: SPACE.huge },
});
