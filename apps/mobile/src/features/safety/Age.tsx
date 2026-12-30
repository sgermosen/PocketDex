import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  Card,
  Drawn,
  FIGURES,
  feel,
  KeeperMedallion,
  keeperDrawing,
  ROUND,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { askOnce } from './ask-once.ts';
import type { Player } from './PlayerRules.tsx';
import { Group, Rule } from './Rule.tsx';
import type { KidBand } from './rules.ts';
import { CHILD_AGES, isChild, isOlder } from './rules.ts';

export interface AgeProps {
  player: Player;
  /** Left out: only to read. */
  onChange?: ((ageBand: KidBand) => Promise<void>) | undefined;
}

/** The age is a wish of the grown-up like every other rule, and all the usual rules follow from it. So it stands first and asks once. */
export function Age({ player, onChange }: AgeProps) {
  const t = useText();
  const { bigButtons } = useTheme();
  const child = isChild(player.ageBand);
  /** On its way to the server. It stands there at once, like every other rule, and goes back when the answer is no. */
  const [wished, setWished] = useState<KidBand | null>(null);
  const shown = wished ?? player.ageBand;
  const { height, fontScale } = useWindowDimensions();
  // where the words need all the room, as in every other question
  const crowded = height < LOW && fontScale > 1.15;
  const change = async (ageBand: KidBand): Promise<void> => {
    if (ageBand === shown) return;
    const age = t(`common.ageBand.${ageBand}`);
    // nothing gets looser by itself: whoever makes a child older reads that before looking for the longer way
    const rules = t(isOlder(ageBand, player.ageBand) ? 'rules.age.askOlder' : 'rules.age.askText');
    const yes = await askOnce({
      title: t('rules.age.ask', { age }),
      text: [rules, ...(child ? [] : [t('rules.age.askChild')])].join('\n\n'),
      ...(crowded
        ? {}
        : { picture: <KeeperMedallion avatar={FIGURES[ageBand].look} size={height < LOW ? 72 : 104} label={age} /> }),
      yes: { label: t('rules.age.yes'), icon: 'sign-check' },
      no: true,
      grownUp: true,
    });
    if (!yes) return;
    feel.success();
    setWished(ageBand);
    await onChange?.(ageBand);
    setWished((now) => (now === ageBand ? null : now));
  };
  if (!onChange)
    return child ? (
      <Group title={t('rules.age.title')}>
        <Rule
          icon="keeper"
          title={t(`common.ageBand.${player.ageBand}`)}
          text={t('rules.age.text')}
          testID="rule-age"
        />
      </Group>
    ) : null;
  const size = bigButtons ? 84 : 72;
  return (
    <Group title={t('rules.age.title')}>
      <View style={styles.age} testID="rule-age">
        <View style={styles.cards} accessibilityRole="radiogroup" accessibilityLabel={t('rules.age.title')}>
          {CHILD_AGES.map((band) => (
            <Card
              key={band}
              look="felt"
              colour={FIGURES[band].colour}
              round={ROUND.medium}
              selected={band === shown}
              label={t(`common.ageBand.${band}`)}
              onPress={() => void change(band)}
              style={styles.card}
              testID={`rule-age-${band}`}
            >
              {/* they stand on one line, so that the smallest one is the smallest one */}
              <View style={[styles.figure, { height: size }]}>
                <Drawn drawing={keeperDrawing(FIGURES[band].look)} size={size * TALL[band]} />
              </View>
              <Words kind="label" align="center">
                {t(`common.ageBand.${band}`)}
              </Words>
            </Card>
          ))}
        </View>
        <Words color="soft">{t(child ? 'rules.age.text' : 'rules.age.adult')}</Words>
      </View>
    </Group>
  );
}

const LOW = 640;
const TALL: Record<KidBand, number> = { little: 0.74, kid: 0.88, tween: 1 };

const styles = StyleSheet.create({
  age: { gap: SPACE.medium, padding: SPACE.medium },
  cards: { flexDirection: 'row', gap: SPACE.small },
  card: { flex: 1, minWidth: 0, alignItems: 'center', gap: SPACE.tiny, padding: SPACE.small },
  figure: { alignItems: 'center', justifyContent: 'flex-end' },
});
