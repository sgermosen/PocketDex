/**
 * In which order pictures are painted for somebody who changes their mind while they walk. A slow phone needs seconds for one, and whoever starts
 * again with every step never sees any: so what is begun is finished, unless it is another world by now. Pure.
 */
export interface Painting<Wish, Picture> {
  /** The same world with the same colours, wherever in it. */
  same(a: Wish, b: Wish): boolean;
  /** Is what was painted for one still enough for the other? */
  enough(laid: Wish, wish: Wish): boolean;
  /** quick = a first sketch, because nobody looks at an empty table. null = stopped, or this phone cannot do it. */
  paint(wish: Wish, quick: boolean, wanted: () => boolean): Promise<Picture | null>;
  lay(wish: Wish, picture: Picture): void;
  drop(picture: Picture): void;
}

export function paintInOrder<Wish, Picture>({ same, enough, paint, lay, drop }: Painting<Wish, Picture>) {
  let wished: Wish | null = null;
  let laid: { wish: Wish; quick: boolean } | null = null;
  /** This phone could not do it. It is not asked again with every step. */
  let given: Wish | null = null;
  let work: Promise<void> | null = null;

  const isWished = (wish: Wish): boolean => wished !== null && same(wish, wished);
  async function go(): Promise<void> {
    while (wished !== null) {
      const wish: Wish = wished;
      const mine = laid && same(laid.wish, wish) ? laid : null;
      if (mine && !mine.quick && enough(mine.wish, wish)) return;
      const quick = mine === null;
      const picture = await paint(wish, quick, () => isWished(wish));
      if (!isWished(wish)) {
        if (picture !== null) drop(picture);
      } else if (picture === null) {
        given = wish;
        return;
      } else {
        laid = { wish, quick };
        lay(wish, picture);
      }
    }
  }

  return {
    async want(wish: Wish): Promise<void> {
      if (given !== null && same(given, wish)) return;
      given = null;
      wished = wish;
      work ??= go().finally(() => {
        work = null;
      });
      return work;
    },
    forget(): void {
      [wished, laid, given] = [null, null, null];
    },
  };
}
