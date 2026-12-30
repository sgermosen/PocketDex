import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { Licences } from '../../services/licences.ts';
import { readLicences } from '../../services/licences.ts';
import { Card, EmptyState, Loading, LongList, Page, Row, Rows, SPACE, useText, Words } from '../../ui/index.ts';

/** The fonts of the game. They are names, so every language writes them like this. */
export const LETTERS = ['Baloo 2', 'Nunito'];

type Answer = Licences | 'reading' | 'stuck';
/** The list lies in the app and needs no network. It is read when somebody opens it, because hardly anybody does. */
function useLicences(): { answer: Answer; again: () => void } {
  const [answer, setAnswer] = useState<Answer>('reading');
  const again = useCallback(() => {
    setAnswer('reading');
    void readLicences().then(setAnswer, () => setAnswer('stuck'));
  }, []);
  useEffect(again, [again]);
  return { answer, again };
}

interface ListPageProps {
  title: string;
  testID: string;
  children(licences: Licences): React.ReactNode;
}
function ListPage({ title, testID, children }: ListPageProps) {
  const t = useText();
  const { answer, again } = useLicences();
  return (
    <Page title={title} onBack={nav.back} backSign="close" scroll={false} testID={testID}>
      {answer === 'reading' ? (
        <Loading />
      ) : answer === 'stuck' ? (
        <EmptyState
          icon="wick-hurt"
          title={t('settings.credits.stuck')}
          action={{ label: t('common.button.tryAgain'), onPress: again }}
        />
      ) : (
        children(answer)
      )}
    </Page>
  );
}

/** Everything free that is built into this app, by name. A touch shows who made it and what they allow. */
export function SoftwareTray() {
  const t = useText();
  return (
    <ListPage title={t('settings.credits.software')} testID="software">
      {({ parts }) => (
        <LongList
          data={parts.filter((part) => !LETTERS.includes(part.name))}
          keyExtractor={(part) => part.name}
          initialNumToRender={12}
          renderItem={({ item: { name, licence } }) => (
            <Rows>
              <Row
                title={name}
                text={licence}
                onPress={() => nav.tray(LicenceTray, { names: [name] }, { tall: true })}
                testID={`part-${name}`}
              />
            </Rows>
          )}
        />
      )}
    </ListPage>
  );
}

/** Who made these parts, and the words under which they give them away. Those exist in English only. */
export function LicenceTray({ params: { names } }: { params: { names: readonly string[] } }) {
  const t = useText();
  return (
    <ListPage title={t.list(names)} testID="licence">
      {(licences) => <Licence licences={licences} names={names} />}
    </ListPage>
  );
}

function Licence({ licences: { parts, texts }, names }: { licences: Licences; names: readonly string[] }) {
  const mine = useMemo(() => parts.filter((part) => names.includes(part.name)), [parts, names]);
  /** Paragraph by paragraph: one single text of 10 KB would hold up the phone. */
  const paragraphs = useMemo(
    () => [...new Set(mine.map((part) => part.text))].flatMap((text) => (texts[text] ?? '').split('\n\n')),
    [mine, texts],
  );
  return (
    <LongList
      data={paragraphs}
      keyExtractor={(_, i) => String(i)}
      initialNumToRender={6}
      contentContainerStyle={styles.paragraphs}
      ListHeaderComponent={
        <View style={styles.owners}>
          {mine.map(({ name, licence, owners }) => (
            <Card key={name} style={styles.part}>
              {mine.length > 1 ? <Words kind="heading">{name}</Words> : null}
              <Words kind="strong">{licence}</Words>
              {owners.map((owner) => (
                <Words key={owner} kind="label" color="soft" accessibilityLanguage="en">
                  {owner}
                </Words>
              ))}
            </Card>
          ))}
        </View>
      }
      renderItem={({ item }) => (
        <Words kind="label" accessibilityLanguage="en" selectable>
          {item}
        </Words>
      )}
    />
  );
}

const styles = StyleSheet.create({
  owners: { gap: SPACE.small, paddingBottom: SPACE.small },
  part: { gap: SPACE.tiny, alignItems: 'flex-start' },
  paragraphs: { gap: SPACE.medium },
});
