import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LegalBlock, LegalId, LegalWord } from '../../contracts/legal.ts';
import { Icon } from '../icons/Icon.tsx';
import { Row, Rows } from '../surfaces/Row.tsx';
import { colours } from '../theme/colours.ts';
import { READING_WIDTH, ROUND, SPACE } from '../theme/tokens.ts';
import { LegalBoxes } from './LegalBoxes.tsx';
import { LegalLine } from './LegalLine.tsx';
import { LegalTable } from './LegalTable.tsx';
import { filled, leadsTo, plain, signpost } from './legal.ts';
import { Words } from './Words.tsx';

export interface LegalTextProps {
  blocks: readonly LegalBlock[];
  /** For the gaps in the text: {nickname}. */
  values?: Readonly<Record<string, string>>;
  /** The state of the boxes, all of them at once. They belong to the screen and always start empty. */
  ticked?: readonly boolean[];
  /** Left out: the boxes are only drawn, for a list to print or to talk about. */
  onTick?(index: number, on: boolean): void;
  /** Another one of our texts. */
  onDocument(id: LegalId): void;
  /** A page outside of the app, or "mailto:". On a screen: openOutside of nav/, which asks for a grown-up first. */
  onLink(url: string): void;
}

/** About as much as a screen shows. */
const AT_ONCE = 8;
const NOTHING: readonly boolean[] = [];

/** One of the texts of docs/legal. Where it leads somewhere, the same way stands below as a button. */
export function LegalText({ blocks, values, ticked = NOTHING, onTick, onDocument, onLink }: LegalTextProps) {
  const text = useMemo(() => (values ? filled(blocks, values) : blocks), [blocks, values]);
  const count = useSteps(text.length);
  // the blocks are drawn once, no matter how often the screen brings new functions
  const latest = useRef({ onTick, onDocument, onLink });
  latest.current = { onTick, onDocument, onLink };
  const follow = useCallback(({ document, link }: LegalWord): void => {
    if (document) latest.current.onDocument(document);
    else if (link) latest.current.onLink(link);
  }, []);
  const tick = useCallback((index: number, on: boolean): void => latest.current.onTick?.(index, on), []);

  let boxes = 0;
  return (
    <View style={styles.text}>
      {text.slice(0, count).map((block, i) => {
        if (block.kind !== 'list' || block.style !== 'boxes' || !onTick)
          return <Block key={i} block={block} first={i === 0} onFollow={follow} />;
        const from = boxes;
        boxes += block.items.length;
        return (
          <View key={i} style={styles.block}>
            <LegalBoxes items={block.items} from={from} ticked={ticked} onTick={tick} />
            <Ways block={block} onFollow={follow} />
          </View>
        );
      })}
    </View>
  );
}

/** What stands below the screen comes piece by piece, so that an old phone opens a long text at once and never stands still. */
function useSteps(all: number): number {
  const [count, setCount] = useState(AT_ONCE);
  useEffect(() => {
    if (count >= all) return;
    const frame = requestAnimationFrame(() => startTransition(() => setCount(count + AT_ONCE)));
    return () => cancelAnimationFrame(frame);
  }, [count, all]);
  return count;
}

interface BlockProps {
  block: LegalBlock;
  first: boolean;
  onFollow(word: LegalWord): void;
}
const Block = memo(function Block({ block, first, onFollow }: BlockProps) {
  if (block.kind === 'heading') {
    const { level, words } = block;
    return (
      <LegalLine
        kind={level === 1 ? 'title' : level === 2 ? 'heading' : 'strong'}
        accessibilityRole="header"
        words={words}
        {...(first ? {} : { style: { marginTop: level === 2 ? SPACE.normal : SPACE.small } })}
      />
    );
  }
  return (
    <View style={styles.block}>
      <Body block={block} onFollow={onFollow} />
      <Ways block={block} onFollow={onFollow} />
    </View>
  );
});

function Body({ block, onFollow }: Omit<BlockProps, 'first'>) {
  if (block.kind === 'table') return <LegalTable table={block} onFollow={onFollow} />;
  if (block.kind === 'list') return <List list={block} onFollow={onFollow} />;
  if (block.kind === 'heading') return null;
  // the consent begins with its title as a bold line
  if (block.words.every((word) => word.bold))
    return <LegalLine kind="heading" accessibilityRole="header" words={block.words} />;
  const [word, ...more] = block.words;
  // nothing but the way itself: the button says it
  if (word && more.length === 0 && leadsTo(block).length > 0) return null;
  return <LegalLine words={block.words} onFollow={onFollow} />;
}

type List = Extract<LegalBlock, { kind: 'list' }>;
const List = ({ list, onFollow }: { list: List; onFollow(word: LegalWord): void }) => (
  <View style={styles.items}>
    {list.items.map((words, i) => {
      const number = list.style === 'numbers' ? `${i + 1}.` : null;
      return (
        <View
          key={i}
          style={styles.item}
          accessible
          accessibilityLabel={number ? `${number} ${plain(words)}` : plain(words)}
        >
          {list.style === 'boxes' ? (
            <View style={styles.square} />
          ) : (
            <Words kind="strong" color={number ? 'ink' : 'accent'} style={styles.mark}>
              {number ?? '•'}
            </Words>
          )}
          <LegalLine words={words} onFollow={onFollow} style={styles.words} />
        </View>
      );
    })}
  </View>
);

/** Every goal of the block as a button: a word inside of a line is too small for a thumb, and a switch cannot find it. */
function Ways({ block, onFollow }: Omit<BlockProps, 'first'>) {
  const words = leadsTo(block);
  if (words.length === 0) return null;
  return (
    <Rows>
      {words.map((word) => {
        const { icon, title, text } = signpost(word);
        return (
          <Row
            key={title}
            title={title}
            text={text}
            end={<Icon name={icon} size={24} color={colours.inkSoft} />}
            onPress={() => onFollow(word)}
          />
        );
      })}
    </Rows>
  );
}

const styles = StyleSheet.create({
  text: { width: '100%', maxWidth: READING_WIDTH, alignSelf: 'center', gap: SPACE.medium },
  block: { gap: SPACE.small },
  items: { gap: SPACE.small },
  item: { flexDirection: 'row', gap: SPACE.small },
  mark: { minWidth: 20 },
  square: {
    width: 20,
    height: 20,
    marginTop: SPACE.hair,
    borderRadius: ROUND.small / 2,
    borderWidth: 2,
    borderColor: colours.inkSoft,
  },
  // a long address breaks instead of pushing the line out of the screen
  words: { flex: 1, minWidth: 0 },
});
