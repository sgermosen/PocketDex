import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useGame } from '../../state/index.ts';
import {
  colours,
  feel,
  GoalPatch,
  glide,
  Icon,
  inSentences,
  progressOf,
  SHADOW,
  SPRING,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { onPaper, PAPER } from './PosterPaper.tsx';
import { pathOf } from './path.ts';
import type { Task } from './poster.ts';
import type { Inks } from './prints/print.ts';
import { Trail } from './Trail.tsx';
import { useTelling } from './use-telling.ts';

/** A task with its ring. On the smallest phones three of them have to fit side by side, on a tablet all of them, and as large as possible. */
const SIZE = { small: 76, normal: 88, large: 112 } as const;
const NARROW = 280;
const AIR = 8;
const sizeFor = (width: number, count: number): number =>
  width < NARROW ? SIZE.small : Math.max(SIZE.normal, Math.min(SIZE.large, Math.floor((width + AIR) / count) - AIR));
const RING = 9;

export interface TaskPathProps {
  tasks: readonly Task[];
  /** Whose card lies open. */
  chosen: string | null;
  onChoose: (id: string) => void;
  width: number;
  inks: Inks;
  accent: string;
}

/** All tasks on their path. Every one is open from the first day on: nothing is locked, and nobody has to begin with the first. */
export function TaskPath({ tasks, chosen, onChoose, width, inks, accent }: TaskPathProps) {
  const size = sizeFor(width, tasks.length);
  const plan = useMemo(() => pathOf(tasks.length, { width, size }), [tasks.length, width, size]);
  return (
    <View style={{ width, height: plan.height }}>
      <View style={StyleSheet.absoluteFill}>
        <Trail line={plan.line} width={width} height={plan.height} inks={inks} accent={accent} />
      </View>
      {tasks.map((task, i) => {
        const [x, y] = plan.stops[i]!;
        return (
          <View key={task.quest.id} style={[styles.stop, { left: x - size / 2, top: y - size / 2 }]}>
            <Stop
              task={task}
              size={size}
              turn={i}
              chosen={task.quest.id === chosen}
              onPress={() => onChoose(task.quest.id)}
              inks={inks}
              accent={accent}
            />
          </View>
        );
      })}
    </View>
  );
}

interface StopProps extends Pick<TaskPathProps, 'inks' | 'accent'> {
  task: Task;
  size: number;
  /** Its place in the path: neighbours hop one after the other. */
  turn: number;
  chosen: boolean;
  onPress: () => void;
}
function Stop({ task: { quest, state, have, status }, size, turn, chosen, onPress, inks, accent }: StopProps) {
  const t = useText();
  const { calm } = useTheme();
  const tell = useTelling();
  const content = useGame((g) => g.content);
  const { share, text } = progressOf(state.objective, have, t);
  const full = status === 'full';
  const label = inSentences([
    quest.title,
    status === 'open' ? text : t('common.button.done'),
    full ? t('festival.present') : undefined,
  ]);

  const large = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    large.value = glide(chosen ? 1 : 0, calm);
  }, [chosen, calm, large]);
  /** It gives way under the finger. */
  const down = useSharedValue(0);
  const up = useSharedValue(0);
  // a full one hops once, and is quiet then: it rings like a small bell all the same
  useEffect(() => {
    if (!full || calm) return;
    up.value = withDelay(600 + turn * 120, withSequence(withTiming(1, { duration: 190 }), withSpring(0, SPRING.pop)));
    return () => {
      up.value = 0;
    };
  }, [full, calm, turn, up]);
  const stands = useAnimatedStyle(() => ({
    transform: [{ translateY: -16 * up.value }, { scale: 1 + large.value * 0.09 - down.value * 0.06 }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={chosen}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        onPress();
        tell(inSentences([quest.title, quest.text, status === 'open' ? text : t('common.button.done')]));
      }}
      style={[styles.touch, { width: size, height: size }]}
      testID={`task-${quest.id}`}
    >
      <Animated.View style={[styles.touch, { width: size, height: size }, stands]}>
        <View style={[styles.plate, { borderRadius: size / 2 }]} />
        <Ring
          size={size}
          share={status === 'open' ? share : 1}
          status={status}
          chosen={chosen}
          inks={inks}
          accent={accent}
        />
        <GoalPatch
          goal={state.objective}
          content={content}
          size={size - 2 * RING - 4}
          met={status === 'collected'}
          ringing={full}
        />
        {full ? (
          <View style={styles.gift}>
            <Icon name="gift" size={26} />
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

interface RingProps extends Pick<TaskPathProps, 'inks' | 'accent'> {
  size: number;
  share: number;
  status: Task['status'];
  chosen: boolean;
}
/** How far a task is, as a ring that fills up. */
function Ring({ size, share, status, chosen, inks, accent }: RingProps) {
  const middle = size / 2;
  const radius = middle - RING / 2 - 1;
  const around = 2 * Math.PI * radius;
  const same = { cx: middle, cy: middle, r: radius, fill: 'none' } as const;
  const paint = status === 'open' ? onPaper(accent) : status === 'full' ? colours.honey : colours.good;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <Circle {...same} stroke={inks.key} strokeWidth={RING + (chosen ? 2 : 0)} />
        <Circle {...same} stroke={colours.paperLight} strokeWidth={RING - 4} />
        {share > 0 ? (
          <Circle
            {...same}
            stroke={paint}
            strokeWidth={RING - 4}
            strokeLinecap="round"
            strokeDasharray={[around * Math.min(1, share), around]}
            transform={`rotate(-90 ${middle} ${middle})`}
          />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  stop: { position: 'absolute' },
  touch: { alignItems: 'center', justifyContent: 'center' },
  // the dotted line does not shine through
  plate: { ...StyleSheet.absoluteFill, margin: 2, backgroundColor: PAPER, boxShadow: SHADOW.low },
  gift: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.honeyDeep,
  },
});
