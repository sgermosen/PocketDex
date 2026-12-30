/** Things to show in the gallery: real creatures of the shipped content. */
import { rawContent } from '@game/content';
import type { Objective } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';

const wanted = ['fortling', 'plumpo', 'snoozle', 'soxolo', 'mallowink', 'cushtellan'];
export const friends = wanted.map((id) => rawContent.species.find((one) => one.id === id) ?? rawContent.species[0]!);
export const keepers = [
  DEFAULT_AVATAR,
  { ...DEFAULT_AVATAR, skin: 's6', hair: 'puffs', hairColor: 'black', color: '#27aca0' },
  { ...DEFAULT_AVATAR, skin: 's2', hair: 'long', hairColor: 'ginger', aid: 'glasses', color: '#9168d0' },
  { ...DEFAULT_AVATAR, skin: 's5', hair: 'headscarf', color: '#d8447f' },
] as const;
/** A family and a friend, with the longest names that the word lists can make. */
export const people = [
  {
    playerId: 'grandma',
    nickname: 'Kind Teapot',
    avatar: { ...DEFAULT_AVATAR, hair: 'bun', hairColor: 'grey', aid: 'glasses' },
  },
  { playerId: 'mum', nickname: 'Wandering Ladybird', avatar: keepers[1] },
  {
    playerId: 'brother',
    nickname: 'Giggling Beetle',
    avatar: { ...keepers[0], skin: 's4', hair: 'curly', hairColor: 'black' },
  },
  { playerId: 'sister', nickname: 'Little Otter', avatar: keepers[2] },
  { playerId: 'friend', nickname: 'Clever Robin', avatar: keepers[3] },
] as const;

interface Goal {
  goal: Objective;
  have: number;
}
/** One goal of each kind, about half way, and one that is reached. */
export const goals: readonly Goal[] = [
  { goal: { kind: 'purify', count: 2 }, have: 2 },
  { goal: { kind: 'walk', meters: 800 }, have: 456 },
  { goal: { kind: 'purify', count: 1, speciesId: 'quiltimoth' }, have: 0 },
  { goal: { kind: 'discover', count: 3 }, have: 1 },
  { goal: { kind: 'softspot', count: 6 }, have: 3 },
  { goal: { kind: 'ribbon', count: 2, seal: 'heart' }, have: 1 },
  { goal: { kind: 'feeling', count: 3 }, have: 1 },
  { goal: { kind: 'well', count: 2 }, have: 1 },
  { goal: { kind: 'feed', count: 20 }, have: 11 },
  { goal: { kind: 'hearts', count: 2 }, have: 1 },
  { goal: { kind: 'levelup', count: 4 }, have: 2 },
  { goal: { kind: 'glowup', count: 1 }, have: 0 },
  { goal: { kind: 'hatch', count: 1 }, have: 0 },
  { goal: { kind: 'match', count: 1 }, have: 0 },
  { goal: { kind: 'together', count: 2 }, have: 1 },
];
/** Goals that ask for somebody certain, as a bonus. */
export const bonusGoals: readonly Goal[] = [
  { goal: { kind: 'purify', count: 2, element: 'splash' }, have: 2 },
  { goal: { kind: 'purify', count: 2, mood: 'shy' }, have: 1 },
  { goal: { kind: 'purify', count: 1, rarity: 'uncommon' }, have: 0 },
  { goal: { kind: 'purify', count: 2, ring: 1 }, have: 1 },
  { goal: { kind: 'purify', count: 2, ring: 2 }, have: 1 },
  { goal: { kind: 'purify', count: 5, eventId: 'moon-journey' }, have: 2 },
  { goal: { kind: 'walk', meters: 2200 }, have: 1290 },
];
