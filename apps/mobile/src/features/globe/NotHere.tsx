import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useDevice, useGame, useWorld } from '../../state/index.ts';
import {
  Button,
  EmptyState,
  FirstMoments,
  Icon,
  Page,
  Portrait,
  problemText,
  Row,
  Rows,
  SPACE,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Waiting } from './around.ts';
import { roughly, waitingAround } from './around.ts';

const PICTURE = 52;
const TICK = 26;

function Picture({ creature }: Pick<Waiting, 'creature'>) {
  const species = useGame((g) => (creature ? g.content.speciesById.get(creature.spawn.speciesId) : undefined));
  const isFriend = useGame((g) => (species ? (g.player.album[species.id]?.purified ?? 0) > 0 : false));
  // a heap of snow stays a surprise, also here
  if (!species || creature?.hidden) return <Icon name={creature ? 'element-frost' : 'stage-well'} size={PICTURE} />;
  return <Portrait species={species} size={PICTURE} look={isFriend ? 'friend' : 'shape'} />;
}

/**
 * A grown-up says that a place is not safe, by whoever stands there. The list is the one of the moment in which it was opened: people
 * go on walking, and nobody may change places under a finger.
 */
export function NotHere({ onBack }: { onBack: () => void }) {
  const [isDone, setDone] = useState(false);
  return (
    <>
      {isDone ? <Done /> : <Choose onBack={onBack} onDone={() => setDone(true)} />}
      {/* "Nobody waits here" comes up exactly where the finger has just been, and "Tell us" as well */}
      <FirstMoments key={String(isDone)} />
    </>
  );
}

function Choose({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const t = useText();
  const [waiting] = useState(() => waitingAround(useWorld.getState()));
  /** Almost always it is the one in front of them. */
  const [chosen, setChosen] = useState(waiting[0]);
  const [busy, setBusy] = useState(false);
  const species = useGame((g) => g.content.speciesById);
  const album = useGame((g) => g.player.album);

  const nameOf = ({ creature }: Waiting): string => {
    if (!creature) return t('home.well.title');
    const { speciesId } = creature.spawn;
    const friend = !creature.hidden && album[speciesId]?.purified ? species.get(speciesId) : undefined;
    return friend?.name ?? t('home.near.somebody');
  };
  const keepAway = async (): Promise<void> => {
    if (!chosen || busy) return;
    setBusy(true);
    try {
      await useDevice.getState().keepQuiet(chosen.pos);
      AccessibilityInfo.announceForAccessibility(`${t('home.notHere.done.title')}. ${t('home.notHere.done.text')}`);
      onDone();
    } catch (error) {
      setBusy(false);
      toast({ text: problemText(t, error), key: 'not-here' });
    }
  };

  if (!waiting.length)
    return (
      <Page title={t('home.notHere.title')} onBack={onBack} testID="not-here">
        <EmptyState icon="parents" title={t('home.notHere.nobody.title')} text={t('home.notHere.nobody.text')} />
      </Page>
    );
  return (
    <Page
      title={t('home.notHere.title')}
      onBack={onBack}
      testID="not-here"
      footer={
        <Button
          label={t('home.notHere.button')}
          icon="parents"
          size="big"
          wide
          busy={busy}
          onPress={() => void keepAway()}
          testID="nobody-waits-here"
        />
      }
    >
      <Words color="soft">{t('home.notHere.hint')}</Words>
      <Rows>
        {waiting.map((one) => (
          <Row
            key={one.key}
            picture={<Picture creature={one.creature} />}
            title={nameOf(one)}
            text={t('home.notHere.where', {
              distance: t.distance(roughly(one.metres)),
              side: t(`home.notHere.side.${one.side}`),
            })}
            selected={one.key === chosen?.key}
            end={one.key === chosen?.key ? <Icon name="sign-check" size={TICK} /> : <View style={styles.noTick} />}
            onPress={() => setChosen(one)}
            testID={`waits-${one.key}`}
          />
        ))}
      </Rows>
    </Page>
  );
}

function Done() {
  const t = useText();
  return (
    <Page
      title={t('home.notHere.done.title')}
      onBack={nav.back}
      backSign="close"
      testID="not-here-done"
      footer={
        <>
          <Button
            label={t('home.notHere.tell')}
            icon="envelope"
            size="big"
            wide
            onPress={() => nav.push('legal', { text: 'before-the-first-walk' })}
            testID="tell-us"
          />
          <Button label={t('home.notHere.back')} kind="quiet" onPress={nav.back} />
        </>
      }
    >
      <View style={styles.done} accessible>
        <Icon name="parents" size={84} />
        <Words kind="body" align="center" style={styles.words}>
          {t('home.notHere.done.text')}
        </Words>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  done: { alignItems: 'center', gap: SPACE.medium, paddingVertical: SPACE.small },
  words: { maxWidth: 340 },
  noTick: { width: TICK },
});
