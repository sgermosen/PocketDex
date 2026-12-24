/**
 * Bit groups of the engine: who gets light from whom and who throws shadows. The sun has a group of its own because every
 * particle belongs to group 1, cannot be taken out of it, and must not throw square shadows.
 */
export const LAMPS = 1;
export const SUN = 2;
export const LIT = LAMPS | SUN;
