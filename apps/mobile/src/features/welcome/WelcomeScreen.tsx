import { ONBOARDED_FLAG } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { nav, useAwake, useLeaveGuard, useMusic } from '../../nav/index.ts';
import { useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { FirstMoments, SpokenTitle, useText, useTheme } from '../../ui/index.ts';
import { Attic } from './Attic.tsx';
import type { Beat } from './beats.ts';
import { BEAT_FLAG, beatBefore, beatOf } from './beats.ts';
import { Door } from './Door.tsx';
import { FirstMeeting } from './FirstMeeting.tsx';
import { FriendsToChoose } from './FriendsToChoose.tsx';
import type { Draft } from './keeper.ts';
import { UNTOUCHED } from './keeper.ts';
import { Lantern } from './Lantern.tsx';
import { ShelfStory } from './ShelfStory.tsx';
import { TheKeeper } from './TheKeeper.tsx';
import { WhoPlays } from './WhoPlays.tsx';

interface Progress {
  /** null = nobody has said an age yet. */
  who: string | null;
  beat: Beat;
  /** Wick is awake. It does not fall asleep again when somebody goes back. */
  lit: boolean;
  draft: Draft;
  /** The friend that was touched last in beat 5. */
  friend: string | null;
  /** From the ribbon on there is no way back: the colours are coming. */
  tied: boolean;
}

function beginWith(who: string | null): Progress {
  const { phase, player } = useGame.getState();
  const beat = beatOf({ phase, flags: player.flags });
  return { who, beat, lit: beat > 1, draft: UNTOUCHED, friend: null, tied: false };
}

/** What a screen reader calls the beats 1 to 7. */
const SCENES = ['lantern', 'who', 'keeper', 'story', 'friends', 'meeting', 'door'] as const;
/** Afterwards the welcome is in the globe, and then at the door. */
const LAST_IN_THE_ATTIC = 5;

/** The first five minutes of the game in seven beats. One screen, so that "back" goes one beat back and nobody gets lost between them. */
export function WelcomeScreen() {
  const t = useText();
  const { calm } = useTheme();
  const missing = useStageMissing();
  const who = useGame((g) => (g.phase === 'playing' ? g.player.id : null));
  const guest = useGame((g) => g.player.guest);
  const tune = useGame((g) => g.content.realmById.get(g.player.realm)?.theme.music) as MusicId | undefined;
  const [now, setNow] = useState(() => beginWith(who));
  /** For the painted attic: where the lantern, the keeper or the globe of this beat stands. */
  const [foot, setFoot] = useState<number | null>(null);
  // somebody has said an age, a phone was paired with a child, or a player was erased
  if (now.who !== who) setNow(beginWith(who));
  const { beat, lit, draft, friend, tied } = now;
  const species = useGame((g) => (friend ? g.content.speciesById.get(friend) : undefined));

  const change = useCallback((step: Partial<Progress>) => setNow((before) => ({ ...before, ...step })), []);
  const go = useCallback((next: Beat) => change({ beat: next }), [change]);

  const before = beatBefore(beat, guest);
  useLeaveGuard(
    before === null
      ? null
      : () => {
          if (!tied) go(before);
          return false;
        },
  );
  useAwake();
  // the first beat decides itself when the music begins
  useMusic(beat === 1 ? null : beat < 4 ? 'main-theme' : (tune ?? null), beat === 6 ? 1 : 0);
  useEffect(() => {
    if (beat !== 4 && beat !== 5) return;
    const { player, run } = useGame.getState();
    if (player.flags[BEAT_FLAG] !== beat) run({ type: 'flag', key: BEAT_FLAG, value: beat });
  }, [beat]);

  /** Navigate first: with the flag the welcome is over, and what it has opened must be there already. */
  const leave = (walk: boolean): void => {
    if (walk) {
      nav.reset('globe');
      nav.push('handshake');
    } else nav.reset(nav.has('garden') ? 'garden' : 'globe');
    useGame.getState().run({ type: 'flag', key: ONBOARDED_FLAG, value: 1 });
  };

  return (
    <View style={styles.all} pointerEvents="box-none">
      {missing && beat <= LAST_IN_THE_ATTIC ? <Attic lit={lit} globe={beat !== 4} foot={foot} /> : null}
      <Animated.View
        key={beat}
        style={styles.all}
        entering={FadeIn.duration(calm ? 160 : 340)}
        pointerEvents="box-none"
        testID={`beat-${beat}`}
      >
        <SpokenTitle>{t(`onboarding.scene.${SCENES[beat - 1]!}`)}</SpokenTitle>
        {beat === 1 ? (
          <Lantern lit={lit} onLight={() => change({ lit: true })} onNext={() => go(2)} onFoot={setFoot} />
        ) : beat === 2 ? (
          <WhoPlays onChosen={() => go(3)} onFoot={setFoot} />
        ) : beat === 3 ? (
          <TheKeeper draft={draft} onChange={(next) => change({ draft: next })} onDone={() => go(4)} onFoot={setFoot} />
        ) : beat === 4 ? (
          <ShelfStory onDone={() => go(5)} onFoot={setFoot} />
        ) : beat === 7 ? (
          <Door onLeave={leave} />
        ) : beat === 6 && species ? (
          <FirstMeeting
            species={species}
            music={tune ?? null}
            onTied={() => change({ tied: true })}
            onDone={() => change({ beat: 7, tied: false })}
          />
        ) : (
          <FriendsToChoose
            friend={friend}
            onTouch={(id) => change({ friend: id })}
            onDone={() => go(6)}
            onFoot={setFoot}
          />
        )}
      </Animated.View>
      {/* where the big button was lies the page about privacy now, or the picture of somebody */}
      <FirstMoments key={`from ${beat}`} />
    </View>
  );
}

const styles = StyleSheet.create({ all: { flex: 1 } });
