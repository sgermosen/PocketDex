/** The frame of all screens over the 3D picture, with everything that can lie in it at the same time. */
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../../nav/index.ts';
import { OnStage } from '../../../stage/index.ts';
import { Button, IconButton, Portrait, ROUND, Speaker, toast, Words } from '../../../ui/index.ts';
import { HUD_HEIGHT, Hud } from '../../../ui/shell/Hud.tsx';
import { TAB_BAR_HEIGHT, TabBar } from '../../../ui/shell/TabBar.tsx';
import type { Room } from '../../../ui/surfaces/room.ts';
import { RoomProvider, useRoom } from '../../../ui/surfaces/room.ts';
import { friends, keepers } from './samples.ts';

const PANELS = ['short', 'long', 'none'] as const;
type Panel = (typeof PANELS)[number];
const friend = friends[2]!;
const LINES = [
  'It sleeps with one eye open and dreams with the other.',
  'At the edge of the pond it counts the ducks, and falls asleep at three.',
  'Whoever sits down beside it gets half of the blanket.',
  'Its snoring sounds like a kettle that is about to sing.',
  'In the evening it folds the clouds, because somebody has to.',
];

/** 'frame/long' begins with a long panel. */
export function Frame({ first }: { first?: string | undefined }) {
  const outside = useRoom();
  const insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<Panel>(PANELS.find((one) => one === first) ?? 'short');
  const [shell, setShell] = useState(false);
  const [talking, setTalking] = useState(false);
  const room = useMemo(
    (): Room => (shell ? { ...outside, top: HUD_HEIGHT, bottom: TAB_BAR_HEIGHT + insets.bottom } : outside),
    [shell, outside, insets.bottom],
  );
  const next = PANELS[(PANELS.indexOf(panel) + 1) % PANELS.length]!;
  return (
    <>
      <RoomProvider value={room}>
        <OnStage
          testID="frame"
          scene={{ kind: 'showcase', subject: { creature: { key: 'frame', speciesId: friend.id } } }}
          title="The frame"
          icon="tab-globe"
          onBack={nav.back}
          under={talking ? <Speaker text="I lie below the title. Notes drop in below me." /> : null}
          side={
            <>
              <IconButton
                icon="tab-globe"
                label="HUD and tabs"
                held={shell}
                onPress={() => setShell(!shell)}
                testID="frame-shell"
              />
              <IconButton
                icon="story"
                label="Somebody talks"
                held={talking}
                onPress={() => setTalking(!talking)}
                testID="frame-talk"
              />
              <IconButton icon="spark" label="A note" onPress={() => toast({ text: 'Hello!', icon: 'spark' })} />
            </>
          }
          panel={
            panel === 'none' ? null : (
              <View testID="frame-panel">
                <Words kind="heading">{friend.name}</Words>
                {LINES.slice(0, panel === 'long' ? LINES.length : 1).map((line) => (
                  <Words key={line}>{line}</Words>
                ))}
              </View>
            )
          }
          footer={
            <Button
              label={{ short: 'A short panel', long: 'A long panel', none: 'No panel' }[next]}
              size="big"
              wide
              onPress={() => setPanel(next)}
              testID="frame-next"
            />
          }
          instead={
            <View testID="frame-instead">
              <Portrait species={friend} size={200} />
            </View>
          }
        >
          <View style={styles.middle} pointerEvents="none" testID="frame-middle" />
        </OnStage>
      </RoomProvider>
      {shell ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Hud
            name="Nora"
            avatar={keepers[1]}
            level={12}
            levelShare={0.4}
            light={34}
            lightCap={60}
            buttons={240}
            thread={18}
          />
          <View style={styles.fill} pointerEvents="none" />
          <TabBar current="globe" onSelect={() => undefined} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // what the camera has for its subject
  middle: {
    ...StyleSheet.absoluteFill,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#ffffffaa',
    borderRadius: ROUND.medium,
  },
});
