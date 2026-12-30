import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Permission } from '../../contracts/services.ts';
import { askOnce, useAwake, useInFront } from '../../nav/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useSession } from '../../state/index.ts';
import type { ButtonProps } from '../../ui/index.ts';
import {
  Button,
  colours,
  Icon,
  ROUND,
  SHADOW,
  SPACE,
  useFreeWindow,
  useSaid,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { services } from '../index.ts';
import { sleep } from '../shared/timing.ts';
// a phone has another file for this, so the import has no ending
import { CodeScanner } from './CodeScanner';
import { Example } from './Example.tsx';

export interface ScanWindowProps {
  /** Where to point it, below the window: "At the code on the other phone". It goes while the camera does not open: then there is nothing to point. */
  hint: string;
  /** What came of the last code. It takes the place of the hint, and stays whatever happens to the camera. */
  said?: string | undefined;
  /** The text of a code. It can be anything, also the address of a stranger: look whether it is ours, never open or show it. */
  onCode(text: string): void;
  /** Stops looking, for example while the answer is on the screen. */
  paused?: boolean;
}

/** As wide as this, on a tablet half of the screen. */
const SIDE = 320;
/** Never more than this share of the height, and less with large letters: a sentence and the other way in stand below it, and both are read without scrolling. */
const share = (height: number): number => (height < 640 ? 0.35 : 0.45);
const FOR_LETTERS = 160;
/** Nobody can aim through a smaller one. */
const LEAST = 144;
/** Without a code for this long, a tip comes. */
const PATIENCE_MS = 20_000;
/** A new try has to be seen, even when it ends like the last one. */
const BREATH_MS = 350;
/** What the window says as long as it cannot look. */
const SHUT = { unasked: 'why', denied: 'locked', unavailable: 'stuck', stuck: 'stuck' } as const;

/**
 * A window that looks for a code through the camera, with everything that can happen to a camera. It asks for the camera
 * only after a finger has touched the button, and closes it while another screen lies above. It also says its words aloud
 * and shows what to hold in front of it, for whoever cannot read. Offer a second way beside it that needs no camera.
 */
export function ScanWindow({ hint, said, onCode, paused = false }: ScanWindowProps) {
  const t = useText();
  const inFront = useInFront();
  const { width, height, fontScale } = useFreeWindow();
  /** null = we are still asking; 'stuck' = we may use it, but it does not open. */
  const [camera, setCamera] = useState<Permission | 'stuck' | null>(null);
  const [asking, setAsking] = useState(false);
  const [slow, setSlow] = useState(false);
  const open = camera === 'granted' && inFront;
  useAwake(open);

  const look = useCallback((): void => void services.camera.status().then(setCamera), []);
  useEffect(() => {
    if (!inFront) return;
    look();
    // somebody may have opened the lock in the settings of the phone
    return watchForeground((back) => {
      if (back) look();
    });
  }, [inFront, look]);

  useEffect(() => {
    if (!open || paused) return;
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [open, paused]);
  const tip = t('shell.scan.tip');
  useEffect(() => {
    if (slow) AccessibilityInfo.announceForAccessibility(tip);
  }, [slow, tip]);

  /** One question, however often somebody taps: Android keeps the second one for later, and a second "no" locks the camera. */
  async function ask(): Promise<void> {
    setAsking(true);
    try {
      setCamera(await services.camera.request());
    } finally {
      setAsking(false);
    }
  }
  async function again(): Promise<void> {
    setCamera(null);
    await sleep(BREATH_MS);
    look();
  }
  /** Out of the game and into the settings of the phone: a child goes there with its grown-up. */
  async function unlock(): Promise<void> {
    if (useSession.getState().role === 'kid' && !(await askOnce())) return;
    services.device.openSettings();
  }
  const buttons = {
    why: { label: t('shell.scan.open'), icon: 'sign-camera', busy: asking, onPress: () => void ask() },
    locked: { label: t('shell.scan.settings'), icon: 'sign-unlock', onPress: () => void unlock() },
    stuck: { label: t('common.button.tryAgain'), icon: 'sign-again', onPress: () => void again() },
  } as const satisfies Record<string, ButtonProps>;
  const shut = camera && camera !== 'granted' ? SHUT[camera] : null;
  /** Nobody can point anything at a window that is locked or does not open. */
  const points = camera === 'granted' || shut === 'why';
  useSaid(said ?? (shut ? t(`shell.scan.${shut}`) : slow ? tip : camera ? hint : null));

  const wide = Math.floor(Math.min(Math.max(SIDE, width / 2), width - 2 * SPACE.normal));
  const high = height * share(height) - FOR_LETTERS * Math.max(0, fontScale - 1);
  const side = Math.floor(Math.min(wide, Math.max(LEAST, high)));
  /** With large letters every phone is a small one: the drawing makes room for the button. */
  const room = height / Math.max(1, fontScale);
  const tight = room < 640;
  /** The reason is four lines long, and the button below it wears the same picture. */
  const drawn = room >= 480 || shut !== 'why';
  return (
    <View style={styles.all}>
      {open ? (
        <View style={[styles.window, { width: side, height: side }]}>
          <CodeScanner style={styles.glass} onCode={onCode} onProblem={() => setCamera('stuck')} paused={paused} />
          {/* with the tip it comes once more, also in calm mode */}
          {paused ? null : <Example key={slow ? 'again' : 'first'} side={side} />}
          {/* the picture of a camera does not know round corners on every phone, so they are made of paper and lie on it */}
          <View style={styles.frame} />
          <Stitches colour={colours.cream} inset={FRAME + 8} looking={!paused} />
        </View>
      ) : (
        <View style={[styles.window, styles.shut, tight && styles.tight, { width: wide, minHeight: side }]}>
          <Stitches colour={colours.stitch} inset={10} />
          {shut ? (
            <>
              {drawn ? <Lens size={tight ? 48 : 64} locked={shut === 'locked'} /> : null}
              <Words align="center" accessibilityLiveRegion="polite">
                {t(`shell.scan.${shut}`)}
              </Words>
              <Button {...buttons[shut]} />
            </>
          ) : camera ? (
            <Lens size={64} />
          ) : null}
        </View>
      )}
      <View style={styles.below}>
        {/* both have their place from the beginning, so nothing jumps under a finger */}
        <Words
          kind="strong"
          align="center"
          style={{ opacity: said || points ? 1 : 0 }}
          aria-hidden={!(said || points)}
          testID="scan-words"
        >
          {said ?? hint}
        </Words>
        <Words align="center" color="soft" style={{ opacity: slow ? 1 : 0 }} aria-hidden={!slow}>
          {tip}
        </Words>
      </View>
    </View>
  );
}

const Lens = ({ size, locked = false }: { size: number; locked?: boolean }) => (
  <View>
    <Icon name="camera" size={size} />
    {locked ? (
      <View style={styles.lock}>
        <Icon name="sign-lock" size={20} color={colours.ink} />
      </View>
    ) : null}
  </View>
);

/** Three stitches around the upper left corner of a square of 56. */
const CORNER = 'M4 53V42M4 31V26A22 22 0 0 1 26 4H31M42 4H53';
const SIDES = [
  ['top', 'left'],
  ['top', 'right'],
  ['bottom', 'right'],
  ['bottom', 'left'],
] as const;

/** Thread in the four corners. It breathes while the window is looking. */
function Stitches({ colour, inset, looking = false }: { colour: string; inset: number; looking?: boolean }) {
  const { calm } = useTheme();
  const breath = useSharedValue(0);
  const moving = looking && !calm;
  useEffect(() => {
    const move = (to: number) => withTiming(to, { duration: 1100, easing: Easing.inOut(Easing.sin) });
    breath.value = moving ? withRepeat(withSequence(move(1), move(0)), -1) : move(0);
  }, [moving, breath]);
  const frame = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.035 * breath.value }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.silent, frame]} aria-hidden>
      {SIDES.map(([high, wide], i) => (
        <View
          key={high + wide}
          style={[styles.corner, { [high]: inset, [wide]: inset, transform: [{ rotate: `${i * 90}deg` }] }]}
        >
          <Svg width={56} height={56} viewBox="0 0 56 56">
            {looking ? <Path d={CORNER} stroke={colours.ink} strokeOpacity={0.45} strokeWidth={8} {...THREAD} /> : null}
            <Path d={CORNER} stroke={colour} strokeWidth={5} {...THREAD} />
          </Svg>
        </View>
      ))}
    </Animated.View>
  );
}
const THREAD = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const FRAME = 14;
/** The glass goes under the frame a little, but not so far that its sharp corners look out on the other side. */
const UNDER = 4;
const EDGE = 2;
const styles = StyleSheet.create({
  all: { alignItems: 'center', gap: SPACE.medium },
  window: {
    maxWidth: '100%',
    borderRadius: ROUND.huge,
    borderWidth: EDGE,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  glass: {
    position: 'absolute',
    top: FRAME - UNDER,
    right: FRAME - UNDER,
    bottom: FRAME - UNDER,
    left: FRAME - UNDER,
    // what is seen until the camera has opened
    backgroundColor: '#20242e',
  },
  frame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: FRAME,
    borderColor: colours.paperLight,
    borderRadius: ROUND.huge - EDGE,
    pointerEvents: 'none',
  },
  shut: { alignItems: 'center', justifyContent: 'center', gap: SPACE.medium, padding: SPACE.large },
  tight: { gap: SPACE.small, paddingVertical: SPACE.normal },
  lock: {
    position: 'absolute',
    right: -8,
    bottom: -4,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  silent: { pointerEvents: 'none' },
  corner: { position: 'absolute', width: 56, height: 56 },
  below: { alignSelf: 'stretch', gap: SPACE.tiny },
});
