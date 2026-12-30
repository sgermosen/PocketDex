import type { ItemDef, NamedSeed, Species } from '@game/core';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { colours, ElementBadge, Icon, Portrait, SPACE, useText, Words } from '../../ui/index.ts';
import type { Thing } from './pockets.ts';
import { loversOf, ownerOf } from './use.ts';

/** More of them would only be a pattern. */
const FRIENDS = 3;
const SIZE = 34;

/**
 * What a thing does, for whoever cannot read: steps, then a Brumigo. A small arrow stands for "and then", things beside each other
 * belong together. The words below say the same, so a screen reader hears only who loves a treat.
 */
export function PictureSentence({ thing: { item, seed } }: { thing: Pick<Thing, 'item' | 'seed'> }) {
  return (
    <View style={styles.sentence} testID="picture-sentence">
      {item ? <Item item={item} /> : seed ? <Seed metres={seed.meters} seed={seed} /> : null}
    </View>
  );
}

function Item({ item }: { item: ItemDef }) {
  const t = useText();
  const { effect } = item;
  switch (effect.type) {
    case 'light':
      return <Together icons={['light']} text={`+${t.number(effect.amount)}`} />;
    case 'chime':
      return (
        <>
          <Together icons={['steps']} />
          <Then />
          {effect.element ? (
            <ElementBadge element={effect.element} size={SIZE} label={t(`common.element.${effect.element}`)} />
          ) : null}
          <Together icons={['brumigo']} />
        </>
      );
    case 'boost': {
      const icon: IconName = ({ hearts: 'heart', xp: 'star', thread: 'thread', light: 'light' } as const)[effect.stat];
      return <Together icons={[icon, icon]} />;
    }
    case 'finder':
      return (
        <>
          <Icon name="sign-eye" size={SIZE} color={colours.ink} />
          <Then />
          <Together icons={['brumigo']} />
        </>
      );
    case 'ride':
      return (
        <>
          <Together icons={['cloud']} />
          <Then />
          <Together icons={['brumigo']} />
        </>
      );
    case 'memory':
      return (
        <>
          <Together icons={['calendar']} />
          <Then />
          <Together icons={['brumigo']} />
        </>
      );
    case 'gate':
      return (
        <>
          <Together icons={['steps']} />
          <Icon name="sign-check" size={30} color={colours.good} />
        </>
      );
    case 'treat':
      return <Lovers treat={item} />;
    case 'seed':
      return <Seed metres={effect.meters} />;
    case 'glowup':
      return <Owner keepsake={item} />;
  }
}

const Then = () => <Icon name="sign-next" size={18} color={colours.inkSoft} />;
const Together = ({ icons, text }: { icons: IconName[]; text?: string }) => (
  <View style={styles.together} aria-hidden>
    {icons.map((icon, i) => (
      <Icon key={i} name={icon} size={SIZE} />
    ))}
    {text ? <Words kind="number">{text}</Words> : null}
  </View>
);

const speciesOf = (ids: readonly { speciesId: string }[], all: ReadonlyMap<string, Species>): Species[] => [
  ...new Set(ids.flatMap(({ speciesId }) => all.get(speciesId) ?? [])),
];

/** Own friends who love it, each with a heart. */
function Lovers({ treat }: { treat: ItemDef }) {
  const t = useText();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const friends = useMemo(
    () => speciesOf(loversOf(player, content, treat), content.speciesById).slice(0, FRIENDS),
    [player, content, treat],
  );
  if (friends.length === 0) return <Together icons={['brumigo', 'heart']} />;
  return (
    <View
      style={styles.lovers}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('bag.lovedBy', { names: t.list(friends.map(({ name }) => name)) })}
    >
      {friends.map((species) => (
        <View key={species.id} style={styles.lover}>
          <Portrait species={species} size={42} />
          <View style={styles.heart}>
            <Icon name="heart" size={22} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Seed({ metres, seed }: { metres: number; seed?: NamedSeed }) {
  const t = useText();
  const species = useGame((g) => g.content.speciesById.get(seed?.speciesId ?? ''));
  return (
    <>
      <Together icons={['pot']} />
      <Then />
      <Together icons={['steps']} text={t.distance(metres)} />
      <Then />
      {species ? <Portrait species={species} size={42} /> : <Together icons={['brumigo']} />}
    </>
  );
}

function Owner({ keepsake }: { keepsake: ItemDef }) {
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const friend = useMemo(() => ownerOf(player, content, keepsake), [player, content, keepsake]);
  const species = friend && content.speciesById.get(friend.speciesId);
  return (
    <>
      {species ? (
        <Portrait species={species} size={42} prismatic={friend.prismatic} />
      ) : (
        <Together icons={['brumigo']} />
      )}
      <Then />
      <Together icons={['glow-up']} />
    </>
  );
}

const styles = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, minHeight: 44 },
  together: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  lovers: { flexDirection: 'row', gap: SPACE.medium },
  lover: { width: 48 },
  heart: { position: 'absolute', right: -4, bottom: -4 },
});
