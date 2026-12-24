import { content } from '@game/content';

/** The two colours of a creature: enough to recognise it in a list. */
export function SpeciesDot({ id, size = 18 }: { id: string; size?: number }) {
  const [main, accent] = content.speciesById.get(id)?.tint ?? ['var(--line-strong)', 'var(--line)'];
  return (
    <svg className="species-dot" width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="8.5" fill={main} />
      <path d="M9 17.5a8.5 8.5 0 0 0 7.36-12.75A10 10 0 0 1 9 17.5z" fill={accent} />
      <circle cx="6.4" cy="8.2" r="1.15" fill="#1d1d28" />
      <circle cx="11.6" cy="8.2" r="1.15" fill="#1d1d28" />
      <circle cx="9" cy="9" r="8.25" fill="none" stroke="#000" strokeOpacity="0.14" strokeWidth="0.5" />
    </svg>
  );
}
