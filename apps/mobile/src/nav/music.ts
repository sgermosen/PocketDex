/** Several screens may be open, one piece plays: the newest wish wins, and when it ends the one before goes on. */
import type { MusicId } from '@game/sound-factory/ids';
import { services } from '../services/index.ts';

export function createJukebox(play: (id: MusicId, wonder: number) => void) {
  let wishes: Array<{ key: number; id: MusicId; wonder: number }> = [];
  let nextKey = 1;
  let now = '';
  // a tune that nobody wants any more simply plays on until the next one: silence sounds like a mistake
  const follow = (): void => {
    const top = wishes.at(-1);
    if (!top || now === `${top.id}:${top.wonder}`) return;
    now = `${top.id}:${top.wonder}`;
    play(top.id, top.wonder);
  };
  return {
    wish(id: MusicId) {
      const key = nextKey++;
      wishes = [...wishes, { key, id, wonder: 0 }];
      follow();
      return {
        wonder(share: number): void {
          wishes = wishes.map((one) => (one.key === key ? { ...one, wonder: share } : one));
          follow();
        },
        end(): void {
          wishes = wishes.filter((one) => one.key !== key);
          follow();
        },
      };
    },
  };
}
export const jukebox = createJukebox((id, wonder) => services.audio.music(id, wonder > 0 ? { wonder } : undefined));
