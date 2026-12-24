import type { MoodId } from '@game/core';
import { ELEMENTS, MOODS, RARITIES, SEALS } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, CoachMark, ElementBadge, Hearts, KeeperMedallion, MoodFace, ParentGate, Portrait, ProgressRibbon, QrCode, RarityButton, RibbonShape, useText } from '../../../ui/index.ts';
import { Block } from './Block.tsx';
import { friends, keepers } from './samples.ts';

const QUESTION: readonly MoodId[] = ['shy', 'grumpy', 'curious'];

export function Pieces() {
  const t = useText();
  const [asked, setAsked] = useState<MoodId | null>(null);
  const [love, setLove] = useState(2.4);
  const [gate, setGate] = useState(0);
  return (
    <>
      <Block title="Friends: met, in the Mist, not met yet" row>
        {friends.map((one) => (
          <Portrait key={one.id} species={one} named element rarity />
        ))}
        <Portrait species={friends[0]!} look="misted" />
        <Portrait species={friends[1]!} look="misted" />
        <Portrait species={friends[2]!} look="shape" named rarity />
        <Portrait species={friends[3]!} prismatic named nickname="Captain Fluff" />
      </Block>
      <Block title="How does it feel?">
        <View style={styles.faces}>
          {QUESTION.map((mood, turn) => (
            <MoodFace key={mood} mood={mood} label={t(`common.mood.${mood}`)} turn={turn} onPress={() => setAsked(mood)} state={asked === null ? 'open' : mood === 'shy' ? 'right' : asked === mood ? 'resting' : 'open'} />
          ))}
        </View>
      </Block>
      <Block title="All feelings" row>
        {MOODS.map((mood) => (
          <MoodFace key={mood} mood={mood} label={t(`common.mood.${mood}`)} size={56} />
        ))}
      </Block>
      <Block title="Elements" row>
        {ELEMENTS.map((element) => (
          <ElementBadge key={element} element={element} label={t(`common.element.${element}`)} named size={52} />
        ))}
      </Block>
      <Block title="Rarity and ribbons" row>
        {RARITIES.map((rarity) => (
          <RarityButton key={rarity} rarity={rarity} label={t(`common.rarity.${rarity}`)} named size={44} />
        ))}
        {SEALS.map((seal) => (
          <RibbonShape key={seal} seal={seal} label={t(`common.ribbon.${seal}`)} size={44} />
        ))}
      </Block>
      <Block title="Hearts and progress">
        <Hearts value={love} size={40} label="hearts" />
        <Button label="A treat" icon="treats" kind="secondary" onPress={() => setLove((n) => (n >= 5 ? 0 : n + 0.4))} />
        <ProgressRibbon value={0.35} label="7 of 20" text="7 / 20" icon="gift" />
        <ProgressRibbon value={0.8} label="80 %" colour="#4f9e4a" />
      </Block>
      <Block title="Keepers" row>
        {keepers.map((avatar, i) => (
          <KeeperMedallion key={avatar.color} avatar={avatar} level={i * 7 + 1} share={0.2 + i * 0.22} size={84} label="Keeper" />
        ))}
      </Block>
      <Block title="Invitation">
        <QrCode value="mirabrilla://join/7KQ2-M9XW" label="Invitation code" size={200} />
      </Block>
      <Block title="Coach mark">
        <Card style={styles.coach}>
          <CoachMark gesture={{ kind: 'tap' }} at={{ x: 60, y: 50 }} size={76} />
          <CoachMark gesture={{ kind: 'rub', width: 110 }} at={{ x: 230, y: 50 }} size={76} text="Rub it warm" />
        </Card>
      </Block>
      <Block title="Question for grown-ups">
        <View style={styles.gate}>
          <ParentGate title="One moment, please" reason="To open the parents’ corner." question="What is fourteen times twenty-three?" round={gate} onAnswer={() => setGate((n) => n + 1)} onCancel={() => undefined} />
        </View>
      </Block>
    </>
  );
}

const styles = StyleSheet.create({
  faces: { flexDirection: 'row', gap: 10 },
  coach: { height: 210 },
  gate: { minHeight: 620 },
});
