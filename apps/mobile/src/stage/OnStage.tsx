import type { ComponentRef } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StageScene } from '../contracts/stage.ts';
import { useNotesBelow } from '../ui/shell/toasts.ts';
import { Card } from '../ui/surfaces/Card.tsx';
import { useRoom } from '../ui/surfaces/room.ts';
import type { ScreenHeaderProps } from '../ui/surfaces/ScreenHeader.tsx';
import { ScreenHeader } from '../ui/surfaces/ScreenHeader.tsx';
import { Scroller } from '../ui/surfaces/Scroller.tsx';
import { SoftEdges, useEdges } from '../ui/surfaces/SoftEdges.tsx';
import { useSize } from '../ui/surfaces/use-size.ts';
import { SpokenTitle } from '../ui/text/SpokenTitle.tsx';
import { useTheme } from '../ui/theme/theme.tsx';
import { READING_WIDTH, SPACE, TOUCH } from '../ui/theme/tokens.ts';
import { nameOf } from './actors/arrivals.ts';
import { useStage, useStageMissing } from './hooks.ts';
import { coveredBeside, drawingOf, frameOf } from './on-stage.ts';
import { useStandIn } from './use-stand-in.ts';

export interface OnStageProps extends Partial<ScreenHeaderProps> {
  scene: StageScene | null;
  /** What a screen reader calls this place, when no title says it. Nobody sees it. */
  spoken?: string;
  /** Right below the header: a ribbon, one note, somebody who talks. */
  under?: React.ReactNode;
  /** Round buttons one above the other at the edge of the thumb: right, or left for left-handed people. They end above the panel. */
  side?: React.ReactNode;
  /** Paper at the bottom. Scrolls inside when it is too high. */
  panel?: React.ReactNode;
  /** The one big next step, below the panel. Also for everything that brings its own ground. */
  footer?: React.ReactNode;
  /**
   * Drawn in the free middle when the phone has no 3D picture, for example a <Portrait>, and in a showcase also as long as the model of whoever
   * stands there is on its way. By itself it gets smaller when the middle is low
   * and makes room for the round buttons.
   */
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
  spoken,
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
  const standsIn = useStandIn(instead && scene?.kind === 'showcase' ? subjectOf(scene) : NOBODY);
  const [{ height: headHeight }, headView] = useSize();
  const [{ height: panelHeight }, panelView] = useSize();
  const [{ height: footHeight }, footView] = useSize();

  const top = insets.top + room.top + SPACE.small;
  const bottom = (room.bottom || insets.bottom) + SPACE.normal;
  // a part that is gone reports nothing any more; when it comes back its last size is the best guess
  const { panelMost, covers } = frameOf({
    height,
    top,
    bottom,
    head: title || under ? headHeight : 0,
    panel: panel ? panelHeight : 0,
    foot: footer ? footHeight : 0,
  });
  const { above, below, scrolls } = useEdges();
  const buttons = useRef<Box | null>(null);
  const [beside, setBeside] = useState(0);
  // a button more or less changes the size of nothing that would tell us
  useLayoutEffect(() => setBeside(reachOf(buttons.current, leftHanded)));
  useStage(scene?.kind === 'showcase' && standsIn ? { ...scene, painted: true } : scene, {
    covers: { ...covers, ...coveredBeside(beside, leftHanded) },
  });
  useNotesBelow(room.top + (title || under ? headHeight : 0));

  return (
    <View style={[styles.screen, { paddingTop: top, paddingBottom: bottom }]} pointerEvents="box-none" testID={testID}>
      {spoken && !title ? <SpokenTitle>{spoken}</SpokenTitle> : null}
      {title || under ? (
        <View {...headView} style={[styles.part, styles.head]} pointerEvents="box-none">
          {title ? <ScreenHeader title={title} {...header} /> : null}
          {under}
        </View>
      ) : null}
      <View style={[styles.free, !!side && styles.oneRow]} pointerEvents="box-none">
        {instead && (missing || standsIn) ? (
          <Animated.View
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
            {...(missing
              ? {}
              : { entering: FadeIn.duration(260), exiting: FadeOut.duration(320), testID: 'stands-in' })}
          >
            <Instead beside={beside}>{instead}</Instead>
          </Animated.View>
        ) : null}
        {children}
        {side ? (
          <View ref={buttons} style={[styles.side, leftHanded ? styles.left : styles.right]} pointerEvents="box-none">
            {side}
          </View>
        ) : null}
      </View>
      {panel ? (
        <View {...panelView} style={styles.part} pointerEvents="box-none">
          <Card style={styles.card}>
            <View style={styles.window}>
              <Scroller
                style={{ maxHeight: panelMost - 2 * SEAM }}
                contentContainerStyle={styles.panel}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                {...scrolls}
              >
                {panel}
              </Scroller>
              <SoftEdges above={above} below={below} inset={SEAM} />
            </View>
          </Card>
        </View>
      ) : null}
      {footer ? (
        <View {...footView} style={[styles.part, styles.foot]} pointerEvents="box-none">
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const NOBODY: readonly string[] = [];
/** Whose model the picture is about. A thing of the stall is not somebody. */
function subjectOf({ subject }: Extract<StageScene, { kind: 'showcase' }>): readonly string[] {
  if ('model' in subject) return NOBODY;
  return [nameOf('creature' in subject ? subject.creature : null)];
}

type Box = ComponentRef<typeof View>;
/** How far the round buttons come into the middle, counted from the edge of the screen. */
function reachOf(place: Box | null, leftHanded: boolean): number {
  if (!place) return 0;
  const edge = place.getBoundingClientRect();
  const reach = Array.from(place.children, (one) => {
    const { left, right } = one.getBoundingClientRect();
    return leftHanded ? right - edge.left : edge.right - left;
  });
  return reach.length ? SPACE.normal + Math.max(...reach) : 0;
}

/** Small phones have the lowest middle, and they are the ones without a 3D picture. */
function Instead({ beside, children }: { beside: number; children: React.ReactNode }) {
  const { leftHanded } = useTheme();
  const [room, middle] = useSize();
  const [own, drawing] = useSize();
  const { scale, shift } = own.height ? drawingOf({ room, own, beside }) : { scale: 0, shift: 0 };
  return (
    <View {...middle} style={styles.instead} pointerEvents="none">
      <View
        {...drawing}
        style={{
          opacity: scale > 0 ? 1 : 0,
          transform: [{ translateX: leftHanded ? shift : -shift }, { scale: scale || 1 }],
        }}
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
  // very large letters: what can scroll in here gives way, so that the button below it stays on the screen
  foot: { flexShrink: 1 },
  free: { flex: 1, alignSelf: 'stretch' },
  // of the round buttons, whatever else is there
  oneRow: { minHeight: TOUCH + 2 * SPACE.small },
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
