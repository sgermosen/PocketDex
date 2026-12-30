import type { SealId } from '@game/core';
import { useState } from 'react';
import { FirstMoments, useTheme } from '../ui/index.ts';
import { DrawnRibbon } from './DrawnRibbon.tsx';
import { HeldRibbon } from './HeldRibbon.tsx';

export interface RibbonResult {
  /** 0-1. It only changes how much the colours sparkle. */
  quality: number;
  /** Two people have drawn it. */
  duet: boolean;
}

export interface RibbonBoardProps {
  seal: SealId;
  /** Main and second colour of the friend. In a duet each half has one of them. */
  tint: readonly [main: string, accent: string];
  /** How far beside the line a finger may be: BALANCE.purify.helper[..].tolerance. */
  tolerance: number;
  /** Exactly once, as soon as the ribbon lies in its shape. While the board stays there, the ribbon flies on to the friend. */
  onDone(result: RibbonResult): void;
}

/**
 * The ribbon that ties the colours back on. Fills the room around it: the pane lies in the middle, where the friend sits, and Wick
 * and the buttons at the lower edge. One hand, two hands together or one after the other, or a big button that only has to be held.
 */
export function RibbonBoard(props: RibbonBoardProps) {
  const { bigButtons } = useTheme();
  const [duet, setDuet] = useState(false);
  const Way = bigButtons ? HeldRibbon : DrawnRibbon;
  const hands = duet ? 'two' : 'one';
  // one hand more or less begins a new ribbon. Whoever touches the button twice has not changed their mind
  return (
    <>
      <Way key={hands} {...props} duet={duet} onHands={() => setDuet(!duet)} />
      <FirstMoments key={`first ${hands}`} />
    </>
  );
}
