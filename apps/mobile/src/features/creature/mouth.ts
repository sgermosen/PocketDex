/** Where a treat has to go. Points of the screen, no React. */
import { SPACE, TOUCH } from '../../ui/theme/tokens.ts';

/** Points around the middle of the friend that count as its mouth. Children aim at the whole creature, and on a tablet it is large. */
export const mouthReach = (width: number): number => Math.max(110, width * 0.2);

/** Three round buttons one above the other, with the gaps between them and the one below. */
const THREE_BUTTONS = 3 * (TOUCH + 5) + 3 * SPACE.small;
/** Two columns of them, with the edge of the screen. */
const TWO_COLUMNS = 2 * TOUCH + SPACE.small + SPACE.normal;
/** Where the 3D friend stands in the free middle. Where that is low the buttons need a second column, and the camera makes room for it. */
export function middleBeside(
  { left, top, width, height }: { left: number; top: number; width: number; height: number },
  leftHanded: boolean,
): { x: number; y: number } {
  const aside = height < THREE_BUTTONS ? TWO_COLUMNS / 2 : 0;
  return { x: left + width / 2 + (leftHanded ? aside : -aside), y: top + height / 2 };
}
