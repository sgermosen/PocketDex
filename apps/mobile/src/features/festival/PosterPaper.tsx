import type { EventId } from '@game/core';
import { memo, useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { alpha, colours, mix, SHADOW, seam, vinyl } from '../../ui/index.ts';
import { contrast, readableUnder } from '../../ui/theme/colour-math.ts';
import { Inked } from './Inked.tsx';
import { stripOf } from './prints/edge.ts';
import type { Inks } from './prints/print.ts';

/** The paper that all posters are printed on: older and warmer than that of the pages. */
export const PAPER = '#fbf0d6';
/** The colour of a festival, as deep as it has to be to be seen on this paper. */
export const onPaper = (colour: string): string => readableUnder(colour, PAPER, 1.6);
/** What lies on the paper wears the colour of the festival. The moon has that of paper itself, so there it is the second ink. */
export const colourOf = (accent: string, { second }: Inks): string => (contrast(accent, PAPER) < 1.2 ? second : accent);
/** Thread, then the strip of ornaments, then a line. */
const THREAD = 4;
const STRIP = 16;
const LINE = 2;
/** So much of the paper belongs to its edge, on every side. */
export const EDGE = THREAD + 3 + STRIP + LINE;

export interface PosterPaperProps {
  id: EventId;
  inks: Inks;
  accent: string;
  width: number;
  /** Air between the edge and what is printed inside. */
  air: number;
  children: React.ReactNode;
}

/** A sheet of paper on the wall: sewn on with the thread of the festival, printed all around, folded once, held by two pins. */
export function PosterPaper({ id, inks, accent, width, air, children }: PosterPaperProps) {
  const [height, setHeight] = useState(0);
  const thread = onPaper(accent);
  const measure = ({ nativeEvent }: LayoutChangeEvent): void => setHeight(Math.round(nativeEvent.layout.height));
  return (
    <View style={[styles.paper, { width, padding: EDGE + air }]} onLayout={measure}>
      <View style={[styles.fold, { left: width / 2 }]} />
      <View style={seam(thread, THREAD, 10)} />
      {height ? <Frame id={id} inks={inks} width={width} height={height} /> : null}
      {children}
      <Pin colour={thread} style={styles.left} />
      <Pin colour={thread} style={styles.right} />
    </View>
  );
}

const Frame = memo(function Frame({
  id,
  inks,
  width,
  height,
}: {
  id: EventId;
  inks: Inks;
  width: number;
  height: number;
}) {
  const inset = THREAD + 3;
  const [across, down] = [width - 2 * (inset + STRIP), height - 2 * (inset + STRIP)];
  const strips = useMemo(
    () => ({
      across: stripOf(id, inks, { length: across, wide: STRIP, down: false }),
      down: stripOf(id, inks, { length: down, wide: STRIP, down: true }),
    }),
    [id, inks, across, down],
  );
  const top = { drawing: strips.across, view: [0, 0, across, STRIP] as const, width: across, height: STRIP };
  const side = { drawing: strips.down, view: [0, 0, STRIP, down] as const, width: STRIP, height: down };
  const far = inset + STRIP;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <View style={[styles.place, { top: inset, left: far }]}>
        <Inked {...top} />
      </View>
      <View style={[styles.place, { bottom: inset, left: far }]}>
        <Inked {...top} />
      </View>
      <View style={[styles.place, { top: far, left: inset }]}>
        <Inked {...side} />
      </View>
      <View style={[styles.place, { top: far, right: inset }]}>
        <Inked {...side} />
      </View>
      <View style={[styles.line, { top: far, right: far, bottom: far, left: far, borderColor: inks.key }]} />
    </View>
  );
});

function Pin({ colour, style }: { colour: string; style: { left: number } | { right: number } }) {
  const { face, rim, light } = vinyl(colour);
  return (
    <View style={[styles.pin, style, { backgroundColor: face, borderColor: rim }]}>
      <View style={[styles.shine, { backgroundColor: light }]} />
    </View>
  );
}

const PIN = 18;
const styles = StyleSheet.create({
  paper: { backgroundColor: PAPER, borderRadius: 4, boxShadow: SHADOW.float },
  // where it was folded for the way to the printer and back
  fold: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 9,
    marginLeft: -8,
    backgroundImage: `linear-gradient(90deg, ${alpha(colours.stitch, 0)}, ${alpha(mix(colours.stitch, '#7a4a20', 0.5), 0.16)} 82%, ${alpha('#ffffff', 0.7)} 92%, ${alpha('#ffffff', 0)})`,
  },
  place: { position: 'absolute' },
  line: { position: 'absolute', borderWidth: LINE, borderRadius: 2 },
  pin: {
    position: 'absolute',
    top: -PIN / 3,
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    borderWidth: 2,
    boxShadow: SHADOW.toy,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  shine: { width: 5, height: 4, marginTop: 2, marginRight: 4, borderRadius: 3 },
  left: { left: 12 },
  right: { right: 12 },
});
