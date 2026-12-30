import type { SafetySettings } from '@game/core';
import { BALANCE, DAY, dayKey, minuteOfDay } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { services } from '../../services/index.ts';
import { payments, useSession } from '../../state/index.ts';
import { feel, problemText, SPACE, Stepper, toast, useText, Words } from '../../ui/index.ts';
import { askOnce } from './ask-once.ts';
import { Group, Rule, Steps, SwitchRule } from './Rule.tsx';
import type { Patch } from './rule-book.ts';

const DOLLAR = 100;
const MOST = BALANCE.limits.monthlyCeilingCents / DOLLAR;
const USUAL = BALANCE.limits.monthlyCapCents / DOLLAR;
const dollars = (cents: number): number => Math.round(cents / DOLLAR);
/** Never only a number, and never only a sign that means something else in Mexico. */
const asMoney = (value: number): string => `US$${value}`;

/** What so many of our cents are in the money of this app store. null = the store does not say, or cannot say it yet (T-074). */
function useAbout(cents: number): string | null {
  const [about, setAbout] = useState<{ cents: number; price: string | null } | null>(null);
  useEffect(() => {
    const { about: ofStore } = payments as { about?: (cents: number) => Promise<string | null> };
    let asking = true;
    void ofStore?.(cents)
      .catch(() => null)
      .then((price) => {
        if (asking) setAbout({ cents, price });
      });
    return () => {
      asking = false;
    };
  }, [cents]);
  return about?.cents === cents ? about.price : null;
}

/** Says since when a higher limit counts, and what counts until then. */
function useRaise(): (at: number, now: number) => string {
  const t = useText();
  return (at, current) => {
    const clock = { now: services.clock.now(), tz: services.clock.tz() };
    const then = { ...clock, now: at };
    const day = dayKey(then) === dayKey(clock) ? 'today' : 'tomorrow';
    return t(`rules.money.${day}`, { time: t.time(minuteOfDay(then)), now: asMoney(dollars(current)) });
  };
}

/** The limit with everything that has to be said about it: in which money, how much that is here, and from when. */
function Limit({
  cents,
  onChange,
  raise,
  middle = false,
}: {
  cents: number;
  onChange(cents: number): void;
  raise: string | null;
  middle?: boolean;
}) {
  const t = useText();
  const about = useAbout(cents);
  const align = middle ? 'center' : 'left';
  const names = { lessLabel: t('rules.money.less'), moreLabel: t('rules.money.more'), testID: 'rules-limit' };
  const value = dollars(cents);
  return (
    <View style={[styles.limit, middle && styles.middle]}>
      {middle ? (
        <Stepper
          {...names}
          label={t('rules.money.limit')}
          value={value}
          min={1}
          max={MOST}
          format={asMoney}
          onChange={(next) => onChange(next * DOLLAR)}
        />
      ) : (
        <Steps
          {...names}
          word={t('rules.money.upTo')}
          shown={asMoney(value)}
          onLess={value > 1 ? () => onChange((value - 1) * DOLLAR) : null}
          onMore={value < MOST ? () => onChange((value + 1) * DOLLAR) : null}
        />
      )}
      <Words color="soft" align={align}>
        {t('rules.money.dollars')}
      </Words>
      {about ? <Words align={align}>{t('rules.money.about', { price: about })}</Words> : null}
      {raise ? <Words align={align}>{raise}</Words> : null}
    </View>
  );
}

/** In the question that switches purchases on. A question draws its field once, so the number lives in here. */
function FirstLimit({ start, current, onChange }: { start: number; current: number; onChange(cents: number): void }) {
  const [cents, setCents] = useState(start);
  const raise = useRaise();
  return (
    <Limit
      cents={cents}
      onChange={(next) => {
        setCents(next);
        onChange(next);
      }}
      raise={cents > current ? raise(services.clock.now() + DAY, current) : null}
      middle
    />
  );
}

export interface MoneyProps {
  rules: Pick<SafetySettings, 'purchases' | 'monthlyCapCents'>;
  askedCap: number | null;
  change(patch: Patch): void;
}

/** For the whole family, whoever is chosen above. Purchases never come without a limit. */
export function Money({ rules: { purchases, monthlyCapCents: current }, askedCap, change }: MoneyProps) {
  const t = useText();
  const raise = useRaise();
  const next = useSession((s) => s.nextCap);
  const confirmed = useSession((s) => s.emailVerified);
  const on = purchases === 'on';
  // nobody tells this phone that another grown-up has asked for more: until it counts, it changes nothing for anybody
  useEffect(() => {
    void useSession
      .getState()
      .refresh()
      .catch(() => undefined);
  }, []);
  const wanted = askedCap ?? next?.cents ?? current;

  async function switchOn(): Promise<void> {
    if (!confirmed) {
      feel.softNo();
      return toast({ text: problemText(t, 'emailUnverified'), key: 'refused' });
    }
    let cents = current >= DOLLAR ? current : USUAL * DOLLAR;
    const field = (
      <FirstLimit
        start={cents}
        current={current}
        onChange={(chosen) => {
          cents = chosen;
        }}
      />
    );
    const yes = await askOnce({
      title: t('rules.money.ask'),
      icon: 'purse',
      field,
      yes: { label: t('rules.money.askYes') },
      no: true,
      grownUp: true,
    });
    if (yes) change({ purchases: 'on', monthlyCapCents: cents });
  }

  return (
    <Group title={t('rules.money.title')}>
      <SwitchRule
        icon="purse"
        title={t('rules.money.purchases')}
        text={t(on ? 'rules.money.onText' : 'rules.money.offText')}
        on={on}
        onChange={(yes) => (yes ? void switchOn() : change({ purchases: 'off' }))}
        testID="rule-purchases"
      />
      {on ? (
        <Rule icon="calendar" title={t('rules.money.limit')} testID="rule-limit">
          <Limit
            cents={wanted}
            onChange={(cents) => change({ monthlyCapCents: cents })}
            raise={wanted > current ? raise(next?.at ?? services.clock.now() + DAY, current) : null}
          />
        </Rule>
      ) : null}
    </Group>
  );
}

const styles = StyleSheet.create({
  limit: { gap: SPACE.small },
  middle: { alignItems: 'center' },
});
