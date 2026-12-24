/** The navigation of a narrow screen lies over the page. It takes the keyboard along and gives it back. */
import type { RefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

/** The same width as in shell.css. */
const NARROW = '(max-width: 900px)';

export interface Menu {
  open: boolean;
  show: () => void;
  /** Closes it, and the person is back at the button that has opened it. */
  dismiss: () => void;
  /** Closes it, and the person goes on in the page that was chosen. */
  leave: () => void;
  button: RefObject<HTMLButtonElement | null>;
  drawer: RefObject<HTMLDivElement | null>;
}

export function useMenu(): Menu {
  const [open, setOpen] = useState(false);
  const goesOn = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const show = useCallback(() => setOpen(true), []);
  const dismiss = useCallback(() => {
    goesOn.current = false;
    setOpen(false);
  }, []);
  const leave = useCallback(() => {
    goesOn.current = true;
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const link = (selector: string) => drawer.current?.querySelector<HTMLElement>(selector);
    (link('[aria-current="page"]') ?? link('nav a'))?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') dismiss();
    };
    // On a wide window the navigation is always there, and the page must not stay behind it.
    const narrow = window.matchMedia(NARROW);
    window.addEventListener('keydown', onKey);
    narrow.addEventListener('change', leave);
    return () => {
      window.removeEventListener('keydown', onKey);
      narrow.removeEventListener('change', leave);
      (goesOn.current ? document.getElementById('main') : button.current)?.focus({ preventScroll: true });
    };
  }, [open, dismiss, leave]);

  return { open, show, dismiss, leave, button, drawer };
}
