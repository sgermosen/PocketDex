import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Reminder } from '../../contracts/state.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useDevice } from '../../state/index.ts';
import {
  askToRemind,
  daysWith,
  hoursFor,
  mayRemind,
  minuteFor,
  REMINDER_STEP,
  SUGGESTION,
} from '../../state/reminder.ts';
import {
  Button,
  Card,
  colours,
  feel,
  Icon,
  Page,
  Plate,
  Row,
  Rows,
  SPACE,
  Stepper,
  Toggle,
  useText,
  Words,
} from '../../ui/index.ts';
import { capital, movesMore, remindText, SCHOOL_DAYS, WEEKEND, weekdayName } from './remind.ts';

/** One or two days a week and an hour. Everything counts at once, as in the rules: "Done" only closes. */
export function RemindTray() {
  const t = useText();
  const { fontScale } = useWindowDimensions();
  const reminder = useDevice((d) => d.settings.reminder);
  const isOn = reminder !== null;
  /** What was chosen last. Whoever takes the last day away or switches it off and on again finds the rest as it was. */
  const [wish, setWish] = useState(reminder ?? SUGGESTION);
  /** Without a day it is off, but the days stay where they are: somebody is about to choose another one. */
  const [open, setOpen] = useState(isOn);
  const [quiet, setQuiet] = useState(false);
  const asking = useRef(false);

  // the phone was told to keep us quiet after the switch was on, or it lets us speak again
  useEffect(() => {
    let here = true;
    const look = (): void =>
      void mayRemind(services).then((may) => {
        if (here) setQuiet((before) => !may && (before || useDevice.getState().settings.reminder !== null));
      });
    look();
    const stop = watchForeground((back) => back && look());
    return () => {
      here = false;
      stop();
    };
  }, []);

  /** The phone asks only now, when somebody has said that they want it. One question at a time. */
  async function mayWe(): Promise<boolean> {
    asking.current = true;
    const may = await askToRemind(services).finally(() => {
      asking.current = false;
    });
    setQuiet(!may);
    return may;
  }
  /** Read from the store and not from the last picture: two fingers can touch two days at once. */
  const latest = (): Reminder | null => useDevice.getState().settings.reminder;

  async function save(days: number[], touched?: number): Promise<void> {
    if (asking.current) return;
    if (!latest() && !(await mayWe())) {
      feel.softNo();
      AccessibilityInfo.announceForAccessibility(t('parents.remind.quiet'));
      return;
    }
    const before = latest() ?? { days: [], minute: minuteFor([], wish.minute) };
    const next = { days, minute: minuteFor(days, wish.minute) };
    setWish((old) => ({ ...old, days }));
    setOpen(true);
    useDevice.getState().change({ reminder: next });
    // for the ear: what else has moved, because nobody sees it from here
    if (touched !== undefined && movesMore(before, next, touched))
      AccessibilityInfo.announceForAccessibility(remindText(t, next));
  }
  function switchOff(): void {
    useDevice.getState().change({ reminder: null });
  }
  function touch(day: number): void {
    const days = daysWith(latest()?.days ?? [], day);
    if (days.length > 0) return void save(days, day);
    switchOff();
  }
  function changeHour(minute: number): void {
    setWish((old) => ({ ...old, minute }));
    const now = latest();
    if (now) useDevice.getState().change({ reminder: { ...now, minute: minuteFor(now.days, minute) } });
  }
  /** A new phone with the settings of the old one was never asked, and has nothing to change in its settings yet. */
  async function letUsSpeak(): Promise<void> {
    if (asking.current || (isOn && (await mayWe()))) return;
    services.device.openSettings();
  }

  const days = reminder?.days ?? [];
  const { from, to } = hoursFor(days);
  const plate = (day: number, style: 'long' | 'short') => (
    <Plate
      key={day}
      role="checkbox"
      label={capital(weekdayName(t, day))}
      selected={days.includes(day)}
      tick={days.includes(day)}
      feeling={days.includes(day) ? 'off' : 'on'}
      onPress={() => touch(day)}
      style={[styles.day, { flexBasis: Math.round((style === 'long' ? 110 : 44) * Math.min(fontScale, 1.7)) }]}
      testID={`remind-day-${day}`}
    >
      <Words kind="strong" lines={1} align="center">
        {capital(weekdayName(t, day, style))}
      </Words>
    </Plate>
  );

  return (
    <Page
      title={t('parents.remind.title')}
      onBack={nav.back}
      backSign="close"
      testID="remind"
      footer={<Button label={t('common.button.done')} icon="sign-check" wide onPress={nav.back} testID="remind-done" />}
    >
      <Rows>
        <Row
          icon="calendar"
          title={t('parents.remind.switch')}
          end={
            <Toggle
              value={isOn}
              label={t('parents.remind.switch')}
              onChange={(on) => {
                if (on) return void save(wish.days);
                switchOff();
                setOpen(false);
              }}
              testID="remind-switch"
            />
          }
        />
      </Rows>

      {quiet ? (
        <Card look="felt" colour={colours.honey} style={styles.quiet} testID="remind-quiet">
          <Words>{t('parents.remind.quiet')}</Words>
          <Button
            label={t('common.button.settings')}
            icon="settings"
            kind="secondary"
            onPress={() => void letUsSpeak()}
            testID="remind-phone"
          />
        </Card>
      ) : null}

      {isOn || open ? (
        <>
          <View style={styles.part}>
            <Words kind="strong">{t('parents.remind.days')}</Words>
            <View style={styles.days}>{WEEKEND.map((day) => plate(day, 'long'))}</View>
            <View style={styles.days}>{SCHOOL_DAYS.map((day) => plate(day, 'short'))}</View>
          </View>
          <View style={styles.part}>
            <View style={styles.hour}>
              <Words kind="strong">{t('parents.remind.hour')}</Words>
              <View style={styles.beside}>
                <Stepper
                  value={minuteFor(days, wish.minute)}
                  min={from}
                  max={to}
                  step={REMINDER_STEP}
                  format={(value) => t.time(value)}
                  label={t('parents.remind.hour')}
                  lessLabel={t('parents.remind.earlier')}
                  moreLabel={t('parents.remind.later')}
                  onChange={changeHour}
                  testID="remind-hour"
                />
              </View>
            </View>
            {from > hoursFor([]).from ? (
              <Words kind="label" color="soft">
                {t('parents.remind.school', { time: t.time(from) })}
              </Words>
            ) : null}
          </View>
        </>
      ) : null}

      <View style={styles.part}>
        <Words kind="strong">{t('parents.remind.how')}</Words>
        <Card style={styles.note} testID="remind-note">
          <Icon name="lantern" size={40} />
          <View style={styles.words}>
            <Words kind="label" color="soft">
              {t('common.word.game')}
            </Words>
            <Words>{t('parents.remind.note')}</Words>
          </View>
        </Card>
        <Words kind="label" color="soft">
          {t('parents.remind.silent')}
        </Words>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  part: { gap: SPACE.medium },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small },
  day: { flexGrow: 1, flexShrink: 1 },
  // beside its question, and below it where the letters are too large for that
  hour: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACE.small },
  beside: { marginLeft: 'auto' },
  quiet: { gap: SPACE.medium },
  note: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
});
