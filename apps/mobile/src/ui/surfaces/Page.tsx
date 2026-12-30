import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '../icons/names.ts';
import { TypingProvider, useRoomToType } from '../keyboard.ts';
import { FAR, FarProvider, useBigScreen } from '../text/far.ts';
import { colours } from '../theme/colours.ts';
import { Ink } from '../theme/theme.tsx';
import { READING_WIDTH, SPACE } from '../theme/tokens.ts';
import { AroundListProvider, useCoversStage, useRoom } from './room.ts';
import type { ScreenHeaderProps } from './ScreenHeader.tsx';
import { ScreenHeader } from './ScreenHeader.tsx';
import { ScrollWindow } from './ScrollWindow.tsx';

export interface PageProps extends Partial<Omit<ScreenHeaderProps, 'icon'>> {
  icon?: IconName;
  /** clear = the 3D picture stays visible behind the content; paper = a calm page (album, settings, grown-ups). */
  ground?: 'clear' | 'paper';
  /** false for pages with their own gestures or a <LongList>, which needs the whole height: a full screen, or a sheet that is `tall`. */
  scroll?: boolean;
  /** The one big next step. Stays at the bottom while the page scrolls. */
  footer?: React.ReactNode;
  testID?: string;
  children?: React.ReactNode;
}

/**
 * Frame of a full screen or of a sheet: safe edges, header, scrolling content, next step at the bottom. In a sheet it
 * takes only the height it needs, unless the sheet is tall. The space for HUD and tab bar is added by itself.
 * What has `flexGrow: 1` on it gets the rest of the page, and more than that when it needs it: then the page scrolls.
 */
export function Page({ title, icon, ground = 'clear', scroll = true, footer, testID, children, ...header }: PageProps) {
  const insets = useSafeAreaInsets();
  const room = useRoom();
  const sheet = room.kind === 'sheet';
  /** Fills the height that is there. A sheet is only as high as what lies on it. */
  const grows = !sheet || room.tall === true;
  useCoversStage(ground === 'paper');
  const type = useRoomToType();
  /** A sheet stands on the keyboard as a whole. Under a page there is neither tab bar nor safe edge then. */
  const covered = sheet ? 0 : type.covered;
  const top = sheet ? 0 : insets.top + room.top + SPACE.small;
  const bottom = (sheet || covered ? 0 : room.bottom || insets.bottom) + SPACE.normal;
  const far = useBigScreen() ? FAR : 1;
  const body = (
    <View style={[styles.column, scroll ? styles.grow : grows ? styles.fill : styles.shrink]}>
      {title ? <ScreenHeader title={title} {...(icon ? { icon } : {})} {...header} /> : null}
      <FarProvider value={far}>{children}</FarProvider>
    </View>
  );
  const paper = sheet || ground === 'paper';
  const air = footer ? SPACE.small : bottom;
  const around = useMemo(
    () => ({ below: sheet && !footer ? air + insets.bottom : air, paper, footer: !!footer }),
    [sheet, footer, air, insets.bottom, paper],
  );
  const height = grows ? styles.fill : styles.shrink;
  const content = scroll ? (
    <ScrollWindow
      style={height}
      contentStyle={[styles.content, styles.grow, { paddingTop: top, paddingBottom: footer ? SPACE.large : bottom }]}
      {...(paper ? { soft: { above: true, below: sheet || !!footer || covered > 0 } } : {})}
      clock={sheet ? 0 : insets.top}
      hidden={sheet ? 0 : insets.top + room.top}
    >
      {body}
    </ScrollWindow>
  ) : (
    <View style={[height, styles.content, { paddingTop: top, paddingBottom: air }]}>
      <AroundListProvider value={around}>{body}</AroundListProvider>
    </View>
  );
  return (
    <View testID={testID} style={[height, ground === 'paper' && !sheet && styles.paper, { paddingBottom: covered }]}>
      <TypingProvider value={type.typing}>
        <Ink value={colours.ink}>
          {content}
          {footer ? (
            <View style={[styles.footer, { paddingBottom: bottom }]}>
              <FarProvider value={far}>{footer}</FarProvider>
            </View>
          ) : null}
        </Ink>
      </TypingProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  grow: { flexGrow: 1 },
  paper: { backgroundColor: colours.paper },
  content: { paddingHorizontal: SPACE.normal, alignItems: 'center' },
  column: { width: '100%', maxWidth: READING_WIDTH, gap: SPACE.normal },
  footer: {
    width: '100%',
    // as wide as what lies above it, also on a tablet
    maxWidth: READING_WIDTH + 2 * SPACE.normal,
    alignSelf: 'center',
    paddingHorizontal: SPACE.normal,
    paddingTop: SPACE.small,
    gap: SPACE.small,
  },
});
