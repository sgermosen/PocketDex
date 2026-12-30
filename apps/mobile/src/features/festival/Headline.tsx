import type { ComponentRef } from 'react';
import { memo, useMemo } from 'react';
import type { Text } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { star } from '../../ui/icons/draw.ts';
import { useRoom, Words } from '../../ui/index.ts';
import type { Print } from './prints/print.ts';
import { canBeSet, headlineOf } from './type/headline.ts';

/** On a phone the name takes a third of the width in height. On a tablet the picture is more important. */
const SHARE = 0.345;
const HIGHEST = 190;
/** How far the shade of the letters reaches to the lower right. */
const SHADE = 3.2;
const COPIES = 4;

/** The name of a festival in wooden letters: they fill the whole width, and no phone has to know the typeface. */
export const Headline = memo(function Headline({ name, print, width }: { name: string; print: Print; width: number }) {
  const { heading } = useRoom();
  const { bend, inks } = print;
  const set = useMemo(
    () =>
      canBeSet(name)
        ? headlineOf(name, { width: width - SHADE, room: Math.min(HIGHEST, width * SHARE), bend })
        : undefined,
    [name, width, bend],
  );
  if (!set)
    return (
      <Words ref={heading} kind="display" align="center" color={inks.key}>
        {name}
      </Words>
    );
  const height = set.height + SHADE + 1;
  return (
    <View
      // screen readers begin here, as they do with every title
      ref={heading as React.RefObject<ComponentRef<typeof Text>>}
      accessible
      accessibilityRole="header"
      accessibilityLabel={name}
      style={[styles.whole, { height }]}
    >
      <Svg width={width} height={height} viewBox={`0 ${set.top - 0.5} ${width} ${height}`} aria-hidden>
        {Array.from({ length: COPIES }, (_, i) => {
          const far = (SHADE * (i + 1)) / COPIES;
          return (
            <G key={i} x={far} y={far} fill={inks.second}>
              <Path d={set.letters} />
              <Path d={set.bars} />
            </G>
          );
        })}
        <G fill={inks.key}>
          <Path d={set.letters} />
          <Path d={set.bars} />
        </G>
        {set.free.map(({ x, y, size }) => (
          <G key={`${x} ${y}`}>
            <Path d={star(x, y, size / 2, size / 5, 8, 1)} fill={inks.second} />
            <Path d={star(x, y, size / 4, size / 9, 4, 0.6)} fill={inks.key} />
          </G>
        ))}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({ whole: { alignSelf: 'stretch' } });
