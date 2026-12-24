/** The navigation and the own account. */
import type { RefObject } from 'react';
import { useClient, useMay, useSession, useSessions } from '../api/context.tsx';
import { brand } from '../brand.ts';
import type { PageName } from '../hooks/use-route.ts';
import { hrefOf } from '../hooks/use-route.ts';
import { ROLE_NAMES } from '../lib/names.ts';
import { useDraft } from '../live/draft-context.tsx';
import { BrandMark } from '../ui/brand-mark.tsx';
import { IconButton } from '../ui/button.tsx';
import { Icon } from '../ui/icon.tsx';
import type { NavPage } from './nav.ts';
import { NAV } from './nav.ts';
import { t } from './texts.ts';

export const Brand = ({ onClick }: { onClick?: () => void }) => (
  <a className="brand" href={hrefOf('overview')} aria-label={`${brand.game} ${t.console}`} onClick={onClick}>
    <BrandMark />
    <span className="brand-text">
      <span className="brand-name">{brand.game}</span>
      <span className="brand-sub">{t.console}</span>
    </span>
  </a>
);

export function Sidebar({
  ref,
  open,
  current,
  counts,
  onLeave,
}: {
  ref: RefObject<HTMLDivElement | null>;
  open: boolean;
  current: PageName;
  counts: Partial<Record<PageName, number>>;
  /** Somebody has chosen a page, perhaps the one that is already open. */
  onLeave: () => void;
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
    <div className="sidebar" data-open={open} ref={ref}>
      <Brand onClick={onLeave} />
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
                      <NavLink page={p} current={p.page === current} count={all[p.page] ?? 0} onClick={onLeave} />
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
          <a href={hrefOf('account')} title={t.account} aria-label={t.account} onClick={onLeave}>
            <span className="avatar">{session.email.slice(0, 2).toUpperCase()}</span>
          </a>
          <div className="me-text">
            <p className="me-mail" title={session.email}>
              <a href={hrefOf('account')} onClick={onLeave}>
                {session.email}
              </a>
            </p>
            <p className="me-role">{ROLE_NAMES[session.role]}</p>
          </div>
          <IconButton icon="signOut" label={t.signOut} onClick={signOut} />
        </div>
      </div>
    </div>
  );
}

function NavLink({
  page,
  current,
  count,
  onClick,
}: {
  page: NavPage;
  current: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <a className="nav-link" href={hrefOf(page.page)} aria-current={current ? 'page' : undefined} onClick={onClick}>
      <Icon name={page.icon} size={19} />
      <span className="nav-label">{page.label}</span>
      {count > 0 && (
        <span className="nav-count" title={t.waiting(page.page, count)}>
          {count}
        </span>
      )}
    </a>
  );
}
