import { Fragment } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { colours, Icon, mix, SPACE, useSaid, useText, Words } from '../../ui/index.ts';
import { isLarge } from './friends.ts';

/** One phone looks at the other, a grown-up on each side says yes, and then they sit together. */
const STEPS = [
  ['camera', colours.sky],
  ['parents', colours.honey],
  ['friends', colours.berry],
] as const;

/** The way to a friend in three pictures, so that nobody has to read it. */
export function NobodyYet() {
  const t = useText();
  useSaid(t('friends.nobody'));
  const { width } = useWindowDimensions();
  const size = isLarge(width) ? 108 : 76;
  return (
    <View style={styles.all}>
      <View style={styles.steps} aria-hidden>
        {STEPS.map(([icon, colour], i) => (
          <Fragment key={icon}>
            {i ? <View style={styles.thread} /> : null}
            <View
              style={[
                styles.step,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: mix(colour, colours.paperLight, 0.8),
                  borderColor: mix(colour, colours.paper, 0.4),
                },
              ]}
            >
              <Icon name={icon} size={Math.round(size * 0.62)} />
            </View>
          </Fragment>
        ))}
      </View>
      <Words align="center" color="soft" style={styles.words}>
        {t('friends.nobody')}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignItems: 'center', gap: SPACE.medium, paddingTop: SPACE.small },
  steps: { flexDirection: 'row', alignItems: 'center' },
  step: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed' },
  thread: { width: 24, borderTopWidth: 3, borderStyle: 'dashed', borderColor: colours.stitch },
  words: { maxWidth: 400 },
});
