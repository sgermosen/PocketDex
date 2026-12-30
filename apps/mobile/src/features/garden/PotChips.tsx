import type { Translator } from '@game/i18n';
import { StyleSheet, View } from 'react-native';
import { colours, Icon, SPACE, Toy, useText, useTheme, vinyl, Words } from '../../ui/index.ts';
import type { Point } from './places.ts';
import { CHIP } from './places.ts';
import type { PotNow } from './pots.ts';

const sentenceOf = ({ state, left }: PotNow, t: Translator): string =>
  state === 'growing' ? t('garden.pots.growing', { distance: t.distance(left) }) : t(`garden.pots.${state}`);
const PAPER = {
  ...vinyl(colours.paper),
  light: '#ffffff',
  shade: colours.paperDeep,
  lip: colours.paperEdge,
  rim: '#b08a55',
};

/** One small button on the grass below every dream pot: a plus, the way that is left, or "Open". */
export function PotChips({
  pots,
  places,
  onPot,
}: {
  pots: readonly PotNow[];
  places: readonly Point[];
  onPot(pot: PotNow): void;
}) {
  const t = useText();
  const { accent } = useTheme();
  return pots.map((pot, i) => {
    const { id, state, left } = pot;
    const { x, y } = places[i]!;
    const words = state === 'growing' ? t.distance(left) : state === 'ready' ? t('common.button.open') : null;
    return (
      <Toy
        key={id}
        label={sentenceOf(pot, t)}
        colour={state === 'ready' ? accent : PAPER}
        round={18}
        thick={5}
        onPress={() => onPot(pot)}
        style={{ position: 'absolute', left: x - CHIP / 2, top: y, width: CHIP, height: CHIP }}
        faceStyle={styles.face}
        testID={`pot-${id}`}
      >
        <Icon name={state === 'empty' ? 'pot' : state === 'growing' ? 'sprout' : 'glow-up'} size={words ? 28 : 36} />
        {words ? (
          <Words
            kind="label"
            lines={1}
            maxFontSizeMultiplier={1.1}
            color={state === 'ready' ? accent.on : 'ink'}
            style={styles.words}
          >
            {words}
          </Words>
        ) : (
          <View style={[styles.plus, { backgroundColor: accent.face, borderColor: accent.rim }]}>
            <Icon name="sign-plus" size={13} color={accent.on} />
          </View>
        )}
      </Toy>
    );
  });
}

const styles = StyleSheet.create({
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.hair },
  words: { lineHeight: 17, fontSize: 14 },
  plus: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
