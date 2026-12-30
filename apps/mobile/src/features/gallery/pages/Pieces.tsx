import type { MoodId } from '@game/core';
import { ELEMENTS, MOODS, RARITIES, SEALS } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { askGrownUp, inviteLink } from '../../../nav/index.ts';
import { ScanWindow } from '../../../services/scanner/index.ts';
import { useGame } from '../../../state/index.ts';
import {
  Button,
  Card,
  CoachMark,
  ElementBadge,
  GoalRow,
  Hearts,
  KeeperMedallion,
  MoodFace,
  PeoplePicker,
  Portrait,
  ProgressRibbon,
  QrCode,
  RarityButton,
  Rewards,
  RibbonShape,
  useText,
} from '../../../ui/index.ts';
import { Block } from './Block.tsx';
import { bonusGoals, friends, goals, keepers, people } from './samples.ts';

const QUESTION: readonly MoodId[] = ['shy', 'grumpy', 'curious'];

/** first: 'scanner' shows only the window of the scanner. */
export const Pieces = ({ first }: { first?: string | undefined }) => (first === 'scanner' ? <Scanner /> : <All />);

function Scanner() {
  const [codes, setCodes] = useState(0);
  return (
    <Block title={`Window of the scanner. Codes so far: ${codes}`}>
      <ScanWindow hint="Hold a code in front of it" onCode={() => setCodes((n) => n + 1)} />
    </Block>
  );
}

function All() {
  const t = useText();
  const content = useGame((g) => g.content);
  const guardian = content.realms[0]!.stages.at(-1)!;
  const [asked, setAsked] = useState<MoodId | null>(null);
  const [love, setLove] = useState(2.4);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [alone, setAlone] = useState<string | null>(null);
  const [nobody, setSomebody] = useState<string | null>(null);
  const [sister, setAnother] = useState<string | null>('sister');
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
            <MoodFace
              key={mood}
              mood={mood}
              label={t(`common.mood.${mood}`)}
              turn={turn}
              onPress={() => setAsked(mood)}
              state={asked === null ? 'open' : mood === 'shy' ? 'right' : asked === mood ? 'resting' : 'open'}
            />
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
      <Block title="Goals and rewards">
        <Card>
          <View style={styles.goals}>
            {goals.map(({ goal, have }) => (
              <GoalRow key={goal.kind + have} goal={goal} have={have} content={content} />
            ))}
          </View>
        </Card>
        <Card look="felt">
          <View style={styles.goals}>
            {bonusGoals.map(({ goal, have }, i) => (
              <GoalRow key={i} goal={goal} have={have} content={content} quiet />
            ))}
          </View>
        </Card>
        <Rewards grants={guardian.rewards} content={content} named />
        <Rewards grants={guardian.bonusRewards ?? []} content={content} size={28} />
        <Rewards
          grants={[
            { type: 'meet', speciesId: 'mossquire' },
            { type: 'meet', speciesId: 'quiltimoth' },
          ]}
          content={content}
          met={(id) => id === 'quiltimoth'}
          named
        />
      </Block>
      <Block title="Keepers" row>
        {keepers.map((avatar, i) => (
          <KeeperMedallion
            key={avatar.color}
            avatar={avatar}
            level={i * 7 + 1}
            share={0.2 + i * 0.22}
            size={84}
            label="Keeper"
          />
        ))}
      </Block>
      <Block title="Somebody to pick: the only one, nobody yet, one of five">
        <PeoplePicker people={people.slice(0, 1)} value={alone} onChange={setAlone} label="The only one" testID="one" />
        <PeoplePicker people={people} value={nobody} onChange={setSomebody} label="Nobody yet" testID="five" />
        <PeoplePicker people={people} value={sister} onChange={setAnother} label="One of five" testID="chosen" />
      </Block>
      <Block title="Invitation">
        <QrCode value={inviteLink('7KQ2M9XW')} label="Invitation code" size={200} />
      </Block>
      <Scanner />
      <Block title="Coach mark">
        <Card style={styles.coach}>
          <CoachMark gesture={{ kind: 'tap' }} at={{ x: 60, y: 50 }} size={76} />
          <CoachMark gesture={{ kind: 'rub', width: 110 }} at={{ x: 230, y: 50 }} size={76} text="Rub it warm" />
        </Card>
      </Block>
      <Block title="Question for grown-ups">
        <Button
          label={allowed === null ? 'Ask' : allowed ? 'Yes, a grown-up' : 'Not now'}
          icon="grown-up-gate"
          kind="secondary"
          onPress={() => void askGrownUp().then(setAllowed)}
          testID="ask-grown-up"
        />
      </Block>
    </>
  );
}

const styles = StyleSheet.create({
  faces: { flexDirection: 'row', gap: 10 },
  goals: { gap: 14 },
  coach: { height: 210 },
});
