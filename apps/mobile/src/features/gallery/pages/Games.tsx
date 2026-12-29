import { rawContent } from '@game/content';
import type { MiniGameId, MoodId, Profile, Rarity } from '@game/core';
import { MINI_GAMES, miniGameFor, RARITIES } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SoothingGame } from '../../../games/index.ts';
import { OnStage } from '../../../stage/index.ts';
import { Button, IconButton, MoodFace, Portrait, Segmented, SPACE, Words } from '../../../ui/index.ts';

const moods = Object.keys(MINI_GAMES) as MoodId[];
const HELPERS: Array<{ id: Profile['helper']; label: string }> = [
  { id: 'little', label: 'Little' },
  { id: 'classic', label: 'Classic' },
  { id: 'explorer', label: 'Explorer' },
];
const moodOf = (game: string | undefined): MoodId | undefined => moods.find((mood) => MINI_GAMES[mood] === game);
const creatureOf = (mood: MoodId) =>
  rawContent.species.find((one) => one.mood === mood && one.stage === 1) ?? rawContent.species[0]!;

/** Every soothing game as the meeting plays it. 'games/warm-heart' begins at once, otherwise it can be chosen first. */
export function Games({ first }: { first?: string | undefined }) {
  const [mood, setMood] = useState<MoodId>(moodOf(first) ?? 'grumpy');
  const [helper, setHelper] = useState<Profile['helper']>('classic');
  const [rarity, setRarity] = useState<Rarity>('common');
  const [playing, setPlaying] = useState(moodOf(first) !== undefined);
  const [share, setShare] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const species = creatureOf(mood);
  const game: MiniGameId = MINI_GAMES[mood];

  const chooser = (
    <>
      <View style={styles.row}>
        {moods.map((one) => (
          <MoodFace
            key={one}
            mood={one}
            label={MINI_GAMES[one]}
            size={56}
            onPress={() => setMood(one)}
            state={one === mood ? 'right' : 'open'}
          />
        ))}
      </View>
      <Segmented label="Helper" choices={HELPERS} value={helper} onChange={setHelper} />
      <View style={styles.row}>
        {RARITIES.map((one) => (
          <IconButton
            key={one}
            icon={`button-${one}`}
            label={one}
            size={48}
            held={one === rarity}
            onPress={() => setRarity(one)}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Button
          label="Play"
          icon="sign-play"
          onPress={() => {
            setShare(0);
            setPlaying(true);
          }}
          testID="game-play"
        />
        <Words kind="number" testID="game-score">
          {score === null ? '-' : score.toFixed(2)}
        </Words>
      </View>
    </>
  );
  return (
    <View style={styles.all}>
      <OnStage
        scene={{
          kind: 'encounter',
          creature: { key: 'gallery', speciesId: species.id },
          mist: 0.75 - share * 0.1,
          realm: 'cozy-hollow',
        }}
        instead={<Portrait species={species} look="misted" size={200} />}
        panel={playing ? undefined : chooser}
      />
      {playing ? (
        <SoothingGame
          spec={miniGameFor(mood, helper, rarity)}
          creature="gallery"
          tint={species.tint}
          seed={7}
          onProgress={setShare}
          onDone={(reached) => {
            setScore(reached);
            setPlaying(false);
          }}
          key={`${game}-${helper}-${rarity}`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small, justifyContent: 'center', alignItems: 'center' },
});
