/** Tables with real links in their rows, and paging through lists whose length only the server knows. */

import type { Page } from '@game/core';
import type { MouseEvent, ReactNode } from 'react';
import { useState } from 'react';
import type { Loaded } from '../hooks/use-load.ts';
import { useLoad } from '../hooks/use-load.ts';
import { go } from '../hooks/use-route.ts';
import { Button } from './button.tsx';
import { t } from './texts.ts';

export interface Column<T> {
  key: string;
  title: ReactNode;
  cell: (row: T) => ReactNode;
  /** Right-aligned digits of equal width. */
  number?: boolean;
  /** Only as wide as its content. */
  tight?: boolean;
  /** Never on two lines, for short names. */
  whole?: boolean;
  /** Date and time: as wide as its content, and on two lines on a tablet that is held upright. */
  time?: boolean;
  /** Left out where there is little room: on every tablet, or only on one that is held upright. */
  minor?: boolean | 'upright';
  /** Share of the table, so that columns stay in place from page to page. Never narrower than the content. */
  width?: string;
}

const cellClass = <T,>(c: Column<T>): string | undefined =>
  [
    c.number && 'cell-number',
    c.tight && 'cell-tight',
    c.whole && 'nowrap',
    c.time && 'cell-time',
    c.minor && (c.minor === 'upright' ? 'cell-minor-upright' : 'cell-minor'),
  ]
    .filter(Boolean)
    .join(' ') || undefined;

export function Table<T>({
  caption,
  columns,
  rows,
  rowKey,
  href,
  off,
  small,
  top,
}: {
  /** Says what the table lists; only read aloud. */
  caption: string;
  columns: ReadonlyArray<Column<T>>;
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
  /** Lets the mouse open a row anywhere. The keyboard uses the real <RowLink> that the first cell should contain. */
  href?: (row: T) => string;
  /** Rows that are switched off are drawn in grey. */
  off?: (row: T) => boolean;
  small?: boolean;
  top?: boolean;
}) {
  const open = (event: MouseEvent<HTMLTableRowElement>, row: T): void => {
    const inside = (event.target as Element).closest('a, button, input, select, label');
    if (!href || inside || window.getSelection()?.toString()) return;
    go(href(row));
  };
  return (
    <div className="table-scroll">
      <table className={`table${small ? ' table-small' : ''}${top ? ' table-top' : ''}`}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cellClass(c)} style={{ width: c.width }}>
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={rowKey(row, i)}
              data-link={href ? true : undefined}
              data-off={off?.(row) || undefined}
              onClick={(e) => open(e, row)}
            >
              {columns.map((c) => (
                <td key={c.key} className={cellClass(c)}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const RowLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="row-link" href={href}>
    {children}
  </a>
);

// ---------------------------------------------------------------- paging

export interface Paged<T> extends Loaded<Page<T>> {
  number: number;
  hasPrevious: boolean;
  hasNext: boolean;
  previous: () => void;
  next: () => void;
}

/** Remembers the cursors of the pages that were already seen, so that "Previous" works. */
export function usePaged<T>(
  key: string,
  load: (cursor: string | undefined, signal: AbortSignal) => Promise<Page<T>>,
): Paged<T> {
  const [seen, setSeen] = useState<{ key: string; cursors: string[] }>({ key, cursors: [] });
  const cursors = seen.key === key ? seen.cursors : [];
  const cursor = cursors.at(-1);
  const loaded = useLoad(`${key}|${cursor ?? ''}`, (signal) => load(cursor, signal));
  const next = loaded.data?.next;
  return {
    ...loaded,
    number: cursors.length + 1,
    hasPrevious: cursors.length > 0,
    hasNext: !!next,
    previous: () => setSeen({ key, cursors: cursors.slice(0, -1) }),
    next: () => next && setSeen({ key, cursors: [...cursors, next] }),
  };
}

export function Pager({
  paged,
  note,
}: {
  paged: Pick<Paged<unknown>, 'number' | 'hasPrevious' | 'hasNext' | 'previous' | 'next' | 'loading'>;
  note?: ReactNode;
}) {
  if (!paged.hasPrevious && !paged.hasNext && !note) return null;
  return (
    <nav className="table-foot" aria-label={t.page(paged.number)}>
      <span className="grow">{note}</span>
      {(paged.hasPrevious || paged.hasNext) && (
        <>
          <span className="nums">{t.page(paged.number)}</span>
          <span className="row" style={{ gap: 6 }}>
            <Button small icon="left" disabled={!paged.hasPrevious || paged.loading} onClick={paged.previous}>
              {t.previous}
            </Button>
            <Button small icon="right" disabled={!paged.hasNext || paged.loading} onClick={paged.next}>
              {t.next}
            </Button>
          </span>
        </>
      )}
    </nav>
  );
}

/** Pages through a list that is already here completely. */
export function useLocalPages<T>(
  rows: readonly T[],
  size: number,
  resetOn = '',
): {
  rows: readonly T[];
  pager: Pick<Paged<T>, 'number' | 'hasPrevious' | 'hasNext' | 'previous' | 'next' | 'loading'>;
} {
  const [state, setState] = useState({ key: resetOn, page: 0 });
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const page = Math.min(state.key === resetOn ? state.page : 0, last);
  const move = (to: number) => () => setState({ key: resetOn, page: to });
  return {
    rows: rows.slice(page * size, (page + 1) * size),
    pager: {
      number: page + 1,
      hasPrevious: page > 0,
      hasNext: page < last,
      previous: move(page - 1),
      next: move(page + 1),
      loading: false,
    },
  };
}
