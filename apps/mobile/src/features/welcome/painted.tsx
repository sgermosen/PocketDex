/** What stands in the globe of the first story, and later all around: the same tree and the same house, small and large. */
import { Circle, G, Path } from 'react-native-svg';

interface PlaceProps {
  /** Where it stands: the middle of its foot. */
  x: number;
  y: number;
  size: number;
}

export const Tree = ({ x, y, size, leaves, trunk }: PlaceProps & { leaves: string; trunk: string }) => (
  <G transform={[size, 0, 0, size, x, y]}>
    <Path d="M-6 4Q-3 -20 -5 -44H5Q3 -20 7 4Z" fill={trunk} />
    <Circle cx={-17} cy={-56} r={21} fill={leaves} />
    <Circle cx={17} cy={-54} r={22} fill={leaves} />
    <Circle cx={0} cy={-78} r={26} fill={leaves} />
    <Circle cx={-8} cy={-86} r={9} fill="#ffffff" opacity={0.2} />
    <Circle cx={-24} cy={-61} r={6} fill="#ffffff" opacity={0.16} />
    <Path d="M-34 -46Q-16 -30 2 -42T37 -48A22 22 0 0 1 4 -36A21 21 0 0 1 -34 -46Z" fill="#123a2a" opacity={0.16} />
  </G>
);

export interface HouseProps extends PlaceProps {
  wall: string;
  roof: string;
  door: string;
  /** Behind the window. */
  lamp: string;
}
export const House = ({ x, y, size, wall, roof, door, lamp }: HouseProps) => (
  <G transform={[size, 0, 0, size, x, y]}>
    <Path d="M20 -74V-92H31V-66Z" fill={door} />
    <Path d="M-36 6V-46L0 -78L36 -46V6Z" fill={wall} />
    <Path d="M36 6V-46L24 -57V6Z" fill="#7a3f22" opacity={0.14} />
    <Path
      d="M-46 -40Q-49 -45 -44 -49L-4 -85Q0 -88 4 -85L44 -49Q49 -45 46 -40Q42 -36 38 -39L0 -72L-38 -39Q-42 -36 -46 -40Z"
      fill={roof}
    />
    <Path d="M-23 6V-18A10 10 0 0 1 -3 -18V6Z" fill={door} />
    <Circle cx={-7} cy={-7} r={1.7} fill="#ffd35c" />
    <Path d="M8 -34H25V-15H8Z" fill={lamp} />
    <Path d="M16.5 -34V-15M8 -24.5H25" stroke={door} strokeWidth={2.4} />
    <Path d="M8 -34H25V-15H8Z" fill="none" stroke={door} strokeWidth={3} strokeLinejoin="round" />
  </G>
);
