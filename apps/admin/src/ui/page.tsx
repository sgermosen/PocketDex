import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { brand } from '../brand.ts';
import { Icon } from './icon.tsx';

/** Title, one sentence about the page, and its main actions. Also names the browser tab. */
export function PageHead({
  title,
  text,
  back,
  children,
}: {
  title: string;
  text?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · ${brand.game} Console`;
  }, [title]);
  return (
    <header className="page-head">
      <div className="page-title">
        {back && (
          <a className="crumb" href={back.href}>
            <Icon name="left" size={16} />
            {back.label}
          </a>
        )}
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}
