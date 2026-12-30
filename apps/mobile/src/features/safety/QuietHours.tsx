import type { SafetySettings } from '@game/core';
import { BALANCE } from '@game/core';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE, Stepper, useText, Words } from '../../ui/index.ts';
import { SwitchRule } from './Rule.tsx';
import type { Patch } from './rule-book.ts';
import { hasQuiet, quarterFrom, quietLabel } from './rules.ts';

const { quietFrom, quietTo } = BALANCE.limits;

/** From when to when the globe sleeps. Two clocks that go round, and a switch for "never". */
export function QuietHours({
  rules,
  change,
}: {
  rules: SafetySettings;
  change?: ((patch: Patch) => void) | undefined;
}) {
  const t = useText();
  const on = hasQuiet(rules);
  // whoever switches it off and on again finds the hours from before
  const before = useRef({ quietFrom, quietTo });
  if (on) before.current = { quietFrom: rules.quietFrom, quietTo: rules.quietTo };
  return (
    <SwitchRule
      icon="moon"
      title={t('rules.quiet.title')}
      text={quietLabel(rules.quietFrom, rules.quietTo, t)}
      on={on}
      onChange={change && ((next) => change(next ? before.current : { quietFrom: 0, quietTo: 0 }))}
      testID="rule-quiet"
    >
      {on && change ? (
        <View style={styles.clocks}>
          <Clock
            title={t('rules.quiet.from')}
            earlier={t('rules.quiet.earlierFrom')}
            later={t('rules.quiet.laterFrom')}
            minute={rules.quietFrom}
            onStep={(way) => change({ quietFrom: quarterFrom(rules.quietFrom, rules.quietTo, way) })}
            testID="rule-quiet-from"
          />
          <Clock
            title={t('rules.quiet.to')}
            earlier={t('rules.quiet.earlierTo')}
            later={t('rules.quiet.laterTo')}
            minute={rules.quietTo}
            onStep={(way) => change({ quietTo: quarterFrom(rules.quietTo, rules.quietFrom, way) })}
            testID="rule-quiet-to"
          />
        </View>
      ) : null}
    </SwitchRule>
  );
}

interface ClockProps {
  title: string;
  earlier: string;
  later: string;
  minute: number;
  onStep(way: 1 | -1): void;
  testID: string;
}
function Clock({ title, earlier, later, minute, onStep, testID }: ClockProps) {
  const t = useText();
  return (
    <View style={styles.clock}>
      <Words kind="strong" style={styles.word}>
        {title}
      </Words>
      <Stepper
        label={title}
        lessLabel={earlier}
        moreLabel={later}
        value={minute}
        // a clock has no end
        min={Number.NEGATIVE_INFINITY}
        max={Number.POSITIVE_INFINITY}
        format={t.time}
        onChange={(next) => onStep(next > minute ? 1 : -1)}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  clocks: { gap: SPACE.small },
  clock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.small },
  word: { flexShrink: 1 },
});
