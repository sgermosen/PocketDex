import type { ComponentRef, Ref } from 'react';
import type { Text } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import { vinyl } from '../theme/colours.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';
import { TYPE } from '../theme/type.ts';
import { isTooLong, titleLook } from './title-look.ts';

const TAIL = 24;

/** End of the ribbon: cut like a swallow's tail, folded behind the band. */
function Tail({ side, colour, fold }: { side: 'left' | 'right'; colour: string; fold: string }) {
  return (
    <Svg
      width={TAIL}
      height={46}
      viewBox="0 0 24 46"
      style={[styles.tail, side === 'left' ? { left: 0 } : { right: 0, transform: [{ scaleX: -1 }] }]}
      aria-hidden
    >
      <Path d="M24 6H1.4Q0 6 .6 7.4L8 25 .6 42.6Q0 44 1.4 44H24Z" fill={colour} />
      <Path d="M24 6V0L14 6Z" fill={fold} />
      <Path d="M4 10.6H24M4 39.4H24" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.6} strokeDasharray="4 3.4" />
    </Svg>
  );
}

export interface RibbonTitleProps {
  title: string;
  icon?: IconName;
  colour?: string;
  /** The words. Screen readers start there. */
  ref?: Ref<ComponentRef<typeof Text>> | undefined;
}

/** The name of a place on a satin ribbon. */
export function RibbonTitle({ title, icon, colour, ref }: RibbonTitleProps) {
  const { accent, far } = useTheme();
  const c = colour ? vinyl(colour) : accent;
  const look = titleLook(title);
  const { width, fontScale } = useWindowDimensions();
  /** One long word between two buttons, on the smallest phone: there every point belongs to the letters. With large ones the picture gives way. */
  const letters = Math.min(fontScale * far, TYPE[look.kind].grow);
  const tight =
    look.lines === 1
      ? width < 360 && title.length * letters > (letters > 1 ? 9 : 11)
      : isTooLong(title, width, letters);
  const picture = look.icon && !(tight && letters > 1);
  return (
    <View style={styles.ribbon}>
      <Tail side="left" colour={c.lip} fold={c.rim} />
      <Tail side="right" colour={c.lip} fold={c.rim} />
      <View
        style={[
          styles.band,
          tight && styles.tight,
          {
            backgroundColor: c.face,
            boxShadow: `${SHADOW.low}, inset 0px 3px 0px ${c.light}, inset 0px -4px 0px ${c.shade}`,
          },
        ]}
      >
        <View style={[styles.thread, { top: 6, borderColor: c.on }]} />
        <View style={[styles.thread, { bottom: 7, borderColor: c.on }]} />
        <Ink value={c.on}>
          {icon && picture ? <Icon name={icon} size={30} /> : null}
          <Words
            ref={ref}
            kind={look.kind}
            lines={look.lines}
            minimumFontScale={0.6}
            align="center"
            style={styles.title}
          >
            {title}
          </Words>
        </Ink>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: { flexShrink: 1, maxWidth: '100%', alignSelf: 'center', paddingHorizontal: TAIL - 10, paddingBottom: 6 },
  // at the lower edge, also of a ribbon with two lines
  tail: { position: 'absolute', bottom: 2 },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    minHeight: 50,
    paddingHorizontal: SPACE.normal,
    paddingVertical: SPACE.small,
    borderRadius: 7,
  },
  tight: { paddingHorizontal: SPACE.small },
  thread: {
    position: 'absolute',
    left: 6,
    right: 6,
    height: 0,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    opacity: 0.4,
  },
  title: { flexShrink: 1 },
});
