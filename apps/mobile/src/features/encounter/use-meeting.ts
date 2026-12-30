import type { Encounter, GameEvent, MoodId, Species } from '@game/core';
import { isForgotten } from '@game/core';
import { useCallback, useState } from 'react';
import type { StageCue } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { Step } from './beats.ts';
import { begin, canWait, next } from './beats.ts';

/** What the family does, the command for it, and what the rules answer. `cue` tells the picture. */
export function useMeeting(first: Encounter, species: Species, cue: (cue: StageCue) => void) {
  const run = useGame((g) => g.run);
  const [scene, setScene] = useState(() => begin(first, species.mood));
  const step = useCallback((one: Step) => setScene((now) => next(now, one)), []);
  const go = useCallback(() => step({ step: 'go' }), [step]);
  /** The rules have moved on without this screen, for example on another phone of the family. */
  const [refused, setRefused] = useState(false);
  /**
   * After hours in a pocket nothing that is touched here would count. The globe comes first: either the steps of the pocket arrive, and
   * it opens this meeting again, or the walk is over and somebody waits for the next one.
   */
  const left = useGame(({ player: { outing } }) => !outing || isForgotten(outing, services.clock.now()));
  const over = refused || (left && canWait(scene.beat));

  /** null = there is nothing to answer any more. */
  const send = (command: Parameters<typeof run>[0]): readonly GameEvent[] | null => {
    const done = run(command);
    return done.ok ? done.events : null;
  };
  /** The very first touch on a face. */
  const guess = (one: MoodId): void => {
    const events = send({ type: 'purify.feeling', guess: one });
    const now = useGame.getState().player.encounter;
    if (events && now) step({ step: 'guessed', now });
    else setRefused(true);
  };
  const touched = (face: MoodId): void => step({ step: 'touched', face });
  const found = (): void => {
    cue({ cue: 'hearts', key: first.id });
    step({ step: 'found' });
  };
  /** The game is over. 0-1. */
  const soothe = (score: number): void => {
    const { charm, treat } = scene;
    if (!charm) return;
    const events =
      (treat ? send({ type: 'purify.round', charm, treat, score }) : null) ??
      // without a treat, or somebody has given it away in the meantime
      send({ type: 'purify.round', charm, score });
    const round = events?.find((event) => event.type === 'encounter.round');
    if (!events || !round) return setRefused(true);
    cue({ cue: 'charm', element: charm, effect: round.effect });
    step({ step: 'soothed', events, now: useGame.getState().player.encounter });
  };
  /** First the rules, then the celebration: whoever closes the game in the middle of it has this friend all the same. */
  const seal = (quality: number, duet: boolean): void => {
    const events = send({ type: 'purify.seal', quality, duet });
    if (events) step({ step: 'sealed', events });
    else setRefused(true);
  };
  const talk = (): void => {
    services.audio.play('heart-up');
    services.haptics.play('success');
    cue({ cue: 'hearts', key: first.id });
    // already told on another phone of the family: the talk was good all the same
    run({ type: 'talk', speciesId: species.id });
  };
  return { scene, step, go, over, guess, touched, found, soothe, seal, talk };
}
