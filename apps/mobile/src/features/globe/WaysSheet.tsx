import type { WalkMode } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Card, Icon, Page, SPACE, useText, Words } from '../../ui/index.ts';
import { useWay } from './use-sensors.ts';

export const WAY_ICONS: Record<WalkMode, IconName> = { steps: 'steps', gps: 'live-map', stroll: 'sofa' };
/** The one that needs nothing from the phone but its step counter comes first. */
const ORDER: readonly WalkMode[] = ['steps', 'gps', 'stroll'];

/** Three ways to walk, each with one honest sentence about what the phone learns. */
export function WaysSheet() {
  const t = useText();
  const { mode, modes, choose } = useWay();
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
    </Page>
  );
}

const styles = StyleSheet.create({
  way: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
});
