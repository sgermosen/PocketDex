import { StyleSheet, View } from 'react-native';
import { create } from 'zustand';
import type { EffectProps } from './Celebrations.tsx';
import { Confetti, HeartsFlow, LightBurst, MistPuffs } from './Celebrations.tsx';

const EFFECTS = {
  confetti: Confetti,
  burst: LightBurst,
  hearts: HeartsFlow,
  puffs: MistPuffs,
} as const satisfies Record<string, React.ComponentType<EffectProps>>;
export type FxKind = keyof typeof EFFECTS;
interface Playing extends Pick<EffectProps, 'at' | 'tints'> {
  id: number;
  kind: FxKind;
}

/** More than two celebrations at once are noise, for the eyes and for the phone. */
const MOST = 2;
const useStage = create<{ playing: Playing[] }>(() => ({ playing: [] }));
let nextId = 1;

/** Plays an effect over the whole screen, from anywhere: playFx('hearts', { at: { x, y } }). It goes away by itself. */
export const playFx = (kind: FxKind, options: Pick<EffectProps, 'at' | 'tints'> = {}): void =>
  useStage.setState(({ playing }) => ({ playing: [...playing, { ...options, kind, id: nextId++ }].slice(-MOST) }));
export const clearFx = (): void => useStage.setState({ playing: [] });

/** Mounted once by App.tsx. */
export function FxHost() {
  const playing = useStage((state) => state.playing);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {playing.map(({ id, kind, ...options }) => {
        const Effect = EFFECTS[kind];
        return (
          <Effect
            key={id}
            {...options}
            onDone={() => useStage.setState((state) => ({ playing: state.playing.filter((one) => one.id !== id) }))}
          />
        );
      })}
    </View>
  );
}
