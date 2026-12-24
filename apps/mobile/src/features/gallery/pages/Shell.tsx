import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, flyRewards } from '../../../ui/index.ts';
import { Hud } from '../../../ui/shell/Hud.tsx';
import type { TabId } from '../../../ui/shell/TabBar.tsx';
import { TabBar } from '../../../ui/shell/TabBar.tsx';
import { keepers } from './samples.ts';

export function Shell() {
  const [tab, setTab] = useState<TabId>('globe');
  const [have, setHave] = useState({ light: 34, buttons: 1240, thread: 18, xp: 0.35 });
  const earn = (): void => {
    void flyRewards([
      { icon: 'light', amount: 5, to: 'light' },
      { icon: 'buttons', amount: 40, to: 'buttons' },
      { icon: 'thread', amount: 3, to: 'thread' },
      { icon: 'star-button', amount: 1, to: 'keeper' },
    ]);
    setHave((now) => ({
      light: Math.min(60, now.light + 5),
      buttons: now.buttons + 40,
      thread: now.thread + 3,
      xp: now.xp > 0.9 ? 0.1 : now.xp + 0.15,
    }));
  };
  return (
    <View style={styles.scene}>
      <Hud
        name="Nora"
        avatar={keepers[1]}
        level={12}
        levelShare={have.xp}
        light={have.light}
        lightCap={60}
        buttons={have.buttons}
        thread={have.thread}
        onKeeper={() => undefined}
      />
      <View style={styles.middle}>
        <Button label="Earn something" icon="gift" size="big" onPress={earn} testID="earn" />
      </View>
      <TabBar current={tab} onSelect={setTab} news={{ garden: true, saga: true }} />
    </View>
  );
}
const styles = StyleSheet.create({
  scene: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
