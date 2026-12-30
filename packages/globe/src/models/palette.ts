/** Everything on the map gets its colour from the theme of the globe. */
import type { RealmTheme } from '@game/core';
import type { Colour } from './colour.ts';
import { apartFrom, atLightness, colour, difference, lightness, mix, tone } from './colour.ts';

export interface Palette {
  ground: Colour;
  /** What the pattern on the land is made of. */
  floor: Colour[];
  /** Between two pieces of it. */
  seam: Colour;
  thread: Colour;
  /** The lines of a page and its margin. */
  line: Colour;
  margin: Colour;
  street: Colour;
  /** The average of streets with their borders, for far chunks. */
  farStreet: Colour;
  farGround: Colour;
  major: Colour;
  kerb: Colour;
  kerbSide: Colour;
  dash: Colour;
  /** The brightest thing on the ground. */
  trail: Colour;
  /** Its border, a little darker than the land. */
  trailRim: Colour;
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
  flowers: Colour[];
  hills: Colour[];
  mist: Colour;
}

const LEAF = colour('#7fbf6a');
const CREAM = colour('#fff4e0');
const LAMP = colour('#ffd98a');
const HONEY = colour('#d9a066');
const SNOW = colour('#fbfdff');
/** Painted plaster: cream, butter, rose, sky, mint. */
const PLASTER = ['#fff0d6', '#ffdf9e', '#f9bfae', '#b9d8f2', '#cbe6b8'].map(colour);

/** Paint for a wall: about this light, and never lost in front of the ground, like a white house in the snow. */
function plaster(c: Colour, light: number, land: readonly Colour[]): Colour {
  for (const vivid of [1.12, 1.6, 2.1]) {
    for (let step = 0; step <= 0.14; step += 0.01) {
      for (const wished of [light + step, light - step]) {
        const wall = atLightness(c, wished, vivid);
        if (wished > 0.79 && wished < 0.975 && land.every((one) => difference(wall, one) > 0.075)) return wall;
      }
    }
  }
  // light blue paint in the snow: a warm house instead
  return atLightness(mix(c, HONEY, 0.6), 0.87);
}

export function paletteOf(theme: RealmTheme): Palette {
  const [ground, alt, path, water, accent, fog] = [
    theme.ground,
    theme.groundAlt,
    theme.path,
    theme.water,
    theme.accent,
    theme.fog,
  ].map(colour) as [Colour, Colour, Colour, Colour, Colour, Colour];
  const [skyTop, skyLow] = theme.sky.map(colour) as [Colour, Colour];
  // dark globes need light paths, light globes need darker streets: the way must always be easy to see
  const dark = lightness(ground) < 0.62;
  const patch = mix(ground, alt, 0.55);
  const floor = theme.floor?.colours.map(colour) ?? [ground, patch];
  const land = floor;
  const middle = floor.reduce((sum, c, i) => mix(sum, c, 1 / (i + 1)));
  // where snow falls it also lies on parks, trees, roofs and hills
  const snowy = (c: Colour, share: number): Colour => (theme.particles === 'snow' ? mix(c, SNOW, share) : c);
  const leaf = snowy(mix(tone(LEAF, dark ? -0.12 : 0.02), ground, 0.15), 0.62);
  // on a green floor parks and trees are the darker, softer green: a lighter one would glow
  const onLawn = land.some((c) => difference(c, leaf) < 0.09);
  const green = apartFrom(onLawn ? tone(leaf, -0.08, 0.86) : leaf, land, 0.085);
  const brightest = Math.max(...land.map(lightness));
  const wallLight = dark ? 0.84 : 0.93;
  // The way is lighter than anything beside it: whoever looks at the picture for one second knows where it goes. Where the ground is as light
  // as snow or a tablecloth, it has the colours of honey and gingerbread instead.
  const honey = brightest > 0.89 ? atLightness(mix(path, HONEY, 0.6), 0.83) : null;
  const kerb = apartFrom(honey ? tone(honey, -0.09, 1.1) : tone(mix(path, CREAM, 0.5), 0.02), land, 0.14);
  const street = apartFrom(honey ?? (dark ? mix(path, ground, 0.3) : mix(path, alt, 0.34)), [...land, kerb], 0.06);
  const pale = mix(path, CREAM, 0.35);
  const trail = apartFrom(
    honey ?? atLightness(pale, Math.max(lightness(pale), brightest + 0.05)),
    [...land, green],
    0.065,
  );
  return {
    ground,
    farGround: middle,
    floor,
    seam: tone(middle, -0.07, 1.05),
    line: mix(floor[0]!, CREAM, 0.3),
    margin: mix(floor[0]!, mix(accent, LAMP, 0.5), 0.62),
    thread: tone(mix(middle, CREAM, 0.75), 0.02),
    street,
    farStreet: apartFrom(mix(street, kerb, 0.5), [middle], 0.105),
    major: dark ? mix(path, accent, 0.18) : mix(mix(path, alt, 0.3), accent, 0.2),
    kerb,
    kerbSide: mix(path, alt, 0.6),
    dash: tone(mix(path, CREAM, 0.7), 0.03),
    trail,
    trailRim: tone(mix(trail, middle, 0.6), -0.1, 1.1),
    stone: apartFrom(tone(mix(trail, alt, 0.3), -0.02), [trail], 0.06),
    green,
    greenRim: tone(green, -0.13, 1.1),
    shoreTop: tone(mix(path, CREAM, 0.4), 0.02),
    shoreIn: mix(path, water, 0.45),
    shallow: tone(mix(water, CREAM, 0.42), 0.02),
    deep: tone(water, -0.02, 1.15),
    walls: PLASTER.map((c, i) => plaster(mix(c, path, 0.18), wallLight - (i ? 0.025 : 0), land)),
    roofs: [
      accent,
      mix(accent, skyLow, 0.38),
      mix(accent, alt, 0.45),
      tone(mix(water, skyTop, 0.35), 0.02, 1.1),
      mix(mix(accent, water, 0.45), skyTop, 0.12),
      mix(green, skyTop, 0.25),
    ].map((c) => apartFrom(snowy(c, 0.3), land, 0.1)),
    door: mix(skyTop, accent, 0.3),
    frame: tone(CREAM, 0.01),
    glow: LAMP,
    chimney: mix(accent, alt, 0.6),
    trunk: mix(alt, colour('#6b4a35'), 0.6),
    leaves: [tone(green, 0.03, 1.15), tone(green, -0.05, 1.2), mix(green, accent, 0.22), mix(green, skyLow, 0.35)],
    flowers: [accent, CREAM, LAMP, mix(accent, CREAM, 0.5), tone(mix(skyTop, CREAM, 0.35), 0.08, 1.2)],
    hills: [
      tone(mix(ground, green, 0.72), -0.01, 1.08),
      mix(green, skyLow, 0.2),
      mix(mix(green, fog, 0.42), skyTop, 0.06),
      mix(alt, skyTop, 0.22),
    ],
    mist: fog,
  };
}
