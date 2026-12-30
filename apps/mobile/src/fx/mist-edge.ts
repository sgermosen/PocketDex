/**
 * What `MistVeil` does at the upper edge of the picture, where the phone shows its clock: how light it is there, and how much it hides. Taken from
 * the formula of its shader. Little Mist lies low and does not reach that far.
 */
export const mistAtTheEdge = (amount: number): { light: number; share: number } => ({
  light: 0.74,
  share: Math.min(amount, Math.max(0, (amount - 0.38) / 0.36)),
});
