/** Controls for people who try the game without a phone in their hand. Only in bundles with EXPO_PUBLIC_HARNESS=1. */

import type { WalkMode } from '@game/core';
import { MINUTE } from '@game/core';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { simulation } from '../services/harness/simulation.ts';
import { useDevice, useGame, useWorld } from '../state/index.ts';
import { useArrowKeys } from './arrow-keys';
import { controls } from './controls.ts';
import type { Air } from './registry.ts';
import { useDebugWeather } from './registry.ts';

const SPEEDS = [
  { label: 'stroll', ms: 1.3 },
  { label: 'run', ms: 3 },
  { label: 'bus', ms: 9 },
];
const TIMES = ['07:00', '15:00', '18:30', '22:00'];
const WEATHERS: Air[] = ['none', 'petals', 'leaves', 'rain', 'snow', 'fireflies', 'bubbles', 'stars'];

const quietly = (job: Promise<unknown>): void => {
  job.catch((error: unknown) => console.warn('Harness', error));
};

export function HarnessPanel() {
  const [open, setOpen] = useState(false);
  const [speed, setSpeed] = useState(SPEEDS[0]!);
  const [walking, setWalking] = useState(false);
  const [offline, setOffline] = useState(false);
  const [, look] = useState(0);
  const phase = useGame((g) => g.phase);
  const sync = useGame((g) => g.sync);
  const events = useGame((g) => g.content.events);
  const mode = useWorld((w) => w.mode);
  const sensors = useWorld((w) => w.sensors);
  const globe = useDevice((d) => d.globe);
  const air = useDebugWeather((w) => w.air);

  /** Like a real walk: one second takes one second. Runs until halt(). */
  function go(): void {
    if (useWorld.getState().mode === 'stroll') {
      quietly(controls.stroll(40, simulation.heading()));
      return;
    }
    if (walking) return;
    setWalking(true);
    quietly(simulation.walk(100_000, undefined, { live: true, speed: speed.ms }).finally(() => setWalking(false)));
  }
  const turn = (by: number): void => {
    simulation.turn(simulation.heading() + by);
    look((n) => n + 1);
  };
  useArrowKeys({
    up: go,
    upEnd: () => simulation.stop(),
    left: () => turn(-15),
    right: () => turn(15),
    down: () => turn(180),
  });
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => look((n) => n + 1), 1_000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) {
    return (
      <Pressable
        style={styles.handle}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Open test controls"
        testID="harness-open"
      >
        <Text style={styles.handleText}>⋮</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.drawer} testID="harness-panel">
      <View style={styles.head}>
        <Text style={styles.title}>Test controls</Text>
        <Chip label="Close" onPress={() => setOpen(false)} testID="harness-close" />
      </View>
      <Text
        style={styles.facts}
      >{`${controls.time().replace('T', '  ')}   ${phase}   ${sync}\n${mode} ${sensors}   heading ${Math.round(simulation.heading())}°`}</Text>
      <ScrollView contentContainerStyle={styles.list}>
        <Group name="Player">
          <Chip label="New guest" onPress={() => controls.guest()} />
          <Chip label="Forget" onPress={() => quietly(useGame.getState().forget())} />
          <Chip label="Go out" onPress={() => void controls.run({ type: 'outing.start', together: true })} />
          <Chip label="Go home" onPress={() => void controls.run({ type: 'outing.end' })} />
        </Group>
        <Group name="Move (arrow keys)">
          <Chip
            label={walking ? 'Stop' : 'Walk'}
            on={walking}
            onPress={() => (walking ? simulation.stop() : go())}
            testID="harness-walk"
          />
          <Chip label="50 m" onPress={() => quietly(controls.walk(50))} />
          <Chip label="500 m" onPress={() => quietly(controls.walk(500))} testID="harness-walk-500" />
          <Chip label="↶" onPress={() => turn(-45)} />
          <Chip label="↷" onPress={() => turn(45)} />
        </Group>
        <Group name="Speed">
          {SPEEDS.map((s) => (
            <Chip key={s.label} label={s.label} on={s.label === speed.label} onPress={() => setSpeed(s)} />
          ))}
        </Group>
        <Group name="Mode">
          {(['steps', 'gps', 'stroll'] as WalkMode[]).map((m) => (
            <Chip key={m} label={m} on={m === mode && sensors !== 'idle'} onPress={() => quietly(controls.move(m))} />
          ))}
          <Chip
            label={globe ? 'Take globe away' : 'Place globe'}
            onPress={() => quietly(globe ? useDevice.getState().removeGlobe() : controls.place())}
          />
        </Group>
        <Group name="Time">
          {TIMES.map((time) => (
            <Chip key={time} label={time} onPress={() => quietly(controls.setTime(time))} />
          ))}
          <Chip label="+10 min" onPress={() => quietly(controls.passTime(10 * MINUTE))} />
          <Chip label="+1 day" onPress={() => quietly(controls.setTime(tomorrow()))} />
        </Group>
        <Group name="Festival">
          {events.map((e) => (
            <Chip key={e.id} label={e.name} onPress={() => quietly(controls.festival(e.id))} />
          ))}
        </Group>
        <Group name="Weather">
          {WEATHERS.map((kind) => (
            <Chip
              key={kind}
              label={kind}
              on={kind === air}
              onPress={() => controls.weather(kind === air ? null : kind)}
            />
          ))}
        </Group>
        <Group name="Give (guests)">
          <Chip label="Light" onPress={() => void controls.give([{ type: 'light', amount: 20 }])} />
          <Chip label="500 buttons" onPress={() => void controls.give([{ type: 'buttons', amount: 500 }])} />
          <Chip label="Thread" onPress={() => void controls.give([{ type: 'thread', amount: 200 }])} />
          <Chip
            label="All items"
            onPress={() =>
              void controls.give(useGame.getState().content.items.map((i) => ({ type: 'item', id: i.id, qty: 5 })))
            }
          />
          <Chip
            label="A friend"
            onPress={() => void controls.give([{ type: 'creature', speciesId: randomSpecies() }])}
          />
        </Group>
        <Group name="Phone">
          <Chip
            label="No network"
            on={offline}
            onPress={() => {
              controls.offline(!offline);
              setOffline(!offline);
            }}
          />
          <Chip label="Grown-up: yes" onPress={() => controls.grownUp('yes')} />
          <Chip label="Grown-up: ask" onPress={() => controls.grownUp('ask')} />
          <Chip label="No quiet hours" onPress={() => controls.sandbox(true)} />
          <Chip
            label="Speed"
            onPress={() => {
              setOpen(false);
              controls.nav.push('gallery', { page: 'speed' });
            }}
          />
        </Group>
      </ScrollView>
    </View>
  );
}

