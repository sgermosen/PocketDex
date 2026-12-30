/** The glass of the globe seen from above, as parts of a drawing: what stands on the map of the grown-ups and what lies in the hand is the same thing. */
import { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { mix } from '../ui/theme/colour-math.ts';
import { colours } from '../ui/theme/colours.ts';

export interface RoundGlassProps {
  /** Of the drawing, in both directions. */
  middle: number;
  r: number;
  /** Width of its sewn rim. */
  rim: number;
  /** Lies in the glass, below its rim. */
  children?: React.ReactNode;
  testID?: string;
}

export function RoundGlass({ middle, r, rim, children, testID }: RoundGlassProps) {
  const at = (degrees: number, share: number): string => {
    const angle = (degrees * Math.PI) / 180;
    return `${middle + Math.cos(angle) * r * share} ${middle + Math.sin(angle) * r * share}`;
  };
  const shine = (from: number, to: number) => (
    <Path
      d={`M${at(from, 0.87)}A${r * 0.87} ${r * 0.87} 0 0 1 ${at(to, 0.87)}`}
      stroke="#ffffff"
      strokeOpacity={0.85}
      strokeWidth={Math.max(5, r * 0.055)}
      strokeLinecap="round"
      fill="none"
    />
  );
  return (
    <>
      <Defs>
        <RadialGradient id="glass-body" cx="0.4" cy="0.34" r="0.68">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.2} />
          <Stop offset="0.45" stopColor="#ffffff" stopOpacity={0.02} />
          <Stop offset="0.8" stopColor="#bcd3f5" stopOpacity={0.06} />
          <Stop offset="1" stopColor="#6f95d6" stopOpacity={0.3} />
        </RadialGradient>
      </Defs>
      {[13, 9, 5].map((wide) => (
        <Circle
          key={wide}
          cx={middle + 1.5}
          cy={middle + 4}
          r={r}
          fill="none"
          stroke={colours.ink}
          strokeOpacity={0.07}
          strokeWidth={rim + wide}
        />
      ))}
      <Circle cx={middle} cy={middle} r={r} fill="url(#glass-body)" testID={testID} />
      {children}
      <Circle
        cx={middle}
        cy={middle}
        r={r}
        fill="none"
        stroke={mix(colours.navy, colours.ink, 0.4)}
        strokeWidth={rim}
      />
      <Circle cx={middle} cy={middle} r={r} fill="none" stroke={colours.navy} strokeWidth={rim - 2.5} />
      <Circle
        cx={middle}
        cy={middle}
        r={r}
        fill="none"
        stroke="#f4dfae"
        strokeWidth={1.8}
        strokeDasharray="6.5 5.5"
        strokeLinecap="round"
      />
      {shine(197, 243)}
      {shine(253, 258)}
    </>
  );
}
