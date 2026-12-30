/** What the room says about the version of the app on this phone. It never says that somebody must do something. */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { hasRead, toTheStore } from '../../nav/index.ts';
import { Button, Card, colours, Icon, Row, Rows, SPACE, toSay, useText, Words } from '../../ui/index.ts';

/** Our server does not understand this app any more. version = the one in the store, null = we do not know of one there yet. */
export function TooOld({ version }: { version: string | null }) {
  const t = useText();
  const open = toTheStore();
  useEffect(() => {
    if (version !== null) hasRead(version);
  }, [version]);
  const title = version === null ? t('parents.version.needed') : t('parents.version.inTheStore', { version });
  const text = t(version === null ? 'parents.version.neededText' : 'parents.version.tooOld');
  return (
    <Card look="felt" colour={colours.honey} style={styles.card} testID="too-old">
      <View style={styles.said} accessible accessibilityRole="text" accessibilityLabel={toSay(title, text)}>
        <Icon name="sign-download" size={40} />
        <View style={styles.words}>
          <Words kind="strong">{title}</Words>
          <Words kind="label">{text}</Words>
        </View>
      </View>
      {open ? (
        <Button
          label={t('shell.newer.store')}
          icon="sign-next"
          kind="secondary"
          onPress={open}
          testID="too-old-to-the-store"
        />
      ) : null}
    </Card>
  );
}

/** There is a newer one, and this one is fine. One quiet line at the end of the page. */
export function InTheStore({ version }: { version: string }) {
  const t = useText();
  return (
    <Rows>
      <Row
        icon="sign-download"
        title={t('parents.version.newer')}
        text={t('parents.version.newerText', { version })}
        onPress={toTheStore() ?? undefined}
        testID="newer-row"
      />
    </Rows>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.medium },
  said: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
});
