import type { SafetySettings } from '@game/core';
import { BALANCE } from '@game/core';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE, useText } from '../../ui/index.ts';
import { Steps, SwitchRule } from './Rule.tsx';
import type { Patch } from './rule-book.ts';
import { hasQuiet, quarterFrom, quietLabel } from './rules.ts';

const { quietFrom, quietTo } = BALANCE.limits;

/** From when to when the globe sleeps. Two clocks that go round and have no end, and a switch for "never". */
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
          <Steps
            word={t('rules.quiet.from')}
            shown={t.time(rules.quietFrom)}
            lessLabel={t('rules.quiet.earlierFrom')}
            moreLabel={t('rules.quiet.laterFrom')}
            onLess={() => change({ quietFrom: quarterFrom(rules.quietFrom, rules.quietTo, -1) })}
            onMore={() => change({ quietFrom: quarterFrom(rules.quietFrom, rules.quietTo, 1) })}
            testID="rule-quiet-from"
          />
          <Steps
            word={t('rules.quiet.to')}
            shown={t.time(rules.quietTo)}
            lessLabel={t('rules.quiet.earlierTo')}
            moreLabel={t('rules.quiet.laterTo')}
            onLess={() => change({ quietTo: quarterFrom(rules.quietTo, rules.quietFrom, -1) })}
            onMore={() => change({ quietTo: quarterFrom(rules.quietTo, rules.quietFrom, 1) })}
            testID="rule-quiet-to"
          />
        </View>
      ) : null}
    </SwitchRule>
  );
}

const styles = StyleSheet.create({
  clocks: { gap: SPACE.small, paddingBottom: SPACE.tiny },
});
