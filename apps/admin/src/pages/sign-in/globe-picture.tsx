/** A quiet evening inside a glass globe: the picture next to the sign-in form. Drawn by hand, no image file. */

const STARS: ReadonlyArray<[x: number, y: number, r: number]> = [
  [150, 118, 1.8],
  [196, 82, 1.3],
  [248, 104, 2.1],
  [300, 74, 1.4],
  [336, 128, 1.8],
  [118, 176, 1.3],
  [284, 150, 1.2],
  [372, 178, 1.5],
  [214, 142, 1.1],
  [168, 196, 1.2],
  [346, 208, 1.1],
  [240, 60, 1.1],
];
const FIREFLIES: ReadonlyArray<[x: number, y: number]> = [
  [142, 262],
  [188, 236],
  [318, 246],
  [356, 282],
  [226, 268],
  [286, 228],
];

export function GlobePicture() {
  return (
    <svg className="globe-picture" viewBox="0 0 480 480" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="gp-sky" cx="50%" cy="34%" r="72%">
          <stop offset="0" stopColor="#1f7d97" />
          <stop offset="0.55" stopColor="#0f5268" />
          <stop offset="1" stopColor="#092f3e" />
        </radialGradient>
        <radialGradient id="gp-glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#f5b44a" stopOpacity="0.4" />
          <stop offset="1" stopColor="#f5b44a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gp-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a5a34" />
          <stop offset="1" stopColor="#5d3a20" />
        </linearGradient>
        <clipPath id="gp-glass">
          <circle cx="240" cy="206" r="168" />
        </clipPath>
      </defs>

      <ellipse cx="240" cy="440" rx="150" ry="13" fill="#04161e" opacity="0.45" />
      <path d="M134 352h212l26 66a14 14 0 0 1-13 19H121a14 14 0 0 1-13-19z" fill="url(#gp-base)" />
      <path d="M127 372h226l5 12H122z" fill="#f5b44a" opacity="0.85" />

      <g clipPath="url(#gp-glass)">
        <circle cx="240" cy="206" r="168" fill="url(#gp-sky)" />
        {STARS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff3d6" opacity="0.85" />
        ))}
        <path d="M60 262c44-44 88-52 132-22 40 27 74 23 112-10 40-34 78-22 116 14v160H60z" fill="#0c4557" />
        <path d="M60 300c56-34 110-36 160-10 52 27 116 20 200-22v140H60z" fill="#0a3a4a" />

        <g fill="#082e3b">
          <path d="M98 286l17-44 17 44zM104 268l11-34 11 34z" />
          <path d="M356 268l15-40 15 40zM361 252l10-31 10 31z" />
        </g>
        <House x={164} y={262} />
        <House x={286} y={270} small />

        <circle cx="242" cy="318" r="112" fill="url(#gp-glow)" opacity="0.8" />
        <path d="M196 408c10-46 26-74 44-96 18 22 34 50 44 96z" fill="#f0d9a8" opacity="0.16" />
        <Walkers />
        {FIREFLIES.map(([x, y], i) => (
          <circle
            key={`${x}-${y}`}
            className="firefly"
            style={{ animationDelay: `${i * 0.7}s` }}
            cx={x}
            cy={y}
            r="2.6"
            fill="#ffe2a0"
          />
        ))}
      </g>

      <circle cx="240" cy="206" r="168" fill="none" stroke="#bfe6f0" strokeOpacity="0.5" strokeWidth="2.5" />
      <path
        d="M112 168a136 136 0 0 1 74-84"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M104 196a138 138 0 0 1 2-10"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

const House = ({ x, y, small }: { x: number; y: number; small?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${small ? 0.82 : 1})`}>
    <path d="M0 0h40v32H0z" fill="#0d3341" />
    <path d="M-6 2L20-20 46 2z" fill="#0a2833" />
    <path d="M28-20h7v12h-7z" fill="#0a2833" />
    <rect x="8" y="9" width="9" height="11" rx="1.5" fill="#ffd07a" />
    <rect x="23" y="9" width="9" height="11" rx="1.5" fill="#ffd07a" />
  </g>
);

/** One big, one small, and a lantern between them. */
const Walkers = () => (
  <g>
    <g fill="#06222c">
      <circle cx="222" cy="288" r="8.5" />
      <path d="M212 300q10-6 20 0l3 26h-6l-2 20h-4l-1-18-1 18h-4l-2-20h-6z" />
      <circle cx="260" cy="308" r="7" />
      <path d="M252 318q8-5 16 0l2 15h-4l-2 13h-3l-1-12-1 12h-3l-2-13h-4z" />
    </g>
    <path d="M234 312q7 8 17 8" stroke="#06222c" strokeWidth="4" strokeLinecap="round" fill="none" />
    <circle cx="242" cy="328" r="20" fill="url(#gp-glow)" />
    <path d="M242 319v4" stroke="#06222c" strokeWidth="1.8" />
    <path d="M242 323c3.6 4 5.2 6.5 5.2 9a5.2 5.2 0 0 1-10.4 0c0-2.5 1.6-5 5.2-9z" fill="#ffd98a" />
  </g>
);
