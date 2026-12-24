/** Notes, and what a page shows while it loads, when it is empty and when something went wrong. */
import type { ReactNode } from 'react';
import type { Failure } from '../api/failure.ts';
import type { Loaded } from '../hooks/use-load.ts';
import { duration } from '../lib/format.ts';
import { Button } from './button.tsx';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';
import { failureTexts, t } from './texts.ts';

export type Tone = 'plain' | 'info' | 'good' | 'warn' | 'bad';
const NOTE_ICONS: Record<Tone, IconName> = { plain: 'info', info: 'info', good: 'done', warn: 'warning', bad: 'stop' };

export function Note({
  tone = 'plain',
  icon,
  title,
  children,
  action,
}: {
  tone?: Tone;
  icon?: IconName;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`note note-${tone}`} role={tone === 'bad' ? 'alert' : undefined}>
      <Icon name={icon ?? NOTE_ICONS[tone]} />
      <div className="grow">
        {title && <p className="strong">{title}</p>}
        {children}
      </div>
      {action}
    </div>
  );
}

/** The server's own sentence when it says more than ours. */
export function failureWords(failure: Failure): { title: string; text: string } {
  const known = failureTexts[failure.kind];
  const wait = failure.retryAfter ? ` Wait ${duration(failure.retryAfter)}.` : '';
  const own = failure.kind === 'offline' || failure.kind === 'server' ? '' : failure.message;
  return { title: known.title, text: (own || known.text) + wait };
}

export function FailureNote({ failure, onRetry }: { failure: Failure; onRetry?: () => void }) {
  const words = failureWords(failure);
  return (
    <Note
      tone="bad"
      title={words.title}
      action={
        onRetry && (
          <Button small icon="refresh" onClick={onRetry}>
            {t.retry}
          </Button>
        )
      }
    >
      <p>{words.text}</p>
      {failure.problems.length > 0 && (
        <ul>
          {failure.problems.map((p, i) => (
            <li key={i}>
              {p.where}: {p.message}
            </li>
          ))}
        </ul>
      )}
    </Note>
  );
}

export function Empty({
  icon,
  title,
  tone,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  tone?: 'good' | 'bad';
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-mark" data-tone={tone}>
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export const Skeleton = ({ height = 16, width = '100%' }: { height?: number; width?: number | string }) => (
  <div className="skeleton" style={{ height, width }} aria-hidden="true" />
);

/** Grey lines where the rows of a table will be. */
export const SkeletonRows = ({ rows = 6, height = 20 }: { rows?: number; height?: number }) => (
  <div className="stack" style={{ padding: 22 }}>
    {Array.from({ length: rows }, (_, i) => (
      <Skeleton key={i} height={height} width={`${92 - ((i * 17) % 34)}%`} />
    ))}
  </div>
);

/**
 * Shows loaded data. The first load shows `waiting`, later loads keep the old data in place, and an error
 * always comes with a way to try again.
 */
export function LoadView<T>({
  load,
  waiting,
  children,
}: {
  load: Loaded<T>;
  waiting?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (load.data === undefined) {
    if (load.failure) {
      const words = failureWords(load.failure);
      return (
        <Empty
          icon={load.failure.kind === 'forbidden' ? 'lock' : 'warning'}
          tone="bad"
          title={words.title}
          action={
            <Button icon="refresh" onClick={load.reload}>
              {t.retry}
            </Button>
          }
        >
          {words.text}
        </Empty>
      );
    }
    return (
      <div role="status">
        <span className="visually-hidden">{t.loading}</span>
        {waiting ?? <SkeletonRows />}
      </div>
    );
  }
  return (
    <>
      {load.failure && (
        <div style={{ marginBottom: 16 }}>
          <FailureNote failure={load.failure} onRetry={load.reload} />
        </div>
      )}
      <div className={load.loading ? 'refreshing' : undefined} aria-busy={load.loading || undefined}>
        {children(load.data)}
      </div>
    </>
  );
}
