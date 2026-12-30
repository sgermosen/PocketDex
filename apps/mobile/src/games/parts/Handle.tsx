import { View } from 'react-native';
import type { Spot } from '../room.ts';

export interface HandleProps {
  at: Spot;
  size: number;
  label: string;
  /** For something that is held: a double tap lays the hand down, the next one lifts it. */
  held?: boolean;
  onPress(): void;
}

/** The toy of a game for a screen reader. Nobody can see it, and a finger goes through it to the glass. */
export const Handle = ({ at, size, label, held, onPress }: HandleProps) => (
  <View
    style={{ position: 'absolute', left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }}
    accessible
    accessibilityRole={held === undefined ? 'button' : 'switch'}
    accessibilityLabel={label}
    aria-checked={held}
    accessibilityActions={[{ name: 'activate' }]}
    onAccessibilityAction={onPress}
    pointerEvents="none"
  />
);
