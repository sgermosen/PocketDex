/** Grass and flowers inside the glass. The globe stands here already, but its streets have not come yet: until then the game is a meadow. */
import Svg, { Circle, G, Path } from 'react-native-svg';

const FLOWERS = ['#ffffff', '#ffd563', '#f4a08e', '#a5b4ee'] as const;
const BLADES = 'M-5.5 0C-5 -4 -6 -7 -8.5 -9.5M-1.5 0C-1.5 -5 -1 -8 0.5 -11.5M3 0C3 -4 4.5 -6.5 7 -8.5';
/** Five petals around 0, -9 and the stalk below them. */
const PETALS = Array.from({ length: 5 }, (_, i) => {
  const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
  const [x, y] = [Math.cos(angle) * 3.1, -9 + Math.sin(angle) * 3.1];
  return `M${x - 2.3} ${y}a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0Z`;
}).join('');

/** Spread like the seeds of a sunflower: no gap and no crowd. Those at the back come first, so that the nearer ones stand in front of them. */
const PLANTS = Array.from({ length: 34 }, (_, i) => {
  const angle = i * 2.4;
  const far = Math.sqrt((i + 1) / 35) * 0.86;
  return { id: i, x: Math.cos(angle) * far, y: Math.sin(angle) * far, colour: i % 2 ? FLOWERS[(i >> 1) % 4] : null };
}).sort((a, b) => a.y - b.y);

/** `r` = as far as the grass goes, in the middle of a square with this side. */
export function Meadow({ side, r }: { side: number; r: number }) {
  const large = Math.max(0.9, r / 130);
  return (
    <Svg width={side} height={side}>
      <Circle cx={side / 2} cy={side / 2} r={r} fill="#c4dc9c" />
      {PLANTS.map(({ id, x, y, colour }) => (
        <G key={id} transform={`translate(${side / 2 + x * r} ${side / 2 + y * r + 5}) scale(${large})`}>
          {colour ? (
            <>
              <Path d="M0 0V-7" stroke="#84ad5c" strokeWidth={1.6} strokeLinecap="round" />
              <Path d={PETALS} fill={colour} />
              <Circle cx={0} cy={-9} r={1.8} fill="#e9a23b" />
            </>
          ) : (
            <Path d={BLADES} stroke="#8fb866" strokeWidth={1.8} strokeLinecap="round" fill="none" />
          )}
        </G>
      ))}
    </Svg>
  );
}
