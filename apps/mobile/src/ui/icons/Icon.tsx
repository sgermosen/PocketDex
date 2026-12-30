import { memo, useId, useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { alpha } from '../theme/colour-math.ts';
import { useInk } from '../theme/theme.tsx';
import type { Drawing, Mark } from './draw.ts';
import { SIGN, SIGN_SHADE } from './draw.ts';
import type { IconName } from './names.ts';
import { DRAWINGS, iconOr } from './names.ts';

/** The second tone of a sign is the same ink, a little thinner, so it fits every surface. */
const paint = (value: string | undefined, sign: string): string | undefined =>
  value === SIGN ? sign : value === SIGN_SHADE ? alpha(sign, 0.62) : value;

const line = (mark: Mark, key: number, sign: string) => (
  <Path
    key={key}
    d={mark.d}
    fill={paint(mark.fill, sign) ?? 'none'}
    {...(mark.holes ? { fillRule: 'evenodd' as const } : {})}
    {...(mark.stroke
      ? {
          stroke: paint(mark.stroke, sign)!,
          strokeWidth: mark.width ?? 1,
          strokeLinecap: mark.cap ?? ('round' as const),
          strokeLinejoin: 'round' as const,
        }
      : {})}
    {...(mark.opacity === undefined ? {} : { opacity: mark.opacity })}
    {...(mark.move ? { transform: [1, 0, 0, 1, mark.move[0], mark.move[1]] as const } : {})}
  />
);

/** A drawing as react-native-svg elements. Every cut shape is defined once, neighbours with the same cut share a group. */
export function drawingToSvg(
  drawing: Drawing,
  scope: string,
  sign: string,
): { cuts: React.ReactNode[]; body: React.ReactNode[] } {
  const ids = new Map<string, string>();
  const cuts: React.ReactNode[] = [];
  const cutId = (d: string): string => {
    const known = ids.get(d);
    if (known) return known;
    const id = `${scope}${ids.size}`;
    ids.set(d, id);
    cuts.push(
      <ClipPath key={id} id={id}>
        <Path d={d} />
      </ClipPath>,
    );
    return id;
  };
  const body: React.ReactNode[] = [];
  for (let i = 0; i < drawing.length; ) {
    const first = drawing[i]!;
    let end = i + 1;
    while (
      end < drawing.length &&
      drawing[end]!.clip === first.clip &&
      drawing[end]!.within === first.within &&
      samePlace(drawing[end]!, first)
    )
      end++;
    let part: React.ReactNode = drawing.slice(i, end).map((mark, k) => line(mark, k, sign));
    if (first.clip) part = <G clipPath={`url(#${cutId(first.clip)})`}>{part}</G>;
    if (first.within) part = <G clipPath={`url(#${cutId(first.within)})`}>{part}</G>;
    body.push(
      <G
        key={i}
        {...(first.place ? { transform: [...first.place] as [number, number, number, number, number, number] } : {})}
      >
        {part}
      </G>,
    );
    i = end;
  }
  return { cuts, body };
}
const samePlace = (a: Mark, b: Mark): boolean => (a.place ? a.place.every((v, i) => v === b.place?.[i]) : !b.place);

export interface IconProps {
  name: IconName;
  size?: number;
  /** Only for one-colour signs, as '#rrggbb'. Default: the ink of the surface around it. */
  color?: string;
  /** Read by a screen reader. Leave it out when text next to the icon says the same. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export const Icon = memo(function Icon({ name, size = 32, color, label, style }: IconProps) {
  const ink = useInk();
  const scope = `i${useId().replace(/\W/g, '')}`;
  const sign = color ?? ink;
  // a newer server may send a picture message or a feeling that this version cannot draw yet
  const { cuts, body } = useMemo(() => drawingToSvg(DRAWINGS[iconOr(name)], scope, sign), [name, scope, sign]);
  const picture = (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      style={[{ overflow: 'visible' }, label ? undefined : style]}
      aria-hidden
    >
      {cuts.length ? <Defs>{cuts}</Defs> : null}
      {body}
    </Svg>
  );
  if (!label) return picture;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={style}>
      {picture}
    </View>
  );
});
