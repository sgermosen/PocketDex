/**
 * What a finger does on the flat globe. In a file of its own, because the build turns functions that are written inside a gesture hook into code
 * for the UI thread (see stage/hands.ts).
 */
type Touch = (point: { x: number; y: number }) => void;
let listener: Touch | null = null;

export function listen(touch: Touch): () => void {
  listener = touch;
  return () => {
    if (listener === touch) listener = null;
  };
}
export const tap = ({ x, y }: { x: number; y: number }): void => listener?.({ x, y });