const tomorrow = (): string => {
  const [day = '', time = ''] = controls.time().split('T');
  return `${new Date(Date.parse(`${day}T12:00:00Z`) + 24 * 60 * MINUTE).toISOString().slice(0, 10)}T${time}`;
};
const randomSpecies = (): string => {
  const { species } = useGame.getState().content;
  return species[Math.floor(Math.random() * species.length)]!.id;
};

function Group({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupName}>{name}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}
function Chip({
  label,
  on = false,
  onPress,
  testID,
}: {
  label: string;
  on?: boolean;
  onPress(): void;
  testID?: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.chipDown]}
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  handle: {
    position: 'absolute',
    left: 0,
    top: '42%',
    width: 22,
    height: 52,
    zIndex: 1200,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(24,20,40,0.55)',
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
  },
  handleText: { color: '#fff', fontSize: 22, lineHeight: 26 },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 292,
    zIndex: 1200,
    paddingTop: 44,
    backgroundColor: 'rgba(24,20,40,0.92)',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  title: { color: '#fff', fontSize: 17, fontWeight: '700' },
  facts: { color: '#cfc7ea', fontSize: 13, lineHeight: 19, paddingHorizontal: 14, paddingBottom: 8 },
  list: { paddingHorizontal: 14, paddingBottom: 40, gap: 14 },
  group: { gap: 7 },
  groupName: { color: '#a79cc9', fontSize: 12, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#3a3358',
  },
  chipOn: { backgroundColor: '#ffbf3a' },
  chipDown: { opacity: 0.7 },
  chipText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  chipTextOn: { color: '#2b2540' },
});
