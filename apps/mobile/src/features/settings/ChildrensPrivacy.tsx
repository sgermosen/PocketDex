import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { LegalBlock, LegalId } from '../../contracts/legal.ts';
import { Heard, hush, IconButton, LegalText, SPACE, Speaker, Swiper, useText, useTheme } from '../../ui/index.ts';
import { Picture } from './Picture.tsx';
import type { Told } from './settings.ts';
import { aroundPictures, picturesOf, unbroken } from './settings.ts';
import { useAnswer, useVoice } from './voice.ts';

export interface ChildrensPrivacyProps {
  blocks: readonly LegalBlock[];
  onDocument(id: LegalId): void;
  onLink(url: string): void;
  /** Draft or not, and the other language. It stands below: the top of this page belongs to the child. */
  forGrownUps: React.ReactNode;
}

/** On a lower phone the line above the cards would push the arrows out of sight. */
const LOW = 640;

/** "What we know about you" as eight cards. Wick shows a picture and says one sentence about it. */
export function ChildrensPrivacy({ blocks, onDocument, onLink, forGrownUps }: ChildrensPrivacyProps) {
  const low = useWindowDimensions().height < LOW;
  const told = useMemo(() => picturesOf(blocks), [blocks]);
  const { hello, below } = useMemo(() => aroundPictures(blocks), [blocks]);
  const under = useMemo(() => (low ? [...hello, ...below] : below), [low, hello, below]);
  const answer = useAnswer();
  const [front, setFront] = useState(0);
  /** What each card has said by itself. It does so only once, and whoever goes back wants to hear it again. */
  const said = useRef<Array<string | undefined>>([]);
  useEffect(() => {
    said.current[front] = told[front]?.sentence;
  }, [front, told]);
  const turn = (index: number): void => {
    if (index === front) return;
    hush();
    setFront(index);
    const again = said.current[index];
    if (again && again === told[index]?.sentence) answer(again, 'wick');
  };
  return (
    <>
      {low ? null : <LegalText blocks={hello} onDocument={onDocument} onLink={onLink} />}
      <View style={styles.cards}>
        <Swiper onCard={turn}>
          {told.map((one, i) => (
            <Sentence key={i} told={one} index={i} front={i === front} />
          ))}
        </Swiper>
      </View>
      {forGrownUps}
      <LegalText blocks={under} onDocument={onDocument} onLink={onLink} />
    </>
  );
}

/** Points of the patch. It gets what the flame on its left and the voice on its right leave, and on a tablet it is a big picture. */
function useSize(): number {
  const { width, height } = useWindowDimensions();
  return Math.round(Math.min(344, width - 196, height * 0.34));
}

function Sentence({ told: { label, sentence }, index, front }: { told: Told; index: number; front: boolean }) {
  const t = useText();
  const { leftHanded } = useTheme();
  const tell = useVoice();
  const size = useSize();
  return (
    <View style={styles.card}>
      <Speaker
        text={unbroken(sentence)}
        silent={!front}
        size={56}
        title={
          <View style={[styles.show, leftHanded && styles.mirrored]}>
            <Heard text={sentence} who="wick">
              <Picture index={index} label={label} front={front} size={size} />
            </Heard>
            <IconButton
              icon="sign-sound"
              label={t('shell.story.readAloud')}
              feeling={null}
              onPress={() => tell(sentence, 'wick')}
              testID={`hear-${index}`}
            />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // as wide as the screen: the cards cut off what lies outside of them, also the shadow of a bubble
  cards: { marginHorizontal: -SPACE.normal },
  // the picture stays where it is, however long the sentence below it: all of them are as high as the longest. Its shadow needs the room below
  card: { flexGrow: 1, paddingTop: SPACE.small, paddingBottom: SPACE.normal },
  show: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  mirrored: { flexDirection: 'row-reverse' },
});
