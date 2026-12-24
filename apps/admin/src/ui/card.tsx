import type { ReactNode } from 'react';

/** `flush` lets a table touch the edges. */
export function Card({
  title,
  text,
  action,
  flush,
  children,
}: {
  title?: ReactNode;
  text?: ReactNode;
  action?: ReactNode;
  flush?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={`card${flush ? ' card-flush' : ''}`}>
      {(title || action) && (
        <div className="card-head">
          <div className="grow">
            {title && <h2>{title}</h2>}
            {text && <p>{text}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export const Pairs = ({ list }: { list: ReadonlyArray<readonly [name: string, value: ReactNode]> }) => (
  <dl className="pairs">
    {list.map(([name, value]) => (
      <div key={name} style={{ display: 'contents' }}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
