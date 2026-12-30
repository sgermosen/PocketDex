export interface OutsideDeps {
  /** One yes of a grown-up for this one link. */
  ask(): Promise<boolean>;
  /** false = nothing on this phone can open it. */
  open(url: string): Promise<boolean>;
  /** Shows the address, so that it can be typed somewhere else. */
  show(address: string): Promise<void>;
  /** Somebody wanted something else than a page or a letter. */
  refuse?(url: string): void;
}

/** A page of the internet or a new letter. No scripts, no files, no phone calls, and nothing that others could read on the way. */
export const mayOpen = (url: string): boolean => /^(?:https:\/\/|mailto:)[^\s/?#]\S*$/.test(url);

/** What people type or write down: a letter needs only the address. */
export const addressOf = (url: string): string => url.replace(/^mailto:([^?]*).*$/, '$1');

/** The only way out of the app. The question for the grown-up is part of it, so that no screen can forget it. */
export function createOutside({ ask, open, show, refuse }: OutsideDeps): (url: string) => Promise<void> {
  return async (url) => {
    if (!mayOpen(url)) return refuse?.(url);
    if (!(await ask())) return;
    if (!(await open(url))) await show(addressOf(url));
  };
}
