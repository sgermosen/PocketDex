/** Navigation and frame around every page. */
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useClient, useMay, useSession, useSessions } from '../api/context.tsx';
import { brand } from '../brand.ts';
import type { PageName } from '../hooks/use-route.ts';
import { hrefOf, usePlace } from '../hooks/use-route.ts';
import { ROLE_NAMES } from '../lib/names.ts';
import { useDraft } from '../live/draft-context.tsx';
import { BrandMark } from '../ui/brand-mark.tsx';
import { IconButton } from '../ui/button.tsx';
import { Icon } from '../ui/icon.tsx';
import type { NavPage } from './nav.ts';
import { NAV } from './nav.ts';
import { t } from './texts.ts';
import { useCounts, WaitingContext } from './use-counts.ts';

export const Brand = () => (
  <a className="brand" href={hrefOf('overview')} aria-label={`${brand.game} ${t.console}`}>
    <BrandMark />
    <span className="brand-text">
      <span className="brand-name">{brand.game}</span>
      <span className="brand-sub">{t.console}</span>
    </span>
  </a>
);

export function Shell({ children }: { children: ReactNode }) {
  const place = usePlace();
  const [open, setOpen] = useState(false);
  const waiting = useCounts();

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new page closes the menu and starts at the top
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [place.page, place.parts.join('/')]);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  return (
    <WaitingContext value={waiting}>
      <button type="button" className="skip-link" onClick={() => document.getElementById('main')?.focus()}>
        {t.skip}
      </button>
      {import.meta.env.MODE === 'demo' && (
        <div className="demo-note">
          <Icon name="info" size={15} />
          <span>{t.demo}</span>
        </div>
      )}
      <div className="topbar">
        <IconButton icon="menu" label={t.menu} aria-expanded={open} onClick={() => setOpen(true)} />
        <Brand />
      </div>
      <div className="shell">
        {open && (
          <button type="button" className="sidebar-scrim" aria-label={t.closeMenu} onClick={() => setOpen(false)} />
        )}
        <Sidebar open={open} current={place.page as PageName} counts={{ grants: waiting.grants, risk: waiting.risk }} />
        <main className="main" id="main" tabIndex={-1}>
          <div className="page">{children}</div>
        </main>
      </div>
    </WaitingContext>
  );
}

function Sidebar({
  open,
  current,
  counts,
}: {
  open: boolean;
  current: PageName;
  counts: Partial<Record<PageName, number>>;
}) {
  const may = useMay();
  const session = useSession();
  const client = useClient();
  const sessions = useSessions();
  const { changes } = useDraft();
  const signOut = (): void => {
    // The local session ends in any case, even when the server cannot be reached.
    client.call('POST /admin/api/logout').catch(() => undefined);
    sessions.end('signedOut');
  };
  const all: Partial<Record<PageName, number>> = { ...counts, live: changes.length };
  return (
    <div className="sidebar" data-open={open}>
      <Brand />
      <nav aria-label={t.navigation}>
        {NAV.map((group) => {
          const pages = group.pages.filter((p) => may(p.needs));
          return (
            pages.length > 0 && (
              <div className="nav-group" key={group.title ?? 'first'}>
                {group.title && <h2 className="nav-title">{group.title}</h2>}
                <ul>
                  {pages.map((p) => (
                    <li key={p.page}>
                      <NavLink page={p} current={p.page === current} count={all[p.page] ?? 0} />
                    </li>
                  ))}
                </ul>
              </div>
            )
          );
        })}
      </nav>
      <div className="sidebar-foot">
        <div className="me">
          <a href={hrefOf('account')} title={t.account} aria-label={t.account}>
            <span className="avatar">{session.email.slice(0, 2).toUpperCase()}</span>
          </a>
          <div className="me-text">
            <p className="me-mail" title={session.email}>
              <a href={hrefOf('account')}>{session.email}</a>
            </p>
            <p className="me-role">{ROLE_NAMES[session.role]}</p>
          </div>
          <IconButton icon="signOut" label={t.signOut} onClick={signOut} />
        </div>
      </div>
    </div>
  );
}

const NavLink = ({ page, current, count }: { page: NavPage; current: boolean; count: number }) => (
  <a className="nav-link" href={hrefOf(page.page)} aria-current={current ? 'page' : undefined}>
    <Icon name={page.icon} size={19} />
    <span className="nav-label">{page.label}</span>
    {count > 0 && (
      <span className="nav-count" title={t.waiting(page.page, count)}>
        {count}
      </span>
    )}
  </a>
);
