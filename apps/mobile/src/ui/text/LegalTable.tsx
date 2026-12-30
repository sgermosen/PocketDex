import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { LegalWord } from '../../contracts/legal.ts';
import { colours } from '../theme/colours.ts';
import { ROUND, SPACE } from '../theme/tokens.ts';
import { TYPE } from '../theme/type.ts';
import { LegalLine } from './LegalLine.tsx';
import type { LegalTable as Table } from './legal.ts';
import { hasTitles, isWide, plain, roomOn, shapeOf, sharesOf, spoken } from './legal.ts';

interface LegalTableProps {
  table: Table;
  onFollow(word: LegalWord): void;
}
/** Side by side where there is room for that, otherwise one card for each line. It never scrolls sideways. */
export function LegalTable({ table, onFollow }: LegalTableProps) {
  const { width, fontScale } = useWindowDimensions();
  const letters = Math.min(fontScale, TYPE.body.grow);
  if (shapeOf(table, width, letters) === 'cards')
    return <Cards table={table} onFollow={onFollow} wide={isWide(width, letters)} />;

  const shares = sharesOf(table, roomOn(width, letters));
  const place = (i: number) => [styles.cell, { flexGrow: shares[i]! }, i > 0 && styles.beside];
  return (
    <View style={styles.table}>
      {table.head.length > 0 ? (
        // every line names its columns for a screen reader
        <View style={[styles.line, styles.head]} aria-hidden>
          {table.head.map((words, i) => (
            <View key={i} style={place(i)}>
              <LegalLine kind="label" words={words} />
            </View>
          ))}
        </View>
      ) : null}
      {table.rows.map((row, r) => (
        <View
          key={r}
          style={[styles.line, (r > 0 || table.head.length > 0) && styles.below]}
          accessible
          accessibilityLabel={spoken(table, row)}
        >
          {row.map((words, i) => (
            <View key={i} style={place(i)}>
              <LegalLine words={words} onFollow={onFollow} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const Cards = ({ table, onFollow, wide }: LegalTableProps & { wide: boolean }) => (
  <View style={styles.cards}>
    {table.rows.map((row, r) => (
      <View key={r} style={styles.card}>
        {row.map((words, i) => {
          if (i === 0 && hasTitles(table)) {
            // a title that has bold words of its own is loud enough
            const kind = words.some((word) => word.bold) ? 'body' : 'strong';
            return <LegalLine key={i} kind={kind} words={words} onFollow={onFollow} />;
          }
          const column = table.head[i] ?? [];
          return (
            <View key={i} accessible style={wide && styles.named}>
              {plain(column) ? (
                <LegalLine kind="label" color="soft" words={column} style={[wide && styles.name]} />
              ) : null}
              <LegalLine words={words} onFollow={onFollow} style={[wide && styles.words]} />
            </View>
          );
        })}
      </View>
    ))}
  </View>
);

const PAPER = {
  borderWidth: 2,
  borderColor: colours.paperEdge,
  borderRadius: ROUND.medium,
  backgroundColor: colours.paperLight,
} as const;
const styles = StyleSheet.create({
  table: { ...PAPER, overflow: 'hidden' },
  line: { flexDirection: 'row' },
  head: { backgroundColor: colours.paperDeep },
  below: { borderTopWidth: 1, borderColor: colours.paperEdge },
  cell: { flexBasis: 0, flexShrink: 1, padding: SPACE.small, paddingHorizontal: SPACE.medium - 2 },
  beside: { borderLeftWidth: 1, borderColor: colours.paperEdge },
  cards: { gap: SPACE.small },
  card: { ...PAPER, padding: SPACE.medium, gap: SPACE.small },
  named: { flexDirection: 'row', gap: SPACE.medium },
  // its letters are smaller, so they stand a little lower to share a line with the text
  name: { width: '34%', paddingTop: 3 },
  words: { flex: 1, minWidth: 0 },
});
