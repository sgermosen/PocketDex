import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StageScene } from '../contracts/stage.ts';
import { useNotesBelow } from '../ui/shell/toasts.ts';
import { Card } from '../ui/surfaces/Card.tsx';
import { useRoom } from '../ui/surfaces/room.ts';
import type { ScreenHeaderProps } from '../ui/surfaces/ScreenHeader.tsx';
import { ScreenHeader } from '../ui/surfaces/ScreenHeader.tsx';
import { SoftEdges, useEdges } from '../ui/surfaces/SoftEdges.tsx';
import { useTheme } from '../ui/theme/theme.tsx';
import { READING_WIDTH, SPACE, TOUCH } from '../ui/theme/tokens.ts';
import { useStage, useStageMissing } from './hooks.ts';
import { frameOf } from './on-stage.ts';

export interface OnStageProps extends Partial<ScreenHeaderProps> {
  scene: StageScene | null;
  /** Right below the header: a ribbon, one note, somebody who talks. */
  under?: React.ReactNode;
  /** Round buttons one above the other at the edge of the thumb: right, or left for left-handed people. They end above the panel. */
  side?: React.ReactNode;
  /** Paper at the bottom. Scrolls inside when it is too high. */
  panel?: React.ReactNode;
  /** The one big next step, below the panel. Also for everything that brings its own ground. */
  footer?: React.ReactNode;
  /** Drawn in the free middle when the phone has no 3D picture, for example a <Portrait>. Gets smaller by itself when the middle is low. */
  instead?: React.ReactNode;
  /** Toys over the free middle: a ribbon to draw, faces to choose. */
  children?: React.ReactNode;
  testID?: string;
}

/**
 * Frame of a screen that lies over the 3D picture. It keeps the edges free for the phone and the shell, tells the camera what is
 * covered, and lets every touch through to the picture that does not hit a toy. For lists and long texts take <Page>.
 */
export function OnStage({
  scene,
  title,
  under,
  side,
  panel,
  footer,
  instead,
  children,
  testID,
  ...header
}: OnStageProps) {
  const room = useRoom();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { leftHanded } = useTheme();
  const missing = useStageMissing();
  const [size, setSize] = useState({ head: 0, panel: 0, foot: 0 });
  const measure =
    (part: keyof typeof size) =>
    ({ nativeEvent: { layout } }: LayoutChangeEvent): void =>
      setSize((old) => (old[part] === layout.height ? old : { ...old, [part]: layout.height }));

  const top = insets.top + room.top + SPACE.small;
  const bottom = (room.bottom || insets.bottom) + SPACE.normal;
  // a part that is gone reports nothing any more; when it comes back its last size is the best guess
  const { panelMost, covers } = frameOf({
    height,
    top,
    bottom,
    head: title || under ? size.head : 0,
    panel: panel ? size.panel : 0,
    foot: footer ? size.foot : 0,
  });
  const { above, below, scrolls } = useEdges();
  useStage(scene, { covers });
  useNotesBelow(room.top + (title || under ? size.head : 0));

  return (
    <View style={[styles.screen, { paddingTop: top, paddingBottom: bottom }]} pointerEvents="box-none" testID={testID}>
      {title || under ? (
        <View style={[styles.part, styles.head]} onLayout={measure('head')} pointerEvents="box-none">
          {title ? <ScreenHeader title={title} {...header} /> : null}
          {under}
        </View>
      ) : null}
      <View style={styles.free} pointerEvents="box-none">
        {missing && instead ? <Instead>{instead}</Instead> : null}
        {children}
        {side ? (
          <View style={[styles.side, leftHanded ? styles.left : styles.right]} pointerEvents="box-none">
            {side}
          </View>
        ) : null}
      </View>
      {panel ? (
        <View style={styles.part} onLayout={measure('panel')} pointerEvents="box-none">
          <Card style={styles.card}>
            <View style={styles.window}>
              <ScrollView
                style={{ maxHeight: panelMost - 2 * SEAM }}
                contentContainerStyle={styles.panel}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                {...scrolls}
              >
                {panel}
              </ScrollView>
              <SoftEdges above={above} below={below} inset={SEAM} />
            </View>
          </Card>
        </View>
      ) : null}
      {footer ? (
        <View style={styles.part} onLayout={measure('foot')} pointerEvents="box-none">
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/** Small phones have the lowest middle, and they are the ones without a 3D picture. */
function Instead({ children }: { children: React.ReactNode }) {
  const [room, setRoom] = useState<number | null>(null);
  const [own, setOwn] = useState<number | null>(null);
  const share = own && room !== null ? Math.min(1, (room - 2 * SPACE.small) / own) : 1;
  // as small as a button it says nothing any more, and with no room at all it would lie behind the words
  const hidden = own === null || room === null || share < 0.2;
  return (
    <View
      style={styles.instead}
      pointerEvents="none"
      onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
    >
      <View
        style={{ opacity: hidden ? 0 : 1, transform: [{ scale: Math.max(0.2, share) }] }}
        onLayout={({ nativeEvent }) => setOwn(nativeEvent.layout.height)}
      >
        {children}
      </View>
    </View>
  );
}

/** Just inside of the sewn edge: no line of text runs across the thread. */
const SEAM = 9;
/** Three columns are room enough for all buttons that a small phone can hold. */
const SIDE_WIDTH = TOUCH * 3 + SPACE.small * 2;

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center' },
  part: {
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    paddingBottom: SPACE.small,
    gap: SPACE.small,
  },
  // a toy in the middle may darken the whole screen, the way out stays bright
  head: { zIndex: 1 },
  free: { flex: 1, alignSelf: 'stretch' },
  instead: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  side: {
    position: 'absolute',
    top: 0,
    bottom: SPACE.small,
    width: SIDE_WIDTH,
    flexDirection: 'column-reverse',
    alignContent: 'flex-start',
    gap: SPACE.small,
  },
  right: { right: SPACE.normal, flexWrap: 'wrap-reverse' },
  left: { left: SPACE.normal, flexWrap: 'wrap' },
  card: { padding: 0 },
  window: { marginVertical: SEAM },
  panel: { paddingHorizontal: SPACE.normal, paddingVertical: SPACE.normal - SEAM, gap: SPACE.small },
});
