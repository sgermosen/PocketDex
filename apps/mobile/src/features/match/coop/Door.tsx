import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { IconName } from '../../../ui/index.ts';
import { Button, Card, colours, Icon, mix, Page, SPACE, useText, Words } from '../../../ui/index.ts';
import { LOW } from '../measures.ts';
import { useAloud } from '../use-ease.ts';
import { Table } from './Table.tsx';

export interface GuestProps {
  /** What is missing, and what a grown-up can do about it. */
  text: string;
  go: string;
  onGo(): void;
  /** null = no Cheer-Off is open for this player alone. */
  onAlone: (() => void) | null;
  onBack(): void;
}

/** Whoever plays without an account sees what it would be like, and who can help. */
export function Guest({ text, go, onGo, onAlone, onBack }: GuestProps) {
  const t = useText();
  useAloud(text);
  return (
    <Page
      title={t('together.title')}
      onBack={onBack}
      testID="coop-guest"
      footer={
        <>
          <Button label={go} icon="phone-pair" size="big" wide onPress={onGo} testID="coop-account" />
          {onAlone ? <Alone onPress={onAlone} /> : null}
        </>
      }
    >
      <Table people={[]} me={null} ready={[]} code={null} emotes={{}} />
      <Card style={styles.words}>
        <Words kind="strong" align="center">
          {text}
        </Words>
      </Card>
    </Page>
  );
}

/** big = it is the only way that is open. */
const Alone = ({ onPress, big = false }: { onPress(): void; big?: boolean }) => {
  const t = useText();
  return (
    <Button
      label={t('together.alone')}
      icon="stage-match"
      onPress={onPress}
      testID="coop-alone"
      {...(big ? { size: 'big', wide: true } : { kind: 'secondary', style: styles.small })}
    />
  );
};

export interface DoorProps {
  /** Why the last try did not work out, or that there is no line. */
  says: string | null;
  /** There is no line: only the way alone is open. */
  shut: boolean;
  /** A table is being laid at this moment. */
  busy: boolean;
  onCreate(): void;
  onJoin(): void;
  onAlone: (() => void) | null;
  onBack(): void;
}

/** Nobody sits yet: lay a table, or go to the one of somebody else. Two big toys, and nothing to read is needed for them. */
export function Door({ says, shut, busy, onCreate, onJoin, onAlone, onBack }: DoorProps) {
  const t = useText();
  useAloud(says ?? t('together.door.ask'));
  return (
    <Page
      title={t('together.title')}
      onBack={onBack}
      testID="coop-door"
      {...(shut && onAlone ? { footer: <Alone onPress={onAlone} big /> } : {})}
    >
      <Card style={styles.words}>
        {shut ? <Icon name="postman" size={64} /> : null}
        <Words kind="strong" align="center" accessibilityLiveRegion="polite" testID="door-says">
          {says ?? t('together.door.ask')}
        </Words>
      </Card>
      <Way
        icon="table"
        title={t('together.door.create')}
        text={t('together.door.createText')}
        colour={colours.coral}
        disabled={shut || busy}
        onPress={onCreate}
        testID="lay-table"
      />
      <Way
        icon="dice"
        title={t('together.door.join')}
        text={t('together.door.joinText')}
        colour={colours.sky}
        disabled={shut || busy}
        onPress={onJoin}
        testID="know-code"
      />
    </Page>
  );
}

function Way({
  icon,
  title,
  text,
  colour,
  disabled,
  onPress,
  testID,
}: {
  icon: IconName;
  title: string;
  text: string;
  colour: string;
  disabled: boolean;
  onPress(): void;
  testID: string;
}) {
  const low = useWindowDimensions().height < LOW;
  const patch = low ? 72 : 104;
  return (
    <Card
      look="felt"
      colour={colour}
      label={`${title}. ${text}`}
      disabled={disabled}
      onPress={onPress}
      style={[styles.way, low && styles.lowWay]}
      testID={testID}
    >
      <View
        style={[styles.patch, { width: patch, height: patch, backgroundColor: mix(colour, colours.paperLight, 0.55) }]}
      >
        <Icon name={icon} size={patch * 0.7} />
      </View>
      <View style={styles.beside}>
        <Words kind="heading">{title}</Words>
        <Words>{text}</Words>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  words: { alignItems: 'center', gap: SPACE.small },
  small: { alignSelf: 'center' },
  way: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal, minHeight: 132 },
  lowWay: { minHeight: 0, gap: SPACE.medium, padding: SPACE.medium },
  patch: { borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  beside: { flex: 1, gap: SPACE.tiny },
});
