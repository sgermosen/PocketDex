/** The ready-made effects. Mount one and it plays; give it a new key to play it again. */
import { useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { colours } from '../ui/theme/colours.ts';
import { useTheme } from '../ui/theme/theme.tsx';
import { Particles } from './Particles.tsx';
import { RECIPES } from './recipes.ts';

export interface EffectProps {
  /** Start point in the parent view. Default: the middle. */
  at?: { x: number; y: number };
  tints?: readonly string[];
  onDone?: () => void;
  style?: StyleProp<ViewStyle>;
}

const PARTY = [colours.honey, colours.coral, '#5fb7e8', '#7cc460', '#f58fb0', '#9c7be0'] as const;
const LAMP = ['#ffe2a0', '#fff3cf', '#ffd27a'] as const;
const MIST = ['#dce8f7', '#c6d6ee', '#eef4fc'] as const;
const LOVE = ['#f0566f', '#ff8fa8', '#e4574c'] as const;

/** Paper, buttons and streamers. For a finished stage or a festival, not for everyday things. */
export const Confetti = ({ tints = PARTY, ...rest }: EffectProps) => (
  <Particles recipe={RECIPES.confetti} tints={tints} {...rest} />
);

/** One warm bloom of light: true colours, a Glow-Up, a new level. */
export const LightBurst = ({ tints = LAMP, ...rest }: EffectProps) => (
  <Particles recipe={RECIPES.lightBurst} tints={tints} {...rest} />
);

/** Hearts rise from one place. */
export const HeartsFlow = ({ tints = LOVE, ...rest }: EffectProps) => (
  <Particles recipe={RECIPES.hearts} tints={tints} {...rest} />
);

/** A cloud of Mist is blown apart. */
export const MistPuffs = ({ tints = MIST, ...rest }: EffectProps) => (
  <Particles recipe={RECIPES.mistPuffs} tints={tints} {...rest} />
);

/** Quiet lights that come and go until it is unmounted. share = how many, 0-1. */
export function Sparkles({ tints, share = 0.6, ...rest }: EffectProps & { share?: number }) {
  const { realm } = useTheme();
  const own = useMemo(() => ['#ffffff', colours.honey, '#fff3cf', realm.accent], [realm.accent]);
  return <Particles recipe={RECIPES.sparkles} tints={tints ?? own} share={share} {...rest} />;
}
