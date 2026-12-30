import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ask,
  Button,
  Card,
  colours,
  EmptyState,
  Icon,
  IconButton,
  Loading,
  Plate,
  RibbonTitle,
  Row,
  Rows,
  ScreenHeader,
  Shelf,
  Tag,
  tell,
  toast,
} from '../../../ui/index.ts';
import { Block, Sample } from './Block.tsx';
import { friends } from './samples.ts';

export function Surfaces() {
  return (
    <>
      <Block title="Paper, felt, vinyl">
        <Card>
          <Sample title="Cream paper" text="Everything that is read lies on paper with a sewn edge." />
        </Card>
        <Card look="felt">
          <Sample title="Felt" text="A soft patch in the colour of the globe." />
        </Card>
        <Card look="vinyl">
          <Sample title="Vinyl" text="One important thing. Never two on a screen." />
        </Card>
        <View style={styles.pair}>
          <Card style={styles.half} onPress={() => undefined} label="Choose" selected>
            <Icon name="steps" size={56} />
            <Sample text="Chosen" />
          </Card>
          <Card style={styles.half} onPress={() => undefined} label="Choose">
            <Icon name="sofa" size={56} />
            <Sample text="Can be chosen" />
          </Card>
        </View>
      </Block>
      <Block title="Ribbon headers">
        <RibbonTitle title="Family" icon="tab-family" />
        <RibbonTitle title="Puddle Harbor" colour="#23909a" />
        <ScreenHeader
          title="Drippopotamus"
          onBack={() => undefined}
          action={<IconButton icon="photo" label="Photo" />}
        />
        <ScreenHeader title="Biblioteca Duermevela" icon="story" onBack={() => undefined} />
        <ScreenHeader title="La hora del cuento en diez segundos" icon="story" onBack={() => undefined} />
      </Block>
      <Block title="Rows">
        <Rows>
          <Row icon="sign-sound" title="Sounds" text="Music, voices and steps" onPress={() => undefined} />
          <Row icon="parents" title="For grown-ups" onPress={() => undefined} />
          <Row icon="sign-language" title="Language" end={<Tag label="English" />} />
        </Rows>
      </Block>
      <Block title="Tags" row>
        <Tag label="Bloom" icon="badge-bloom" colour="#58a83f" />
        <Tag label="New" icon="spark" strong />
        <Tag label="Together" icon="tab-family" colour={colours.teal} strong />
        <Tag label="4 to 6 years" />
      </Block>
      <Block title="Shelves: long, short">
        <Card>
          <Things names={LONG} />
          <Things names={LONG.slice(0, 3)} />
        </Card>
      </Block>
      <Block title="Dialogs and notes" row>
        <Button
          label="Question"
          kind="secondary"
          onPress={() =>
            void ask({
              title: 'Walk home?',
              text: 'The sun is getting low.',
              icon: 'sunset',
              yes: { label: 'Yes, home', icon: 'home' },
              no: { label: 'A little longer', icon: 'steps' },
            })
          }
          testID="ask"
        />
        <Button
          label="Grown-ups"
          kind="secondary"
          onPress={() =>
            void ask({
              title: 'Remove this phone?',
              text: 'It can be paired again at any time.',
              icon: 'sign-phone',
              yes: { label: 'Remove', kind: 'danger' },
              no: { label: 'Cancel' },
              grownUp: true,
            })
          }
          testID="ask-grown-up"
        />
        <Button
          label="Message"
          kind="secondary"
          onPress={() => void tell({ title: 'A new page!', icon: 'tab-album' })}
        />
        <Button
          label="Note"
          kind="secondary"
          icon="quests"
          onPress={() => toast({ text: 'Done: Name three feelings', icon: 'quests' })}
          testID="toast"
        />
        <Button
          label="Friend"
          kind="secondary"
          icon="heart"
          onPress={() =>
            toast({
              text: `${friends[0]!.name} likes you a little more`,
              species: friends[0]!,
              colour: friends[0]!.tint[0],
            })
          }
        />
      </Block>
      <Block title="Waiting and empty">
        <Card>
          <Loading />
          <Loading text="Unpacking the harbour" share={0.62} size={64} />
        </Card>
        <Card>
          <EmptyState
            icon="pot"
            title="Your garden is still quiet"
            text="The first Brumigo you help moves in here."
            action={{ label: 'Out we go', icon: 'steps' }}
          />
        </Card>
      </Block>
    </>
  );
}

const LONG = ['treats', 'wind-chime', 'pot', 'outfit', 'gift', 'heart', 'steps', 'sofa'] as const;
function Things({ names }: { names: readonly (typeof LONG)[number][] }) {
  const [chosen, setChosen] = useState<string>(names[1]!);
  return (
    <Shelf
      items={names}
      keyOf={(name) => name}
      chosen={chosen}
      plate={76}
      label="Things"
      draw={(name) => (
        <Plate label={name} selected={name === chosen} tick={name === names[0]} onPress={() => setChosen(name)}>
          <Icon name={name} size={56} />
        </Plate>
      )}
    />
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: 'row', gap: 12 }, half: { flex: 1, alignItems: 'center' } });
