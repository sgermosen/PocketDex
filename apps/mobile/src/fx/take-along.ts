/** Something that fades out. The library that moves things in a browser goes on with a copy of it. */
interface Copy extends Element {
  isDummy?: boolean;
  removedAfterAnimation?: boolean;
}

/**
 * When a screen goes in the middle of such a fade, the library hangs the copy up again in front of the next screen: a whole meeting flashed up over
 * the globe. And when a part of it ended in the same frame, it was taken away twice, which throws. So whatever goes takes along what was fading out
 * inside of it. Has to be called before the first screen is there: whoever began to watch first is told first.
 */
export function takeAlong(page: Element): void {
  new MutationObserver((changes) => {
    for (const { removedNodes } of changes)
      for (const gone of removedNodes) {
        // what was only moved is in the page again by now
        if (!(gone instanceof Element) || gone.isConnected) continue;
        for (const one of [gone, ...gone.querySelectorAll('*')] as Copy[])
          if (one.isDummy) one.removedAfterAnimation = true;
      }
  }).observe(page, { childList: true, subtree: true });
}
