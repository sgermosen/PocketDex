import type { Species } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../nav/index.ts';
import { useStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  colours,
  feel,
  Icon,
  iconOr,
  Page,
  Plate,
  Portrait,
  ProgressRibbon,
  Shelf,
  SPACE,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import type { PotNow, Seed } from './pots.ts';
import { keyOf, potNow, seedsOf, sleepersIn } from './pots.ts';

/** Grip of the sheet, above everything that lies on it. */
const GRIP = 48;
/** The camera moves in steps, so that one line more or less does not shake the picture. */
const STEP = 40;
/** A finger that drums on "Plant" must not go for a walk at once. */
const PLANTED_MS = 1_200;

/** One dream pot from close by. Everything comes from the player at this moment: metres arrive while it is open. */
export function PotTray({ params: { pot: id, onOpen } }: { params: { pot: number; onOpen(pot: number): void } }) {
  const t = useText();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const [tall, setTall] = useState(0);
  const [wish, setWish] = useState<string | null>(null);
  const [planted, setPlanted] = useState(false);
  const covered = Math.min(height * 0.72, Math.ceil((tall + GRIP + insets.bottom) / STEP) * STEP);
  useStage(tall ? { kind: 'garden', focus: `pot-${id}` } : null, { covers: { top: insets.top, bottom: covered } });
  useEffect(() => {
    if (!planted) return;
    const timer = setTimeout(() => setPlanted(false), PLANTED_MS);
    return () => clearTimeout(timer);
  }, [planted]);

  const pot = player.pots.find((one) => one.id === id);
  if (!pot) return null;
  const now = potNow(pot);
  const seeds = seedsOf(player, content);
  const seed = seeds.find((one) => keyOf(one) === wish) ?? seeds[0];
  const friends = (species: Species): boolean => (player.album[species.id]?.purified ?? 0) > 0;

  const plant = (): void => {
    if (!seed) return;
    const { player: before, run } = useGame.getState();
    // two fingers at once
    if (before.pots.find((one) => one.id === id)?.seed) return;
    const done = run({
      type: 'pot.plant',
      pot: id,
      ...(seed.kind === 'named' ? { seedId: seed.id } : { item: seed.item.id }),
    });
    if (done.ok) return setPlanted(true);
    feel.softNo();
    toast({ text: t(`common.error.${done.error}`), key: 'refused' });
  };

  const walk = (
    <Button
      label={t('common.button.letsGo')}
      icon="walk"
      size="big"
      wide
      onPress={() => nav.reset('globe')}
      testID="to-the-globe"
    />
  );
  const footer =
    now.state === 'ready' ? (
      <Button
        label={t('garden.step.open')}
        icon="glow-up"
        size="big"
        wide
        onPress={() => {
          nav.back();
          onOpen(id);
        }}
        testID="open-pot"
      />
    ) : now.state === 'growing' ? (
      planted ? (
        <View style={styles.wait} />
      ) : (
        walk
      )
    ) : seed ? (
      <Button label={t('garden.pot.plant')} icon="pot" size="big" wide feeling={null} onPress={plant} testID="plant" />
    ) : (
      walk
    );

  return (
    <View style={styles.sheet} onLayout={({ nativeEvent }) => setTall(nativeEvent.layout.height)}>
      <Page title={t('garden.pot.title')} onBack={nav.back} backSign="close" footer={footer} testID="pot">
        {now.state !== 'empty' ? (
          <Growing now={now} sleepers={sleepersIn(pot, content)} isFriend={friends} />
        ) : seed ? (
          <Seeds seeds={seeds} chosen={seed} onChoose={setWish} isFriend={friends} />
        ) : (
          <View style={styles.none} accessible>
            <Icon name="stage-well" size={96} />
            <Words kind="heading" align="center">
              {t('garden.pot.none.title')}
            </Words>
            <Words align="center">{t('garden.pot.none.text')}</Words>
          </View>
        )}
      </Page>
    </View>
  );
}

function Seeds({
  seeds,
  chosen,
  onChoose,
  isFriend,
}: {
  seeds: readonly Seed[];
  chosen: Seed;
  onChoose(key: string): void;
  isFriend(species: Species): boolean;
}) {
  const t = useText();
  return (
    <>
      <Shelf
        items={seeds}
        keyOf={keyOf}
        chosen={keyOf(chosen)}
        plate={{ least: 132, most: 168 }}
        label={t('garden.pot.seeds')}
        testID="seeds"
        draw={(seed) => {
          const name = seed.kind === 'named' ? seed.species.name : seed.item.name;
          const wants = t('garden.pot.wants', { distance: t.distance(seed.meters) });
          const count = seed.kind === 'mystery' ? seed.count : 1;
          return (
            <Plate
              label={`${count > 1 ? t('common.timesItem', { count, item: name }) : name}, ${wants}`}
              selected={seed === chosen}
              onPress={() => onChoose(keyOf(seed))}
              style={styles.seed}
              testID={`choose-${keyOf(seed)}`}
            >
              {seed.kind === 'named' ? (
                <Portrait species={seed.species} size={64} />
              ) : (
                <Icon name={iconOr(seed.item.icon, 'seed-small')} size={64} />
              )}
              <Words kind="strong" align="center" lines={2}>
                {name}
              </Words>
              <Words kind="label" color="soft" align="center">
                {wants}
              </Words>
              {count > 1 ? (
                <View style={styles.count} aria-hidden>
                  <Words kind="label" lines={1} color={colours.ink} maxFontSizeMultiplier={1.1}>
                    {count > 99 ? '99+' : t.number(count)}
                  </Words>
                </View>
              ) : null}
            </Plate>
          );
        }}
      />
      <Sleepers sleepers={chosen.kind === 'named' ? [chosen.species] : chosen.species} isFriend={isFriend} />
    </>
  );
}

function Growing({
  now,
  sleepers,
  isFriend,
}: {
  now: PotNow;
  sleepers: readonly Species[];
  isFriend(species: Species): boolean;
}) {
  const t = useText();
  const gentle = useGame((g) => g.player.safety.gentle);
  const left = now.state === 'ready' ? t('garden.pot.ready') : t('garden.pot.left', { distance: t.distance(now.left) });
  return (
    <>
      <View style={styles.way}>
        <Icon name={now.state === 'ready' ? 'glow-up' : 'sprout'} size={72} />
        <View style={styles.ribbon}>
          <Words kind="heading" testID="left">
            {left}
          </Words>
          <ProgressRibbon value={now.share} label={left} icon="glow-up" height={22} />
        </View>
      </View>
      <Sleepers sleepers={sleepers} isFriend={isFriend} />
      {gentle || now.state === 'ready' ? null : (
        <Words kind="label" color="soft" align="center">
          {t('garden.pot.counts')}
        </Words>
      )}
    </>
  );
}

/** Everybody who may be inside, before anything is planted: friends in their colours, the others as shapes. Who it really is stays a surprise. */
function Sleepers({ sleepers, isFriend }: { sleepers: readonly Species[]; isFriend(species: Species): boolean }) {
  const t = useText();
  const [alone] = sleepers.length === 1 ? sleepers : [];
  if (alone)
    return (
      <View style={styles.alone}>
        <Portrait species={alone} size={72} />
        <Words kind="strong" style={styles.name}>
          {t('garden.pot.named', { name: alone.name })}
        </Words>
      </View>
    );
  return (
    <View style={styles.strip}>
      <Words align="center">{t('garden.pot.inside', { number: t.number(sleepers.length) })}</Words>
      <Shelf
        items={sleepers}
        keyOf={({ id }) => id}
        plate={48}
        role="list"
        label={t('garden.pot.who')}
        testID="sleepers"
        draw={(species) => {
          const met = isFriend(species);
          // the sentence above has said how many they are: nobody has to hear a question mark eighty times
          return (
            <View aria-hidden={!met}>
              <Portrait species={species} size={48} look={met ? 'friend' : 'shape'} />
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flexShrink: 1 },
  wait: { height: 72 },
  none: { alignItems: 'center', gap: SPACE.small, paddingBottom: SPACE.small },
  seed: { padding: SPACE.small, gap: SPACE.hair },
  count: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colours.paperLight,
    backgroundColor: colours.honey,
  },
  way: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  ribbon: { flex: 1, gap: SPACE.tiny },
  alone: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.medium },
  name: { flexShrink: 1 },
  strip: { gap: SPACE.small },
});
