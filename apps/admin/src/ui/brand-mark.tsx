/** A lantern flame inside a small glass globe. The same picture as public/favicon.svg, with a highlight on the glass. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M8.6 24h14.8l1.7 4.2a1.3 1.3 0 0 1-1.2 1.8H8.1a1.3 1.3 0 0 1-1.2-1.8z" fill="#0a4a5e" />
      <circle cx="16" cy="13.5" r="11.5" fill="#0f6f8a" />
      <path d="M4.9 16.5c3.7-2.6 7.3-1.5 10.6.2 3.6 1.9 7.6 1.7 11.6-1.2A11.5 11.5 0 0 1 4.9 16.5z" fill="#0a4a5e" />
      <path d="M16 5.5c2.9 3.2 4.3 5.3 4.3 7.7a4.3 4.3 0 0 1-8.6 0c0-2.4 1.4-4.5 4.3-7.7z" fill="#f5b44a" />
      <path d="M16 10.5c1.3 1.5 1.9 2.5 1.9 3.5a1.9 1.9 0 0 1-3.8 0c0-1 .6-2 1.9-3.5z" fill="#fff0cc" />
      <path
        d="M7.3 11.2a9 9 0 0 1 4.1-5.5"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
