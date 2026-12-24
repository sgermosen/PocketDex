/**
 * Friendly names for places on a body, so writers do not need angles.
 * az: 0 = front, 90 = the viewer's right, 180 = back. el: 90 = top, 0 = the equator, -90 = below.
 */
export const SOCKETS: Record<string, { az: number; el: number; about: string }> = {
  top: { az: 0, el: 90, about: 'the highest point' },
  crown: { az: 0, el: 74, about: 'just in front of the top: hair, tiaras, a single horn' },
  brow: { az: 0, el: 48, about: 'forehead' },
  back: { az: 180, el: 5, about: 'middle of the back: keys, shells, backpacks' },
  rump: { az: 180, el: -28, about: 'low on the back' },
  tail: { az: 158, el: -18, about: 'low on the back, a little to the right so that it shows' },
  belly: { az: 0, el: -20, about: 'front, below the face' },
  neck: { az: 0, el: -4, about: 'front, under the chin' },
  ear: { az: 90, el: 58, about: 'upper corner: round ears' },
  horn: { az: 60, el: 68, about: 'on the head, in front of the ears' },
  temple: { az: 90, el: 22, about: 'side of the head: leaf ears, headphones, flowers' },
  side: { az: 90, el: 0, about: 'middle of the side' },
  shoulder: { az: 82, el: 2, about: 'where arms start' },
  hip: { az: 84, el: -38, about: 'where legs and fins start' },
};
