/** One small game for each feeling. It fills its parent, lies over the 3D picture and leaves the middle third free for the creature. */
import type { MiniGameSpec } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { Button, useText } from '../ui/index.ts';

export interface SoothingGameProps {
  spec: MiniGameSpec;
  /** Key of the creature on the stage, for its small answers. */
  creature: string;
  /** species.tint */
  tint: readonly [string, string];
  /** The same number gives the same game. Left out: a new one every time. */
  seed?: number;
  /** 0-1, how much is done. The Mist gets a little thinner with it. */
  onProgress?(share: number): void;
  /** Exactly once, 0-1. Afterwards the game shows nothing any more. */
  onDone(score: number): void;
}

/** A stand-in until T-034 has built the eight games: one button. A new round is a new `key`. */
export function SoothingGame({ onDone }: SoothingGameProps) {
  const t = useText();
  return (
    <View style={styles.all} pointerEvents="box-none">
      <Button label={t('common.button.next')} icon="heart" onPress={() => onDone(0.6)} testID="game-enough" />
    </View>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-end', padding: 24 },
});
