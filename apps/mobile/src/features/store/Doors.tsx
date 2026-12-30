/** The pages in front of the store: for somebody without an account, for the phone of a child, and before purchases were allowed. None of them has a price on it. */
import { BALANCE, DAY, dayKey, minuteOfDay } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav, useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useSession } from '../../state/index.ts';
import { useAbout } from '../../state/use-about.ts';
import {
  Button,
  Card,
  colours,
  EmptyState,
  feel,
  Icon,
  mix,
  Page,
  problemText,
  SPACE,
  Stepper,
  toast,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Door } from './store.ts';
import { changeRules } from './use-till.ts';

/** Whoever stands in front of the closed door has the letter open on the computer beside the phone. */
const LOOK_AGAIN_MS = 10_000;

/** Nobody can buy on this phone: says why, and where it goes on. */
export function Closed({ door }: { door: Extract<Door, 'account' | 'child' | 'letter'> }) {
  const t = useText();
  const inFront = useInFront();
  useEffect(() => {
    if (!inFront || door !== 'letter') return;
    // the link opens in the browser or on another machine, and the shelves come by themselves as soon as it was opened
    const look = (): void =>
      void useSession
        .getState()
        .refresh()
        .catch(() => undefined);
    look();
    const again = setInterval(look, LOOK_AGAIN_MS);
    const stop = watchForeground((here) => {
      if (here) look();
    });
    return () => {
      clearInterval(again);
      stop();
    };
  }, [inFront, door]);
  const parts = {
    account: {
      icon: 'tab-family',
      text: t('familyStore.door.account.text'),
      action: {
        label: t('account.choose.make'),
        icon: 'account',
        onPress: () => nav.push('account', { step: 'register' }),
        testID: 'store-account',
      },
    },
    letter: {
      icon: 'envelope',
      text: t('problems.emailUnverified'),
      action: {
        label: t('familyStore.door.letter.button'),
        icon: 'envelope',
        onPress: () => nav.push('account'),
        testID: 'store-letter',
      },
    },
    child: { icon: 'phone', text: t('familyStore.door.child.text') },
  } as const;
  return (
    <Page title={t('familyStore.title')} ground="paper" onBack={nav.back} testID={`store-${door}-door`}>
      <EmptyState title={t(`familyStore.door.${door}.title`)} {...parts[door]} />
    </Page>
  );
}

const DOLLAR = 100;
const MOST = BALANCE.limits.monthlyCeilingCents / DOLLAR;
const USUAL = BALANCE.limits.monthlyCapCents;
const asMoney = (dollars: number): string => `US$${dollars}`;
const LOW = 700;
/** Here the picture goes: what a limit is worth, and from when it counts, matters more. */
const TINY = 600;

/** Purchases are off. First what this is, then the limit, and both together switch them on (charter E9). */
export function Off({ capCents, children }: { capCents: number; children: React.ReactNode }) {
  const t = useText();
  const { realm } = useTheme();
  const { height } = useWindowDimensions();
  const low = height < LOW;
  const [cents, setCents] = useState(capCents >= DOLLAR ? Math.min(capCents, USUAL) : USUAL);
  const [busy, setBusy] = useState(false);
  const about = useAbout(cents)?.[0];

  /** A higher limit waits for one night, and until then the one before counts. */
  function waits(): string | null {
    if (cents <= capCents) return null;
    const clock = { now: services.clock.now(), tz: services.clock.tz() };
    const then = { ...clock, now: clock.now + DAY };
    const day = dayKey(then) === dayKey(clock) ? 'today' : 'tomorrow';
    const now = asMoney(Math.round(capCents / DOLLAR));
    return t(`rules.money.${day}`, { time: t.time(minuteOfDay(then)), now });
  }
  async function switchOn(): Promise<void> {
    setBusy(true);
    try {
      await changeRules({ purchases: 'on', monthlyCapCents: cents });
      feel.on();
    } catch (error) {
      feel.softNo();
      toast({ text: problemText(t, error), key: 'refused' });
    }
    setBusy(false);
  }

  const later = waits();
  const size = low ? 60 : 116;
  return (
    <Page
      title={t('familyStore.title')}
      ground="paper"
      onBack={nav.back}
      testID="store-off"
      footer={
        <Button
          label={t('rules.money.askYes')}
          icon="purse"
          size="big"
          wide
          busy={busy}
          onPress={() => void switchOn()}
          testID="store-on"
        />
      }
    >
      <View style={styles.what}>
        {height < TINY ? null : (
          <View
            style={[
              styles.patch,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: mix(realm.accent, colours.paperLight, 0.8),
                borderColor: mix(realm.accent, colours.paper, 0.4),
              },
            ]}
          >
            <Icon name="purse" size={Math.round(size * 0.64)} />
          </View>
        )}
        <Words kind="title" align="center">
          {t('familyStore.off.title')}
        </Words>
        <Words align="center" color="soft" style={styles.text}>
          {t('familyStore.off.text')}
        </Words>
      </View>
      <Card style={styles.limit}>
        <Words kind="heading" align="center">
          {t('rules.money.ask')}
        </Words>
        <Stepper
          label={t('rules.money.limit')}
          lessLabel={t('rules.money.less')}
          moreLabel={t('rules.money.more')}
          value={Math.round(cents / DOLLAR)}
          min={1}
          max={MOST}
          format={asMoney}
          onChange={(dollars) => setCents(dollars * DOLLAR)}
          testID="store-limit"
        />
        <Words color="soft" align="center">
          {t('rules.money.dollars')}
        </Words>
        {about ? <Words align="center">{t('rules.money.about', { price: about })}</Words> : null}
        {later ? <Words align="center">{later}</Words> : null}
      </Card>
      {children}
    </Page>
  );
}

const styles = StyleSheet.create({
  what: { alignItems: 'center', gap: SPACE.small },
  patch: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed' },
  text: { maxWidth: 400 },
  limit: { alignItems: 'center', gap: SPACE.small },
});
