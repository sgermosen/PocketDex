import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { IconName } from '../../ui/index.ts';
import {
  colours,
  feel,
  Icon,
  IconButton,
  Live,
  Rows,
  Slider,
  SPACE,
  TOUCH,
  Toggle,
  useText,
  Words,
} from '../../ui/index.ts';

export interface RuleProps {
  icon: IconName;
  title: string;
  /** What is valid now, as a word or a number. */
  value?: string | undefined;
  /** Instead of the value: a switch. */
  end?: React.ReactNode;
  /** One sentence about what it does, exactly as it is set now. */
  text?: string | undefined;
  /** The control, when it needs the whole width. */
  children?: React.ReactNode;
  testID?: string;
}

/** One rule: picture, name and value in one line, the control below it, and one plain sentence. */
export function Rule({ icon, title, value, end, text, children, testID }: RuleProps) {
  return (
    <View style={styles.rule} testID={testID}>
      <View style={styles.head}>
        <Icon name={icon} size={40} />
        <Words kind="strong" style={styles.title}>
          {title}
        </Words>
        {end ??
          (value ? (
            <Words
              kind="number"
              color={colours.navy}
              align="right"
              style={styles.value}
              testID={testID && `${testID}-value`}
            >
              {value}
            </Words>
          ) : null)}
      </View>
      {children}
      {text ? <Words color="soft">{text}</Words> : null}
    </View>
  );
}

export interface SlidingRuleProps extends Omit<RuleProps, 'value' | 'end' | 'text' | 'children'> {
  steps: readonly number[];
  /** Where the bead stands: placeOf(steps, now). */
  place: number;
  now: number;
  format(value: number): string;
  /** Follows the finger, so that people read what they are about to choose. */
  sentence(value: number): string;
  /** For screen readers, when the number at the right is too short to be said. Default: `format`. */
  spoken?(value: number): string;
  /** Left out: only to read. */
  onChange?: ((value: number) => void) | undefined;
}

/** A rule with a bead on a string. It counts when the finger lets go. */
export function SlidingRule({
  steps,
  place,
  now,
  format,
  spoken = format,
  sentence,
  onChange,
  testID,
  ...rule
}: SlidingRuleProps) {
  const [moving, setMoving] = useState<number | null>(null);
  const shown = moving === null ? now : steps[moving]!;
  return (
    <Rule {...rule} value={format(shown)} text={sentence(shown)} {...(testID ? { testID } : {})}>
      {onChange ? (
        <Slider
          value={moving ?? place}
          min={0}
          max={steps.length - 1}
          step={1}
          label={rule.title}
          spoken={(at) => spoken(steps[at]!)}
          onChange={setMoving}
          onDone={(at) => {
            setMoving(null);
            if (at !== place) onChange(steps[at]!);
          }}
          {...(testID ? { testID: `${testID}-slider` } : {})}
        />
      ) : null}
    </Rule>
  );
}

export interface SwitchRuleProps extends Omit<RuleProps, 'value' | 'end'> {
  on: boolean;
  /** Left out: only to read. */
  onChange?: ((on: boolean) => void) | undefined;
}

/** A rule that is on or off. */
export function SwitchRule({ on, onChange, ...rule }: SwitchRuleProps) {
  const t = useText();
  if (!onChange) return <Rule {...rule} value={t(on ? 'rules.on' : 'rules.off')} />;
  return (
    <Rule
      {...rule}
      end={
        <Toggle
          label={rule.title}
          value={on}
          onChange={onChange}
          {...(rule.testID ? { testID: `${rule.testID}-switch` } : {})}
        />
      }
    />
  );
}

export interface StepsProps {
  /** What is counted here: "From", "Up to". */
  word: string;
  /** What is chosen now. */
  shown: string;
  lessLabel: string;
  moreLabel: string;
  /** null = this is the end. */
  onLess: (() => void) | null;
  onMore: (() => void) | null;
  testID: string;
}

/** Narrower than this, or with large letters: the word moves above the number, so that the number never has to shrink. */
const ROOM = 360;

/** Less and more, with a word in front. The buttons of several of them lie exactly below each other, however wide the number is. */
export function Steps({ word, shown, lessLabel, moreLabel, onLess, onMore, testID }: StepsProps) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < ROOM;
  const step = (go: (() => void) | null) => () => {
    feel.step();
    go?.();
  };
  const name = (
    <Words kind="strong" {...(narrow ? { align: 'center' as const } : { style: styles.word })}>
      {word}
    </Words>
  );
  return (
    <View style={styles.steps} testID={testID}>
      {narrow ? null : name}
      <View style={[styles.stepper, narrow && styles.whole]}>
        <IconButton icon="sign-minus" label={lessLabel} disabled={!onLess} feeling={null} onPress={step(onLess)} />
        <View style={styles.shown}>
          {narrow ? name : null}
          <Live says={shown} how="assertive">
            <Words kind="heading" accessibilityRole="text" lines={1} align="center">
              {shown}
            </Words>
          </Live>
        </View>
        <IconButton icon="sign-plus" label={moreLabel} disabled={!onMore} feeling={null} onPress={step(onMore)} />
      </View>
    </View>
  );
}

/** Rules that belong together, on one piece of paper with a small heading. */
export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Words kind="heading" style={styles.heading}>
        {title}
      </Words>
      <Rows>{children}</Rows>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACE.small },
  heading: { marginLeft: SPACE.tiny },
  rule: { gap: SPACE.tiny, paddingVertical: SPACE.medium, paddingHorizontal: SPACE.normal },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, minHeight: TOUCH - 8 },
  title: { flex: 1, minWidth: 0 },
  value: { flexShrink: 0, maxWidth: '45%' },
  steps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.small },
  word: { flexShrink: 1 },
  stepper: { flex: 1, maxWidth: 232, flexDirection: 'row', alignItems: 'center', gap: SPACE.tiny },
  whole: { maxWidth: '100%' },
  shown: { flex: 1, minWidth: 0 },
});
