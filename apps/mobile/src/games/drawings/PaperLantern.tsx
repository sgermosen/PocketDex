import { memo, useId } from 'react';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Heights of the wires on a globe with the radius 100. */
const WIRES = [-78, -56, -31, -4, 23, 49, 72];
const wire = (y: number): string => {
  const half = Math.sqrt(100 * 100 - y * y) - 1.5;
  return `M${-half} ${y}Q0 ${y + 15} ${half} ${y}`;
};

/** A globe of thin paper around the creature. Its middle is almost not there, so that nobody disappears behind it. The radius of the paper is 100 of 128. */
export const PaperLantern = memo(function PaperLantern({ size }: { size: number }) {
  const scope = `l${useId().replace(/\W/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox="-128 -128 256 256" aria-hidden>
      <Defs>
        <RadialGradient id={`${scope}p`} cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#ffe9b0" stopOpacity="0.05" />
          <Stop offset="0.55" stopColor="#ffe2a0" stopOpacity="0.12" />
          <Stop offset="0.8" stopColor="#ffd98c" stopOpacity="0.46" />
          <Stop offset="0.94" stopColor="#ffc861" stopOpacity="0.82" />
          <Stop offset="1" stopColor="#ffb440" stopOpacity="0.95" />
        </RadialGradient>
        <RadialGradient id={`${scope}w`} cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
          <Stop offset="0.5" stopColor="#a3590f" stopOpacity="0" />
          <Stop offset="0.78" stopColor="#a3590f" stopOpacity="0.28" />
          <Stop offset="1" stopColor="#a3590f" stopOpacity="0.9" />
        </RadialGradient>
      </Defs>
      <Circle r={99} fill={`url(#${scope}p)`} />
      {WIRES.map((y) => (
        <Path key={y} d={wire(y)} fill="none" stroke={`url(#${scope}w)`} strokeWidth={2.4} />
      ))}
      <Circle r={99} fill="none" stroke="#a3590f" strokeWidth={3.4} />
      <Path
        d="M-88 -36A95 95 0 0 1 -30 -90"
        fill="none"
        stroke="#fffdf2"
        strokeWidth={6}
        strokeLinecap="round"
        strokeOpacity={0.9}
      />
      {/* the wooden ring that holds the paper, and a loop to carry it */}
      <G>
        <Path d="M0 -122A9 9 0 0 1 0 -104A9 9 0 0 1 0 -122Z" fill="none" stroke="#653519" strokeWidth={5} />
        <Rect x={-31} y={-108} width={62} height={16} rx={7} fill="#c98a52" stroke="#653519" strokeWidth={3.2} />
        <Rect x={-24} y={-105} width={48} height={4} rx={2} fill="#efbf85" />
      </G>
    </Svg>
  );
});
