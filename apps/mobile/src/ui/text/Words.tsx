import type { ComponentRef, Ref } from 'react';
import { memo } from 'react';
import type { TextProps, TextStyle } from 'react-native';
import { Platform, StyleSheet, Text } from 'react-native';
import { colours, vinyl } from '../theme/colours.ts';
import { useInk, useTheme } from '../theme/theme.tsx';
import type { TypeName } from '../theme/type.ts';
import { TYPE } from '../theme/type.ts';
// a phone has other files for these three, so the imports have no ending
import { useLetters } from './letters';
import { useShrink } from './shrink';
import { useWhole } from './whole';

export interface WordsProps extends Omit<TextProps, 'style'> {
  kind?: TypeName;
  /** soft = second line; accent = colour of the globe. Any '#rrggbb' works too. */
  color?: 'ink' | 'soft' | 'cream' | 'accent' | 'good' | 'careful' | 'stop' | (string & {});
  align?: 'left' | 'center' | 'right';
  /** Longest number of lines. One line shrinks a little before it is cut. Several become more of them where somebody needs large letters. */
  lines?: number;
  style?: TextStyle | (TextStyle | undefined | false)[];
  ref?: Ref<ComponentRef<typeof Text>> | undefined;
}

/** One line may shrink to this share before it is cut. What was enlarged may give all of that back: a word that fits with small letters fits with large ones, too. */
const LEAST = 0.78;
/** An icon may be as light as these colours are, words need more. */
const MEANINGS = {
  good: vinyl(colours.good).ink,
  careful: vinyl(colours.careful).ink,
  stop: vinyl(colours.stop).ink,
};
const HEADERS: ReadonlySet<TypeName> = new Set(['display', 'title', 'heading']);

/** All text of the app. Follows the text size of the phone and the ink of the surface it stands on. */
export const Words = memo(function Words({ kind = 'body', color, align, lines, style, ref, ...rest }: WordsProps) {
  const { accent, grownUp } = useTheme();
  const surface = useInk();
  const { grow, ...type } = TYPE[kind];
  const named: Record<string, string> = {
    ink: colours.ink,
    soft: surface === colours.ink ? colours.inkSoft : surface,
    cream: colours.cream,
    accent: accent.ink,
    ...MEANINGS,
  };
  const most = rest.maxFontSizeMultiplier ?? grow;
  const { asked, ours } = useLetters(most);
  const several = lines !== 1;
  const whole = useWhole(rest.children, most, asked, several);
  const by = ours ? Math.min(asked, whole.most) : 1;
  const least = (rest.minimumFontScale ?? LEAST) / Math.max(1, asked);
  // grown-up places read like a letter, not like a toy
  const drawn = { ...type, ...(grownUp && kind === 'body' ? GROWN_UP : null), ...StyleSheet.flatten(style) };
  const fontSize = drawn.fontSize * by;
  const lineHeight = drawn.lineHeight * by;
  // also with several lines: a long word that is torn apart is harder to read than a smaller one
  const text = useShrink(
    ref,
    fontSize,
    several ? null : least,
    several && by > 1 ? { least: 1 / by, line: lineHeight } : null,
  );
  return (
    <Text
      ref={text}
      {...(HEADERS.has(kind) ? { accessibilityRole: 'header' as const } : {})}
      {...(lines === undefined
        ? {}
        : lines === 1
          ? { numberOfLines: 1, adjustsFontSizeToFit: true }
          : { numberOfLines: Math.ceil(lines * Math.max(1, asked)) })}
      {...rest}
      allowFontScaling={!ours}
      maxFontSizeMultiplier={whole.most}
      {...(whole.onTextLayout ? { onTextLayout: whole.onTextLayout } : {})}
      {...(lines === 1 ? { minimumFontScale: least } : {})}
      style={[
        FLAT,
        { color: color ? (named[color] ?? color) : surface },
        align && { textAlign: align },
        drawn,
        !!drawn.textShadowRadius && GLOWS,
        by !== 1 && { fontSize, lineHeight },
      ]}
    />
  );
});

/** Android adds empty space above and below letters; without it text sits in the middle of buttons on both systems. */
const FLAT: TextStyle = Platform.OS === 'android' ? { includeFontPadding: false, textAlignVertical: 'center' } : {};
/** Android cuts a shadow at the edge of its text, and a glow becomes a box. */
const GLOWS: TextStyle = Platform.OS === 'android' ? { overflow: 'visible' } : {};
const GROWN_UP: TextStyle = { fontSize: 16, lineHeight: 23 };
