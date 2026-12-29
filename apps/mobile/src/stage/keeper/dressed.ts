/** The finished keeper as a file: built, dressed and written on the phone. */

import { HAIR_COLORS, SKIN_TONES } from '@game/core';
import type { GlbDocument } from '@game/glb';
import { dress, readGlb, recolour, writeGlb } from '@game/glb';
import type { KeeperLook } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { readBytes } from '../files/bytes';
import { buildOf } from './build.ts';
import { fitted } from './fit.ts';
import type { Worn } from './keeper.ts';
import { keeperFigure } from './keeper.ts';

const WORN: Worn[] = ['hat', 'outfit', 'pack', 'lantern'];

function hash(text: string): string {
  let state = 2166136261;
  for (let i = 0; i < text.length; i++) state = Math.imul(state ^ text.charCodeAt(i), 16777619);
  return (state >>> 0).toString(36);
}
const ribbonOf = ({ equipped }: KeeperLook): readonly [string, string] | undefined => {
  const style = useGame.getState().content.cosmetics.find((item) => item.id === equipped.ribbon)?.style;
  const colors = style && 'colors' in style ? (style.colors as string[]) : [];
  return colors.length > 1 ? [colors[0]!, colors[1]!] : undefined;
};

/** Same name = same looks. */
export function keeperName(look: KeeperLook): string {
  const { avatar, equipped } = look;
  const models = WORN.map((slot) => equipped[slot] && services.assets.model(equipped[slot]) !== null);
  return `keeper-${hash(JSON.stringify([avatar.body, avatar.skin, avatar.hair, avatar.hairColor, avatar.aid, avatar.color, WORN.map((slot) => equipped[slot] ?? ''), ribbonOf(look), models]))}`;
}

export async function dressKeeper(look: KeeperLook): Promise<Uint8Array> {
  const { avatar, equipped } = look;
  const parts: GlbDocument[] = [];
  const ready = new Set<Worn>();
  for (const slot of WORN) {
    const source = equipped[slot] ? services.assets.model(equipped[slot]) : null;
    if (!source) continue;
    try {
      const part = fitted(readGlb(await readBytes(source)), buildOf(avatar), slot);
      if (!part) continue;
      parts.push(
        recolour(part, { skin: SKIN_TONES[avatar.skin], hair: HAIR_COLORS[avatar.hairColor], favourite: avatar.color }),
      );
      ready.add(slot);
    } catch (error) {
      console.warn(`The keeper cannot wear ${equipped[slot]}`, error);
    }
  }
  const body = keeperFigure({ ...look, ribbon: ribbonOf(look), ready });
  return writeGlb(parts.length > 0 ? dress(body, parts) : body);
}
