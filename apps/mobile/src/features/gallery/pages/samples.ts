/** Things to show in the gallery: real creatures of the shipped content. */
import { rawContent } from '@game/content';
import { DEFAULT_AVATAR } from '@game/core';

const wanted = ['fortling', 'plumpo', 'snoozle', 'soxolo', 'mallowink', 'cushtellan'];
export const friends = wanted.map((id) => rawContent.species.find((one) => one.id === id) ?? rawContent.species[0]!);
export const keepers = [
  DEFAULT_AVATAR,
  { ...DEFAULT_AVATAR, skin: 's6', hair: 'puffs', hairColor: 'black', color: '#27aca0' },
  { ...DEFAULT_AVATAR, skin: 's2', hair: 'long', hairColor: 'ginger', aid: 'glasses', color: '#9168d0' },
  { ...DEFAULT_AVATAR, skin: 's5', hair: 'headscarf', color: '#d8447f' },
] as const;
