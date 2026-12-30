import type { StoryBeat } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { uiServices } from '../bridge.ts';
import { CAST_COLOURS } from '../icons/cast.ts';
import type { Face } from '../icons/expression.ts';
import { useRoom } from '../surfaces/room.ts';
import { useCrowded } from '../text/crowded.ts';
import { Live } from '../text/Live.tsx';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE } from '../theme/tokens.ts';
import { say } from '../voice.ts';
import { CharacterPortrait, isCast, sideOf } from './CharacterPortrait.tsx';
import type { PortraitSpecies } from './Portrait.tsx';
import { ReadOn } from './ReadOn.tsx';
import { SpeechBubble } from './SpeechBubble.tsx';

export interface SpeakerProps {
  /** One of the cast or a species id. */
  who?: StoryBeat['speaker'];
  face?: Face;
  /** One or two short sentences. A new text is said by itself, once. */
  text: string;
  /** Needed when a Brumigo speaks. */
  species?: PortraitSpecies | undefined;
  side?: 'left' | 'right';
  size?: number;
  /** Stands beside the speaker. The bubble then lies below both and has the whole width: room for long lines. */
  title?: React.ReactNode;
  /** Is there, but says nothing at the moment: on a card that nobody is looking at. */
  silent?: boolean;
}

/** Long enough to look at the speaker, short enough not to disturb. */
const TALK_MS = 900;

/** Somebody says one line in the middle of the game. For whole conversations there is the StoryPlayer. Touch it to hear it. */
export function Speaker({
  who = 'wick',
  face,
  text,
  species,
  side = sideOf(who),
  size = 72,
  title,
  silent = false,
}: SpeakerProps) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  // a column beside the picture would be too narrow for a long word in large letters
  const crowded = useCrowded();
  const below = crowded || !!title;
  const [speaking, setSpeaking] = useState(false);
  const cast = isCast(who) ? who : null;
  const name = cast ? t(`common.cast.${cast}`) : (species?.name ?? '');
  const tint = cast ? CAST_COLOURS[cast] : (species?.tint[0] ?? colours.wood);

  const { isHeard } = useRoom();
  const stop = useRef<(() => void) | null>(null);
  const read = (): void => {
    const over = (): void => setSpeaking(false);
    setSpeaking(true);
    stop.current = say({ text, who, language, onDone: over, onStopped: over });
  };
  const latest = useRef({ read, readAloud, isHeard });
  latest.current = { read, readAloud, isHeard };
  const line = `${who}: ${text}`;
  const said = useRef('');
  useEffect(() => {
    if (silent) {
      stop.current?.();
      setSpeaking(false);
      return;
    }
    // a screen that wakes up again has said it already
    if (said.current === line) return;
    said.current = line;
    // whoever stands below a sheet or a question does not talk into it, for example when the language changes there
    if (latest.current.isHeard?.() === false) return;
    if (latest.current.readAloud) return latest.current.read();
    if (who === 'wick' || who === 'rushling')
      uiServices()?.audio.play('wick-talks', { rate: who === 'wick' ? 1 : 1.35, volume: 0.6 });
    setSpeaking(true);
    const timer = setTimeout(() => setSpeaking(false), TALK_MS);
    return () => clearTimeout(timer);
  }, [line, who, silent]);
  useEffect(
    () => () => {
      stop.current?.();
      setSpeaking(false);
    },
    [],
  );

  const portrait = (
    <CharacterPortrait
      speaker={who}
      species={species}
      {...(face ? { face } : {})}
      speaking={speaking}
      size={below && !title ? Math.min(size, 56) : size}
      label={name}
    />
  );
  const words = (
    // around the words and not on them: those are new ones every time, and Android is silent about whatever is new itself
    <Live says={`${name}. ${text}`} silent={silent}>
      <Animated.View key={text} entering={FadeIn.duration(calm ? 0 : 220)}>
        <Words kind="strong" accessibilityLabel={`${name}. ${text}`}>
          {text}
        </Words>
      </Animated.View>
    </Live>
  );
  const bubble = (
    <View style={(!below || crowded) && styles.shrinks}>
      <SpeechBubble
        tail={below ? 'up' : 'beside'}
        side={side}
        tint={tint}
        style={[styles.paper, crowded && styles.shrinks]}
      >
        {/* where not even that is enough, the words give way to the button below them, and a finger pulls them */}
        {crowded ? <ReadOn>{words}</ReadOn> : words}
      </SpeechBubble>
    </View>
  );
  const mirrored = side === 'right' && styles.mirrored;
  // whoever cannot read touches the face
  if (!below)
    return (
      <Pressable style={[styles.row, mirrored]} onPress={read} accessible={false}>
        {portrait}
        {bubble}
      </Pressable>
    );
  return (
    <Pressable style={[styles.column, crowded && styles.shrinks]} onPress={read} accessible={false}>
      <View style={[styles.head, mirrored]}>
        <View style={styles.above}>{portrait}</View>
        {title ? <View style={styles.title}>{title}</View> : null}
      </View>
      {bubble}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.large },
  mirrored: { flexDirection: 'row-reverse' },
  shrinks: { flexShrink: 1 },
  column: { alignSelf: 'stretch', gap: SPACE.medium },
  head: { flexDirection: 'row', alignItems: 'center' },
  // the tail of the bubble points at the middle of the portrait
  above: { marginHorizontal: SPACE.normal },
  title: { flex: 1 },
  paper: { minHeight: 64, justifyContent: 'center' },
});
