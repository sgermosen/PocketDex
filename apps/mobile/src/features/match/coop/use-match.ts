import type { Match } from '@game/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { StageCue } from '../../../contracts/stage.ts';
import { services } from '../../../services/index.ts';
import { useGame, useParty } from '../../../state/index.ts';
import type { Beat } from '../beats.ts';
import type { Move } from '../solo.ts';
import { useShow } from '../use-show.ts';
import type { Low } from './behind.ts';
import { BEHIND_MS, lasts, lower, newsOf, nowOf, sunk } from './behind.ts';
import { beside } from './people.ts';

/** The first guest comes in before anybody has to do something. */
const HELLO_MS = 1_500;
/** So long the toys wait for the answer to a move. Then the line has swallowed it, and somebody may try again. */
const ANSWER_MS = 4_000;

export interface Truth {
  match: Match;
  lane: number;
}

/**
 * A Cheer-Off whose rules run somewhere else. `truth` is what the server has said last, `view` is what is seen: it walks behind, and what the
 * others do never stops it. Updates are taken from the store and not from a render, which could miss one of two quick ones.
 */
export function useMatch(start: Truth, cue: (one: StageCue) => void, tell: (beat: Beat) => void, runs: boolean) {
  const [truth, setTruth] = useState(start);
  const now = useRef(start);
  const { view, words, plays, play, reset, sooner } = useShow(() => nowOf(start.match, start.lane), tell, runs);
  const [low, setLow] = useState<Low>({});
  /** The move that is on its way to the server. */
  const [sent, setSent] = useState<object | null>(null);
  const [moved, setMoved] = useState(0);
  /** How often the friends of each player have cheered beside, by player. */
  const [hops, setHops] = useState<Readonly<Record<string, number>>>({});
  /** Who has cheered for whom already: from the second time on the cheer is praised, and not once more the soft spot. */
  const knows = useRef(new Set<string>());
  const busyUntil = useRef(0);
  const latest = useRef({ cue });
  latest.current = { cue };

  const show = useCallback(
    (beats: readonly Beat[]): void => {
      const time = performance.now();
      busyUntil.current = Math.max(time, busyUntil.current) + lasts(beats);
      play(beats);
    },
    [play],
  );

  const hear = useCallback(
    (next: Truth, events: Parameters<typeof newsOf>[1]): void => {
      const { match: before, lane } = now.current;
      now.current = next;
      setTruth(next);
      const { content } = useGame.getState();
      const pair = `${before.foe}:${before.lanes[lane]?.active}`;
      const news = newsOf(before, events, next.match, next.lane, content, knows.current.has(pair));
      if (news.jump) {
        busyUntil.current = 0;
        setLow({});
        setSent(null);
        reset(nowOf(next.match, next.lane));
        return;
      }
      if (events.some((one) => one.type === 'hit' && one.by === 'team' && one.lane === next.lane))
        knows.current.add(pair);
      if (news.beats.length) {
        setSent(null);
        if (busyUntil.current - performance.now() > BEHIND_MS) {
          busyUntil.current = 0;
          reset(nowOf(before, next.lane));
        }
        show(news.beats);
      }
      // the others are seen at once, whatever this phone is still showing
      if (news.cheered.length || !events.length) setLow((was) => lower(was, next.match));
      if (news.moved) setMoved((count) => count + 1);
      const friends = beside(next.match, next.lane, content);
      for (const lane of news.cheered) {
        const { playerId } = next.match.lanes[lane]!;
        setHops((was) => ({ ...was, [playerId]: (was[playerId] ?? 0) + 1 }));
        const friend = friends.find((one) => one.lane === lane)?.friend;
        if (friend) latest.current.cue({ cue: 'clip', key: friend.uid, clip: 'happy' });
        services.audio.play('cheer-soft', { volume: 0.4 });
      }
    },
    [reset, show],
  );

  useEffect(() => {
    const look = ({ coop }: ReturnType<typeof useParty.getState>): void => {
      if (!coop?.match || coop.match === now.current.match) return;
      hear({ match: coop.match, lane: coop.lane }, coop.events);
    };
    // whatever came while nobody was listening: a covered screen sleeps
    look(useParty.getState());
    const deaf = useParty.subscribe(look);
    // a hug that came too late. Nobody has to hear about it
    const refusals = services.realtime.listen(({ t }) => {
      if (t === 'error') setSent(null);
    });
    return () => {
      deaf();
      refusals();
    };
  }, [hear]);

  const begun = useRef(false);
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    const { match, lane } = now.current;
    if (match.log || match.status !== 'running') return;
    show([{ ms: HELLO_MS, view: nowOf(match, lane), words: { say: 'comes', species: match.foes[0]!.speciesId } }]);
  }, [show]);

  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => setSent(null), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  const act = useCallback((move: Move): void => {
    const { lane, match } = now.current;
    if (match.status !== 'running') return;
    setSent({});
    useParty.getState().act({ ...move, lane } as Parameters<ReturnType<typeof useParty.getState>['act']>[0]);
  }, []);

  return { truth, view: sunk(view, low), words, plays, sooner, act, asks: sent !== null, moved, hops };
}
