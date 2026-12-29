/** Every icon by name. Content (items, offers, festivals) may use any name that stands here; a test checks it. */
import type { ElementId, MoodId } from '@game/core';
import { badgeIcons } from './badges.ts';
import { chimeIcons } from './chimes.ts';
import { slotIcons } from './clothes.ts';
import type { Drawing } from './draw.ts';
import { elementIcons } from './elements.ts';
import { emoteIcons } from './emotes.ts';
import { festivalIcons } from './festivals.ts';
import { gestureIcons } from './gestures.ts';
import { householdIcons } from './household.ts';
import { lengthIcons } from './lengths.ts';
import { rarityIcons, ribbonIcons, starIcons } from './marks.ts';
import { moodIcons } from './moods.ts';
import { currencyIcons, stageIcons, tabIcons } from './places.ts';
import { signIcons } from './signs.ts';
import { thingIcons } from './things.ts';
import { toolIcons } from './tools.ts';
import { treatIcons } from './treats.ts';

const named = <P extends string, K extends string>(
  prefix: P,
  icons: Record<K, Drawing>,
): Record<`${P}-${K}`, Drawing> =>
  Object.fromEntries(Object.entries<Drawing>(icons).map(([key, drawing]) => [`${prefix}-${key}`, drawing])) as Record<
    `${P}-${K}`,
    Drawing
  >;

/** Icons in several colours, and one-colour signs (sign-...). Later groups win when a name exists twice. */
export const DRAWINGS = {
  ...thingIcons,
  ...householdIcons,
  ...named('element', elementIcons as Record<ElementId, Drawing>),
  ...badgeIcons,
  ...named('mood', moodIcons as Record<MoodId, Drawing>),
  ...ribbonIcons,
  ...rarityIcons,
  ...starIcons,
  ...emoteIcons,
  ...slotIcons,
  ...tabIcons,
  ...currencyIcons,
  ...stageIcons,
  ...treatIcons,
  ...toolIcons,
  ...chimeIcons,
  ...gestureIcons,
  ...festivalIcons,
  ...named('length', lengthIcons as Record<keyof typeof lengthIcons, Drawing>),
  ...signIcons,
  // offers for the wardrobe use the name of the drawer
  hat: slotIcons['slot-hat'],
  outfit: slotIcons['slot-outfit'],
  pack: slotIcons['slot-pack'],
  ribbon: slotIcons['slot-ribbon'],
  trail: slotIcons['slot-trail'],
  globe: tabIcons['tab-globe'],
  heart: emoteIcons['emote-heart'],
  home: emoteIcons['emote-home'],
  star: starIcons['star-button'],
} satisfies Record<string, Drawing>;

export type IconName = keyof typeof DRAWINGS;
export const ICON_NAMES = Object.keys(DRAWINGS) as IconName[];

export const isIconName = (name: string): name is IconName => Object.hasOwn(DRAWINGS, name);
/** For names that come from content. An unknown name shows a small light instead of a hole. */
export const iconOr = (name: string | undefined, instead: IconName = 'spark'): IconName =>
  name !== undefined && isIconName(name) ? name : instead;
/** One-colour signs follow the text colour, all others bring their own colours. */
export const isSign = (name: IconName): boolean => name.startsWith('sign-');
