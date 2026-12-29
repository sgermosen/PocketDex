/** The keeper on stage, dressed as the player likes. New clothes arrive without a gap: the old figure stays until the new one is ready. */
import { useEffect, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import type { KeeperLook } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useMade } from '../files/made.ts';
import { dressKeeper, keeperName } from '../keeper/dressed.ts';
import { CLIP_SECONDS } from '../keeper/moves.ts';
import type { Presence } from './Body.tsx';
import { Body } from './Body.tsx';

export function Keeper({ look, material, ...presence }: Presence & { look: KeeperLook }) {
  const [name, setName] = useState(() => keeperName(look));
  const text = JSON.stringify(look);
  useEffect(() => {
    // a hat from the asset factory may arrive while we look
    const read = (): void => setName(keeperName(JSON.parse(text) as KeeperLook));
    read();
    return services.assets.onChange(read);
  }, [text]);
  const source = useMade(`${name}.glb`, () => dressKeeper(look));
  const [shown, setShown] = useState<{ name: string; source: AssetSource } | null>(null);
  useEffect(() => {
    if (source) setShown({ name, source });
  }, [source, name]);
  return (
    <Body
      {...presence}
      name={shown?.name ?? 'keeper'}
      source={shown?.source ?? null}
      clips={CLIP_SECONDS}
      skin={material ?? 'creature'}
      tint={[look.avatar.color, '#fff3df']}
      placeholder={null}
    />
  );
}
