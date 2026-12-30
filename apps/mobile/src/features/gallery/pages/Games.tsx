import { rawContent } from '@game/content';
import type { MiniGameId, MoodId, Profile, Rarity } from '@game/core';
import { MINI_GAMES, miniGameFor, RARITIES } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SoothingGame } from '../../../games/index.ts';
import { Middle, Painted, usePainted } from '../../../meet/index.ts';
import { useArrived } from '../../../nav/index.ts';
import { OnStage, useStageMissing } from '../../../stage/index.ts';
import { Button, IconButton, Segmented, SPACE, Words } from '../../../ui/index.ts';

const moods = Object.keys(MINI_GAMES) as MoodId[];
const HELPERS: Array<{ id: Profile['helper']; label: string }> = [
  { id: 'little', label: 'Little' },
  { id: 'classic', label: 'Classic' },
  { id: 'explorer', label: 'Explorer' },
];
const creatureOf = (mood: MoodId) =>
  rawContent.species.find((one) => one.mood === mood && one.stage === 1) ?? rawContent.species[0]!;

/** Every soothing game as the meeting plays it. 'games/warm-heart' and 'games/statue/little/epic' begin at once. */
export function Games({ first = '' }: { first?: string | undefined }) {
  const wanted = first.split('/');
  const begins = moods.find((one) => MINI_GAMES[one] === wanted[0]);
  const [mood, setMood] = useState<MoodId>(begins ?? 'grumpy');
  const [helper, setHelper] = useState(HELPERS.find(({ id }) => id === wanted[1])?.id ?? 'classic');
  const [rarity, setRarity] = useState<Rarity>(RARITIES.find((one) => one === wanted[2]) ?? 'common');
  const [playing, setPlaying] = useState(begins !== undefined);
  const [share, setShare] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const missing = useStageMissing();
  const arrived = useArrived();
  const moves = usePainted();
  const [room, setRoom] = useState<{ middle: number; height: number } | null>(null);
  const species = creatureOf(mood);
  const game: MiniGameId = MINI_GAMES[mood];
  const mist = 0.75 - share * 0.1;

  const chooser = (
    <>
      <View style={styles.row}>
        {moods.map((one) => (
          <IconButton
            key={one}
            icon={`mood-${one}`}
            label={MINI_GAMES[one]}
            size={60}
            held={one === mood}
            onPress={() => setMood(one)}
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
      {missing ? <Painted species={species} prismatic={false} mist={mist} moves={moves} room={room} /> : null}
      <OnStage
        scene={{ kind: 'encounter', creature: { key: 'gallery', speciesId: species.id }, mist, realm: 'cozy-hollow' }}
        panel={playing ? undefined : chooser}
      >
        {arrived ? <Middle onRoom={setRoom} /> : null}
      </OnStage>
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
