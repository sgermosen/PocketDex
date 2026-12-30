import type { ElementId } from '@game/core';
import { softSpotsOf } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  colours,
  ElementBadge,
  Icon,
  Portrait,
  ProgressRibbon,
  SHADOW,
  SPACE,
  useText,
  Words,
} from '../../ui/index.ts';

interface PlateOf {
  species: React.ComponentProps<typeof Portrait>['species'];
  name: string;
  /** 0-1 */
  courage: number;
  low: boolean;
}
export interface CouragePlateProps extends PlateOf {
  prismatic?: boolean;
  colour?: string;
  sign?: IconName | null;
  /** Beside the name. */
  end?: React.ReactNode;
  testID?: string;
}

/** Who stands on the rug, and the ribbon that rolls in with every cheer. It has no numbers: they are only for the ear. */
export function CouragePlate({ species, name, courage, low, prismatic, colour, sign, end, testID }: CouragePlateProps) {
  const t = useText();
  const label = t('match.play.courage', { name, percent: t.percent(courage) });
  return (
    <Card style={[styles.plate, low && styles.lowPlate]} round={22} stitched={false} testID={testID}>
      <View>
        <Portrait species={species} size={low ? 42 : 50} prismatic={prismatic ?? false} style={styles.face} />
        {sign ? (
          <View style={styles.sign} aria-hidden>
            <Icon name={sign} size={20} />
          </View>
        ) : null}
      </View>
      <View style={styles.words}>
        <View style={styles.line}>
          <Words kind="strong" lines={1} maxFontSizeMultiplier={1.2} style={styles.name} aria-hidden>
            {name}
          </Words>
          {end}
        </View>
        <ProgressRibbon value={courage} label={label} height={low ? 15 : 18} {...(colour ? { colour } : {})} />
      </View>
    </Card>
  );
}

/** What it needs hangs below the plate of a guest, big enough to be found again on a friend. */
export function Needs({ element, name, low }: { element: ElementId; name: string; low: boolean }) {
  const t = useText();
  const [first, second] = softSpotsOf(element).map((one) => ({ one, word: t(`common.element.${one}`) }));
  const size = low ? 34 : 42;
  return (
    <Animated.View
      key={name}
      entering={FadeIn.duration(260)}
      style={styles.needs}
      accessible
      accessibilityRole="text"
      accessibilityLabel={t('match.team.needs', { name, first: first!.word, second: second!.word })}
      testID="match-needs"
    >
      <Words kind="label" maxFontSizeMultiplier={1.2}>
        {t('match.play.needs')}
      </Words>
      {[first!, second!].map(({ one, word }) => (
        <ElementBadge key={one} element={one} size={size} label={word} />
      ))}
    </Animated.View>
  );
}

/** One heart for each guest. It is red as soon as that one sits and smiles. */
export function GuestHearts({ happy, all }: { happy: number; all: number }) {
  return (
    <View style={styles.hearts} aria-hidden>
      {Array.from({ length: all }, (_, i) => (
        <Icon
          key={i}
          name={i < happy ? 'heart' : 'sign-heart-empty'}
          size={18}
          {...(i < happy ? {} : { color: colours.inkFaint })}
        />
      ))}
    </View>
  );
}

/** Three sparks, then the friend can do its trick. */
export function Sparks({ have, need, size }: { have: number; need: number; size: number }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.sparks} aria-hidden>
      {Array.from({ length: need }, (_, i) => (
        <View
          key={i}
          style={[
            styles.socket,
            { width: size, height: size, borderRadius: size / 2, marginTop: i === 1 ? -5 : 0 },
            i < have && styles.lit,
          ]}
        >
          {i < have ? (
            <Animated.View entering={FadeIn.duration(180)}>
              <Icon name="spark" size={size * (fontScale > 1.6 ? 0.8 : 0.86)} />
            </Animated.View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.tiny + 2,
    paddingLeft: SPACE.small,
    paddingRight: SPACE.medium,
  },
  lowPlate: { paddingVertical: 3 },
  face: { gap: 0 },
  sign: {
    position: 'absolute',
    right: -7,
    bottom: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  words: { flex: 1, gap: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  name: { flex: 1 },
  needs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.tiny + 2,
    alignSelf: 'flex-end',
    marginTop: -6,
    marginRight: SPACE.normal,
    paddingLeft: SPACE.medium,
    paddingRight: SPACE.small,
    paddingTop: 7,
    paddingBottom: 5,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
    zIndex: -1,
  },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sparks: { flexDirection: 'row', justifyContent: 'center', gap: 3 },
  socket: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.stitch,
    backgroundColor: colours.paperDeep,
  },
  lit: { borderStyle: 'solid', borderColor: colours.honeyDeep, backgroundColor: colours.paperLight },
});
