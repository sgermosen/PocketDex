/** Families in which big and small were out on the same day. */
import { percent } from '../../lib/format.ts';
import { t } from './texts.ts';
import { TooFew } from './too-few.tsx';

export const Together = ({ share }: { share: number | null }) => (
  <section className="card together">
    <h2>{t.together}</h2>
    {share === null ? (
      <TooFew />
    ) : (
      <>
        <p className="together-value">{percent(share)}</p>
        <Houses lit={Math.round(share * 10)} />
      </>
    )}
    <p className="muted">{t.togetherText}</p>
  </section>
);

/** Ten houses in the evening: in the lit ones, big and small were out together. */
const Houses = ({ lit }: { lit: number }) => (
  <div className="houses" role="img" aria-label={t.togetherPicture(lit)}>
    {Array.from({ length: 10 }, (_, i) => (
      <svg key={i} viewBox="0 0 32 32" data-lit={i < lit} aria-hidden="true">
        <path
          className="house"
          d="M16 3.5 2.8 14.6a1 1 0 0 0 .6 1.8H6v11a1.6 1.6 0 0 0 1.6 1.6h16.8a1.6 1.6 0 0 0 1.6-1.6v-11h2.6a1 1 0 0 0 .6-1.8z"
        />
        <path className="window" d="M11 17h4v4h-4zM17 17h4v4h-4zM11 22.6h4v3.4h-4zM17 22.6h4v3.4h-4z" />
      </svg>
    ))}
  </div>
);
