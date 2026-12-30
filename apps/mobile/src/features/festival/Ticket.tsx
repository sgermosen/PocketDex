import { StyleSheet, View } from 'react-native';
import type { IconName } from '../../ui/index.ts';
import { Icon, mix, SPACE, Words } from '../../ui/index.ts';
import { EVEN } from './even.ts';
import { PAPER } from './on-paper.ts';
import type { Inks } from './prints/print.ts';

/** What everybody gets a little more of these days, on a ticket as at the entrance of a fair. */
export function Ticket({ icon, text, inks }: { icon: IconName; text: string; inks: Inks }) {
  return (
    <View style={[styles.ticket, { backgroundColor: mix(inks.second, PAPER, 0.62), borderColor: inks.key }]}>
      <Icon name={icon} size={34} />
      <View style={[styles.tear, { borderColor: inks.key }]} />
      <Words {...EVEN} kind="strong" color={inks.key} style={[EVEN.style, styles.words]}>
        {text}
      </Words>
      <View style={[styles.notch, styles.left, { borderColor: inks.key }]} />
      <View style={[styles.notch, styles.right, { borderColor: inks.key }]} />
    </View>
  );
}

const NOTCH = 18;
const LINE = 2;
const styles = StyleSheet.create({
  ticket: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    minHeight: 56,
    gap: SPACE.medium,
    paddingHorizontal: NOTCH,
    paddingVertical: SPACE.small,
    borderWidth: LINE,
    borderRadius: 5,
    overflow: 'hidden',
  },
  tear: { alignSelf: 'stretch', borderLeftWidth: LINE, borderStyle: 'dashed', opacity: 0.6 },
  words: { flexShrink: 1 },
  // a bite at both ends, in the colour of the paper below. The row centres what floats in it, too: '50%' is of another height on phones than in a browser
  notch: {
    position: 'absolute',
    width: NOTCH,
    height: NOTCH,
    borderRadius: NOTCH / 2,
    borderWidth: LINE,
    backgroundColor: PAPER,
  },
  left: { left: -NOTCH / 2 - LINE },
  right: { right: -NOTCH / 2 - LINE },
});
