import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { IconName } from '../../ui/index.ts';
import { Icon, mix, SPACE } from '../../ui/index.ts';
import { PAPER } from './on-paper.ts';
import { Printed } from './Printed.tsx';
import type { Inks } from './prints/print.ts';

const PICTURE = 34;
const NOTCH = 18;
const LINE = 2;
/** An iPhone draws a dashed line forth and back when its box is no wider than the line, and the way back can close the gaps. */
const TEAR = 2 * LINE;
/** What the words have to share their line with, and the two gaps between them. */
const BESIDE = 2 * (LINE + NOTCH) + PICTURE + TEAR;
/** On a narrower poster everything moves a little closer together. Otherwise "Los Guardafaroles" breaks into two lines. */
const NARROW = 260;
/** The longest word on a ticket in letters of the usual size: "Guardafaroles". */
const LONGEST = 118;

export interface TicketProps {
  icon: IconName;
  text: string;
  /** Of the place where it lies. */
  width: number;
  inks: Inks;
}

/** What everybody gets a little more of these days, on a ticket as at the entrance of a fair. */
export function Ticket({ icon, text, width, inks }: TicketProps) {
  const { fontScale } = useWindowDimensions();
  const gap = width < NARROW ? SPACE.small : SPACE.medium;
  // large letters need a line for themselves
  const above = (width - BESIDE - 2 * gap) / fontScale < LONGEST;
  const ink = { borderColor: inks.key };
  const notch = [styles.notch, above && styles.atTear, ink];
  return (
    <View
      style={[styles.ticket, { gap, backgroundColor: mix(inks.second, PAPER, 0.62) }, above && styles.above, ink]}
    >
      <Icon name={icon} size={PICTURE} />
      <View style={[styles.tear, above ? styles.across : styles.down, ink]} />
      <Printed kind="strong" align={above ? 'center' : 'left'} color={inks.key} style={styles.words}>
        {text}
      </Printed>
      <View style={[notch, styles.left]} />
      <View style={[notch, styles.right]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    minHeight: 56,
    paddingHorizontal: NOTCH,
    paddingVertical: SPACE.small,
    borderWidth: LINE,
    borderRadius: 5,
    overflow: 'hidden',
  },
  above: { flexDirection: 'column', gap: SPACE.small },
  tear: { alignSelf: 'stretch', borderStyle: 'dashed', opacity: 0.6 },
  down: { width: TEAR, borderLeftWidth: LINE },
  across: { height: TEAR, borderTopWidth: LINE },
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
  atTear: { top: SPACE.small + PICTURE + SPACE.small + (LINE - NOTCH) / 2 },
  left: { left: -NOTCH / 2 - LINE },
  right: { right: -NOTCH / 2 - LINE },
});
