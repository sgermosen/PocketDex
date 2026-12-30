import type { AgeBand, SafetySettings } from '@game/core';
import { BALANCE } from '@game/core';
import { StyleSheet, View } from 'react-native';
import type { PersonToPick } from '../../ui/index.ts';
import { Segmented, SPACE, useText } from '../../ui/index.ts';
import { QuietHours } from './QuietHours.tsx';
import { Group, Rule, SlidingRule, SwitchRule } from './Rule.tsx';
import type { Patch } from './rule-book.ts';
import { minuteSteps, minutesOnFoot, OUTING_STEPS, placeOf, SIZE_STEPS, saidTime } from './rules.ts';
import { Ways } from './Ways.tsx';

export interface Player extends PersonToPick {
  ageBand: AgeBand;
}
export interface PlayerRulesProps {
  rules: SafetySettings;
  player: Player;
  /** The player on this very phone. */
  own: boolean;
  /** Left out: the page is only read, and every control is a plain word. */
  change?: ((patch: Patch) => void) | undefined;
}

/** Everything that belongs to one player. Money lies on another piece of paper. */
export function PlayerRules({ rules, player, own, change }: PlayerRulesProps) {
  return (
    <>
      <Time rules={rules} player={player} change={change} />
      <Place rules={rules} player={player} change={change} />
      <Ways rules={rules} player={player} own={own} change={change} />
    </>
  );
}

type PartProps = Omit<PlayerRulesProps, 'own'>;

function Time({ rules, player, change }: PartProps) {
  const t = useText();
  const days = minuteSteps(player.ageBand);
  return (
    <Group title={t('rules.time.title')}>
      <SlidingRule
        icon="sun"
        title={t('rules.time.day')}
        steps={days}
        now={rules.dailyMinutes}
        place={placeOf(days, rules.dailyMinutes)}
        format={(minutes) => (minutes ? t.minutes(minutes) : t('rules.time.dayNone'))}
        sentence={(minutes) =>
          minutes ? t('rules.time.dayText', { time: saidTime(minutes, t) }) : t('rules.time.dayNoneText')
        }
        spoken={(minutes) => (minutes ? saidTime(minutes, t) : t('rules.time.dayNone'))}
        onChange={change && ((dailyMinutes) => change({ dailyMinutes }))}
        testID="rule-day"
      />
      <SlidingRule
        icon="campfire"
        title={t('rules.time.outing')}
        steps={OUTING_STEPS}
        now={rules.outingMinutes}
        place={placeOf(OUTING_STEPS, rules.outingMinutes)}
        format={t.minutes}
        sentence={(minutes) =>
          t('rules.time.outingText', {
            time: saidTime(minutes, t),
            more: saidTime(BALANCE.limits.outingExtendMinutes, t),
          })
        }
        spoken={(minutes) => saidTime(minutes, t)}
        onChange={change && ((outingMinutes) => change({ outingMinutes }))}
        testID="rule-outing"
      />
      <QuietHours rules={rules} change={change} />
    </Group>
  );
}

/** How the three choices of the rules are called in the texts. */
const TRADING = { family: 'family', approved: 'approved', off: 'none' } as const;
const CHOICES = Object.keys(TRADING) as Array<keyof typeof TRADING>;

function Place({ rules, player, change }: PartProps) {
  const t = useText();
  const trading = TRADING[rules.trading];
  return (
    <Group title={t('rules.place.title')}>
      <SlidingRule
        icon="globe"
        title={t('rules.place.size')}
        steps={SIZE_STEPS}
        now={rules.radiusM}
        place={placeOf(SIZE_STEPS, rules.radiusM)}
        format={t.distance}
        sentence={(metres) =>
          t('rules.place.sizeText', {
            name: t.nickname(player.nickname),
            distance: t.distance(metres),
            minutes: t('common.count.minutes', { count: minutesOnFoot(metres) }),
          })
        }
        onChange={change && ((radiusM) => change({ radiusM }))}
        testID="rule-size"
      />
      <SwitchRule
        icon="handshake"
        title={t('rules.place.two')}
        text={t(rules.requireHandshake ? 'rules.place.twoOn' : 'rules.place.twoOff')}
        on={rules.requireHandshake}
        onChange={change && ((requireHandshake) => change({ requireHandshake }))}
        testID="rule-two"
      />
      <Rule
        icon="trade"
        title={t('rules.place.trading')}
        text={t(`rules.place.${trading}Text`)}
        value={change ? undefined : t(`rules.place.${trading}`)}
        testID="rule-trading"
      >
        {change ? (
          <View style={styles.choice}>
            <Segmented
              label={t('rules.place.trading')}
              choices={CHOICES.map((id) => ({ id, label: t(`rules.place.${TRADING[id]}`) }))}
              value={rules.trading}
              onChange={(chosen) => change({ trading: chosen })}
              testID="rule-trading-choice"
            />
          </View>
        ) : null}
      </Rule>
    </Group>
  );
}

const styles = StyleSheet.create({
  // as much air as a slider brings with it
  choice: { paddingTop: SPACE.tiny, paddingBottom: SPACE.small },
});
