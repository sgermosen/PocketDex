/** The frame around every page. */
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import type { PageName } from '../hooks/use-route.ts';
import { usePlace } from '../hooks/use-route.ts';
import { IconButton } from '../ui/button.tsx';
import { Icon } from '../ui/icon.tsx';
import { Brand, Sidebar } from './sidebar.tsx';
import { t } from './texts.ts';
import { useCounts, WaitingContext } from './use-counts.ts';
import { useMenu } from './use-menu.ts';

export function Shell({ children }: { children: ReactNode }) {
  const place = usePlace();
  const waiting = useCounts();
  const menu = useMenu();

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new page closes the menu and starts at the top
  useEffect(() => {
    menu.leave();
    window.scrollTo(0, 0);
  }, [place.page, place.parts.join('/')]);

  return (
    <WaitingContext value={waiting}>
      <button type="button" className="skip-link" onClick={() => document.getElementById('main')?.focus()}>
        {t.skip}
      </button>
      {import.meta.env.MODE === 'demo' && (
        <aside className="demo-note" aria-label={t.demoTitle}>
          <Icon name="info" size={15} />
          <span>{t.demo}</span>
        </aside>
      )}
      <div className="shell">
        <header className="shell-head">
          <div className="topbar" inert={menu.open}>
            <IconButton icon="menu" label={t.menu} aria-expanded={menu.open} onClick={menu.show} ref={menu.button} />
            <Brand />
          </div>
          {menu.open && (
            <button type="button" className="sidebar-scrim" aria-label={t.closeMenu} onClick={menu.dismiss} />
          )}
          <Sidebar
            ref={menu.drawer}
            open={menu.open}
            current={place.page as PageName}
            counts={{ grants: waiting.grants, risk: waiting.risk }}
            onLeave={menu.leave}
          />
        </header>
        <main className="main" id="main" tabIndex={-1} inert={menu.open}>
          <div className="page">{children}</div>
        </main>
      </div>
    </WaitingContext>
  );
}
