/** How much room a keyboard leaves. Points of the screen, no React. */

/** Where the keyboard is on the screen, as both systems report it. */
export interface KeyboardFrame {
  /** Its upper edge. */
  screenY: number;
  width: number;
  height: number;
}

/**
 * Points at the lower edge that the keyboard hides. `floor` is the lower edge of what we draw. Its height alone would be wrong: iOS
 * counts the safe edge and Android does not, some older Androids make the window smaller by themselves, and of the keyboard on a
 * cable only a bar can be seen.
 */
export function coveredBy(keyboard: KeyboardFrame | null, { floor, width }: { floor: number; width: number }): number {
  // some phones say goodbye with a frame full of zeros
  if (!keyboard || keyboard.height <= 0) return 0;
  // the small keyboard that floats over a tablet can be pushed aside
  if (keyboard.width > 0 && keyboard.width < width * 0.9) return 0;
  return Math.max(0, Math.round(floor - keyboard.screenY));
}

/** How far to scroll so that a field can be seen: positive = down the page, 0 = it can be seen already. What is too high shows its beginning. */
export function scrollNeeded(field: { top: number; height: number }, free: { top: number; bottom: number }): number {
  const above = field.top - free.top;
  const below = field.top + field.height - free.bottom;
  if (above < 0) return above;
  return below > 0 ? Math.min(above, below) : 0;
}
