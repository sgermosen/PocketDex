/** Everything on the map gets its colour from the theme of the globe. */
import type { RealmTheme } from '@game/core';
import type { Colour } from './colour.ts';
import { atLightness, colour, lightness, mix, tone } from './colour.ts';

export interface Palette {
  ground: Colour;
  patch: Colour;
  street: Colour;
  major: Colour;
  kerb: Colour;
  kerbSide: Colour;
  dash: Colour;
  trail: Colour;
  stone: Colour;
  green: Colour;
  greenRim: Colour;
  shoreTop: Colour;
  shoreIn: Colour;
  shallow: Colour;
  deep: Colour;
  walls: Colour[];
  roofs: Colour[];
  door: Colour;
  frame: Colour;
  glow: Colour;
  chimney: Colour;
  trunk: Colour;
  leaves: Colour[];
  hills: Colour[];
  mist: Colour;
}

const LEAF = colour('#7fbf6a');
const CREAM = colour('#fff4e0');
const LAMP = colour('#ffd98a');

export function paletteOf(theme: RealmTheme): Palette {
  const [ground, alt, path, water, accent, fog] = [theme.ground, theme.groundAlt, theme.path, theme.water, theme.accent, theme.fog].map(colour) as [Colour, Colour, Colour, Colour, Colour, Colour];
  const [skyTop, skyLow] = theme.sky.map(colour) as [Colour, Colour];
  // dark globes need light paths, light globes need darker streets: the way must always be easy to see
  const dark = lightness(ground) < 0.62;
  const green = mix(tone(LEAF, dark ? -0.12 : 0.02), ground, 0.24);
  const wallLight = dark ? 0.84 : 0.93;
  return {
    ground,
    patch: mix(ground, alt, 0.55),
    street: dark ? mix(path, ground, 0.3) : mix(path, alt, 0.34),
    major: dark ? mix(path, accent, 0.18) : mix(mix(path, alt, 0.3), accent, 0.2),
    kerb: tone(mix(path, CREAM, 0.5), 0.02),
    kerbSide: mix(path, alt, 0.6),
    dash: tone(mix(path, CREAM, 0.7), 0.03),
    trail: dark ? mix(path, ground, 0.45) : mix(path, alt, 0.5),
    stone: tone(mix(path, CREAM, 0.45), 0.02),
    green,
    greenRim: tone(green, -0.13, 1.1),
    shoreTop: tone(mix(path, CREAM, 0.4), 0.02),
    shoreIn: mix(path, water, 0.45),
    shallow: tone(mix(water, CREAM, 0.42), 0.02),
    deep: tone(water, -0.02, 1.15),
    walls: [
      atLightness(mix(path, CREAM, 0.5), wallLight),
      atLightness(mix(path, accent, 0.22), wallLight - 0.05),
      atLightness(mix(path, water, 0.3), wallLight - 0.03),
      atLightness(mix(CREAM, skyLow, 0.45), wallLight - 0.03),
      atLightness(mix(path, green, 0.3), wallLight - 0.04),
    ],
    roofs: [
      accent,
      mix(accent, skyLow, 0.38),
      mix(accent, alt, 0.45),
      tone(mix(water, skyTop, 0.35), 0.02, 1.1),
      mix(mix(accent, water, 0.45), skyTop, 0.12),
      mix(green, skyTop, 0.25),
    ],
    door: mix(skyTop, accent, 0.3),
    frame: tone(CREAM, 0.01),
    glow: LAMP,
    chimney: mix(accent, alt, 0.6),
    trunk: mix(alt, colour('#6b4a35'), 0.6),
    leaves: [tone(green, 0.03, 1.15), tone(green, -0.05, 1.2), mix(green, accent, 0.22), mix(green, skyLow, 0.35)],
    hills: [mix(ground, green, 0.55), mix(green, skyLow, 0.25), mix(green, fog, 0.5), mix(ground, fog, 0.6)],
    mist: fog,
  };
}
