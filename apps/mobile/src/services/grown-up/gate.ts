/**
 * The question for phones without face, finger or code: two numbers, written as words, have to be multiplied.
 * Easy with paper, impossible at seven. Three wrong answers let the keys rest for a while, so that guessing is no fun.
 */
import type { Unsubscribe } from '../../contracts/services.ts';
import { createListeners } from '../shared/listeners.ts';

export interface OpenQuestion {
  /** Already translated: what the grown-up is about to allow. */
  reason: string;
  factors: readonly [number, number];
  /** Counts the questions, so that the screen can shake after a wrong answer. */
  round: number;
  /** The keys rest until then. */
  restUntil: number;
}
export interface GrownUpGate {
  ask(reason: string): Promise<boolean>;
  current(): OpenQuestion | null;
  /** true = right, the question is closed. */
  answer(value: number): boolean;
  cancel(): void;
  onChange(listener: () => void): Unsubscribe;
}

const TRIES = 3;
const REST = { first: 20_000, max: 5 * 60_000 };
/** Easy ones to guess or to know by heart. */
const DULL = new Set([10, 11, 20, 22]);

function pick(random: () => number, from: number, to: number): number {
  for (;;) {
    const n = from + Math.floor(random() * (to - from + 1));
    if (!DULL.has(n)) return n;
  }
}

export function createGrownUpGate(random: () => number = Math.random, now: () => number = Date.now): GrownUpGate {
  const changes = createListeners<[]>();
  let open: (OpenQuestion & { settle(result: boolean): void }) | null = null;
  // stays when the question is closed: opening it again must not give new tries
  let wrong = 0;
  let restUntil = 0;

  const factors = (): readonly [number, number] => [pick(random, 12, 19), pick(random, 13, 29)];

  function close(result: boolean): void {
    const old = open;
    open = null;
    changes.emit();
    old?.settle(result);
  }

  return {
    ask(reason) {
      open?.settle(false);
      return new Promise((settle) => {
        open = { reason, factors: factors(), round: 0, restUntil, settle };
        changes.emit();
      });
    },
    current: () => open,
    answer(value) {
      if (!open || now() < restUntil) return false;
      if (value === open.factors[0] * open.factors[1]) {
        wrong = 0;
        close(true);
        return true;
      }
      wrong++;
      if (wrong % TRIES === 0) restUntil = now() + Math.min(REST.max, REST.first * 2 ** (wrong / TRIES - 1));
      open = { ...open, factors: factors(), round: open.round + 1, restUntil };
      changes.emit();
      return false;
    },
    cancel: () => close(false),
    onChange: (listener) => changes.add(listener),
  };
}

/** The one question of the app. <GrownUpQuestion/> shows it. */
export const grownUpGate = createGrownUpGate();
