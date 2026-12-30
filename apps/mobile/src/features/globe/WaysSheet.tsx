import type { WalkMode } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { askOnce, nav } from '../../nav/index.ts';
import { useDevice, useWorld } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Card, Icon, Page, problemText, Row, Rows, SPACE, toast, useText, Words } from '../../ui/index.ts';
import { NotHere } from './NotHere.tsx';
import { useWay } from './use-sensors.ts';

export const WAY_ICONS: Record<WalkMode, IconName> = { steps: 'steps', gps: 'live-map', stroll: 'sofa' };
/** The one that needs nothing from the phone but its step counter comes first. */
const ORDER: readonly WalkMode[] = ['steps', 'gps', 'stroll'];

/** Three ways to walk, each with one honest sentence about what the phone learns. */
export function WaysSheet() {
  const t = useText();
  const { mode, modes, choose } = useWay();
  const [picks, setPicks] = useState(false);
  if (picks) return <NotHere onBack={() => setPicks(false)} />;
  return (
    <Page title={t('home.ways.title')} onBack={nav.back} backSign="close">
      {ORDER.map((way) => {
        const words = modes[way] ? t(`home.ways.${way}`) : t('home.ways.locked');
        return (
          <Card
            key={way}
            label={`${t(`common.walkMode.${way}`)}. ${words}`}
            selected={way === mode}
            disabled={!modes[way]}
            onPress={() => {
              choose(way);
              nav.back();
            }}
            style={styles.way}
            testID={`way-${way}`}
          >
            <Icon name={WAY_ICONS[way]} size={60} />
            <View style={styles.words}>
              <Words kind="heading">{t(`common.walkMode.${way}`)}</Words>
              <Words kind="body">{words}</Words>
            </View>
            {modes[way] ? null : <Icon name="sign-lock" size={26} />}
          </Card>
        );
      })}
      <QuietRows onPick={() => setPicks(true)} />
    </Page>
  );
}

/** For the grown-up: a place on the map is not safe. Only while the live map runs, because only then a place here is the place out there. */
function QuietRows({ onPick }: { onPick: () => void }) {
  const t = useText();
  const isLive = useWorld((w) => w.mode === 'gps' && (w.sensors === 'ok' || w.sensors === 'weak'));
  const own = useDevice((d) => d.quietPlaces);
  if (!isLive && !own) return null;
  const pick = async (): Promise<void> => {
    if (await askOnce()) onPick();
  };
  const forget = async (): Promise<void> => {
    if (!(await askOnce())) return;
    try {
      await useDevice.getState().forgetQuiet();
      toast({ text: t('home.notHere.forgotten'), icon: 'map', key: 'not-here' });
    } catch (error) {
      toast({ text: problemText(t, error), key: 'not-here' });
    }
  };
  return (
    <Rows>
      {isLive ? (
        <Row
          icon="parents"
          title={t('home.notHere.ask.title')}
          text={t('home.notHere.ask.text')}
          onPress={() => void pick()}
          testID="not-safe"
        />
      ) : null}
      {own ? (
        <Row
          icon="map"
          title={t('home.notHere.forget.title')}
          text={t('home.notHere.forget.text')}
          onPress={() => void forget()}
          testID="forget-quiet"
        />
      ) : null}
    </Rows>
  );
}

const styles = StyleSheet.create({
  way: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
});
