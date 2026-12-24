import { describe, expect, it } from 'vitest';
import { createJukebox } from '../../src/nav/jukebox.ts';

function listen() {
  const played: string[] = [];
  const box = createJukebox((id, wonder) => played.push(`${id} ${wonder}`));
  return { played, box };
}

describe('music of the screens', () => {
  it('the newest wish wins, and the one before goes on when it ends', () => {
    const { played, box } = listen();
    box.wish('cozy-hollow');
    const shop = box.wish('festival');
    shop.end();
    expect(played).toEqual(['cozy-hollow 0', 'festival 0', 'cozy-hollow 0']);
  });

  it('does not start the same piece again', () => {
    const { played, box } = listen();
    const first = box.wish('garden');
    const second = box.wish('garden');
    first.end();
    second.end();
    box.wish('garden');
    expect(played).toEqual(['garden 0']);
  });

  it('plays on when nobody wishes anything', () => {
    const { played, box } = listen();
    box.wish('garden').end();
    expect(played).toEqual(['garden 0']);
  });

  it('grows with the wonder of the globe', () => {
    const { played, box } = listen();
    const wish = box.wish('cozy-hollow');
    wish.wonder(0.5);
    wish.wonder(0.5);
    expect(played).toEqual(['cozy-hollow 0', 'cozy-hollow 0.5']);
  });
});
