/** What a mystery seed may contain. Built from the creatures themselves and always shown to the player. */
import type { SeedPool, Species } from '@game/core';

export function seedPools(species: Species[]): SeedPool[] {
  const firstForms = species.filter((s) => s.stage === 1 && (s.role ?? 'wild') === 'wild' && !s.eventId);
  const of = (...rarities: Species['rarity'][]): string[] => firstForms.filter((s) => rarities.includes(s.rarity)).map((s) => s.id);
  return [
    { id: 'little-dreams', name: 'Little dreams', species: of('common') },
    { id: 'bright-dreams', name: 'Bright dreams', species: of('uncommon', 'rare') },
    { id: 'grand-dreams', name: 'Grand dreams', species: of('rare', 'epic') },
  ];
}
