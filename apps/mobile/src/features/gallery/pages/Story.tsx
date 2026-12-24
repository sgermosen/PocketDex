import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StoryPlayer } from '../../../ui/index.ts';
import { friends } from './samples.ts';

const BEATS = [
  { speaker: 'wick', face: 'surprised', text: 'Look! Over there! Did you see that? It shines!' },
  { speaker: 'nana', face: 'calm', text: 'Slowly, my little match. First we look, then we shine.' },
  { speaker: 'hurry', face: 'grumpy', text: 'No time! No time! I am already late for being late!' },
  { speaker: 'rushling', face: 'worried', text: 'It is on page eleven, Count. Page eleven is missing.' },
  { speaker: friends[2]!.id, text: 'Five more minutes...' },
  { speaker: 'narrator', text: 'And so the smallest globe in the world began to wake up.' },
] as const;

export function Story() {
  const [round, setRound] = useState(0);
  return (
    <View style={styles.scene}>
      <StoryPlayer
        key={round}
        beats={BEATS}
        speciesOf={(id) => friends.find((one) => one.id === id)}
        onDone={() => setRound((n) => n + 1)}
        onSkip={() => setRound((n) => n + 1)}
      />
    </View>
  );
}
const styles = StyleSheet.create({ scene: { flex: 1 } });
