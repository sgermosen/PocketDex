import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { nav } from '../../../nav/index.ts';
import { Button, Card, Icon, Page, Portrait, Row, Rows, Sheet, SPACE, Tag, Toggle, Words } from '../../../ui/index.ts';
import { RoomProvider } from '../../../ui/surfaces/room.ts';
import { Sample } from './Block.tsx';
import { friends } from './samples.ts';

const IN_SHEET = { kind: 'sheet', top: 0, bottom: 0 } as const;
const MANY = Array.from({ length: 300 }, (_, i) => i + 1);

/** What features use: a sheet that belongs to one screen. A list of hundreds scrolls by itself and needs the whole height. */
function ManyFriends({ params }: { params: { first: string } }) {
  return (
    <Page title={params.first} icon="tab-album" onBack={nav.back} backSign="close" scroll={false}>
      <FlatList
        data={MANY}
        keyExtractor={String}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Card style={styles.friend}>
            <Portrait species={friends[item % friends.length]!} size={64} bare />
            <Words kind="strong">{`Friend number ${item}`}</Words>
          </Card>
        )}
        testID="many-friends"
      />
    </Page>
  );
}

/** Breaks as soon as it is drawn. */
function Clumsy(): React.ReactNode {
  throw new Error('This page breaks on purpose');
}

export function Sheets() {
  const [open, setOpen] = useState<'small' | 'long' | null>('small');
  const [shown, setShown] = useState<'small' | 'long'>('small');
  const [music, setMusic] = useState(true);
  const show = (which: 'small' | 'long'): void => {
    setShown(which);
    setOpen(which);
  };
  const close = (): void => setOpen(null);
  return (
    <View style={styles.scene}>
      <View style={styles.middle}>
        <Button label="A friend" icon="heart" onPress={() => show('small')} testID="sheet-small" />
        <Button label="A long list" icon="settings" kind="secondary" onPress={() => show('long')} testID="sheet-long" />
        <Button
          label="A tray, always tall"
          icon="tab-album"
          kind="secondary"
          onPress={() => nav.tray(ManyFriends, { first: 'Friends' }, { tall: true })}
          testID="tray-tall"
        />
        <Button label="A tray that trips" kind="quiet" onPress={() => nav.tray(Clumsy)} testID="tray-clumsy" />
      </View>
      <RoomProvider value={IN_SHEET}>
        <Sheet key={shown} open={open === shown} onClose={close}>
          {shown === 'small' ? (
            <Page
              title="Snoozle"
              icon="tab-garden"
              onBack={close}
              backSign="close"
              footer={<Button label="Take a walk together" icon="steps" size="big" wide />}
            >
              <View style={styles.friend}>
                <Portrait species={friends[2]!} size={128} element rarity />
                <View style={styles.words}>
                  <Tag label="Dream" icon="badge-dream" colour="#4d56a8" />
                  <Sample text="It sleeps with one eye open and dreams with the other." />
                </View>
              </View>
            </Page>
          ) : (
            <Page title="Settings" icon="settings" onBack={close} backSign="close">
              {['Sound', 'Comfort', 'This phone', 'About'].map((group) => (
                <View key={group} style={styles.group}>
                  <Words kind="heading">{group}</Words>
                  <Rows>
                    <Row
                      icon="sign-music"
                      title="Music"
                      end={<Toggle label="Music" value={music} onChange={setMusic} />}
                    />
                    <Row
                      icon="sign-sound"
                      title="Sounds"
                      text="Steps, voices, small surprises"
                      onPress={() => undefined}
                    />
                    <Row picture={<Icon name="parents" size={40} />} title="For grown-ups" onPress={() => undefined} />
                  </Rows>
                </View>
              ))}
            </Page>
          )}
        </Sheet>
      </RoomProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.medium },
  friend: { flexDirection: 'row', gap: SPACE.normal, alignItems: 'center' },
  words: { flex: 1, gap: SPACE.small },
  group: { gap: SPACE.small },
  list: { gap: SPACE.small, paddingBottom: SPACE.large },
});
