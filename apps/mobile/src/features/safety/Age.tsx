import { StyleSheet, View } from 'react-native';
import { Card, Drawn, FIGURES, feel, keeperDrawing, ROUND, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { askOnce } from './ask-once.ts';
import type { Player } from './PlayerRules.tsx';
import { Group, Rule } from './Rule.tsx';
import type { KidBand } from './rules.ts';
import { CHILD_AGES, isChild } from './rules.ts';

export interface AgeProps {
  player: Player;
  /** Left out: only to read. */
  onChange?: ((ageBand: KidBand) => void) | undefined;
}

/** The age is a wish of the grown-up like every other rule, and all the usual rules follow from it. So it stands first and asks once. */
export function Age({ player, onChange }: AgeProps) {
  const t = useText();
  const { bigButtons } = useTheme();
  const child = isChild(player.ageBand);
  const change = async (ageBand: KidBand): Promise<void> => {
    if (ageBand === player.ageBand) return;
    const text = [t('rules.age.askText'), ...(child ? [] : [t('rules.age.askChild')])].join('\n\n');
    const yes = { label: t('rules.age.yes'), icon: 'sign-check' } as const;
    if (!(await askOnce({ title: t('rules.age.ask'), text, icon: 'safety', yes, no: true, grownUp: true }))) return;
    feel.success();
    onChange?.(ageBand);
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
              selected={band === player.ageBand}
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

const TALL: Record<KidBand, number> = { little: 0.74, kid: 0.88, tween: 1 };

const styles = StyleSheet.create({
  age: { gap: SPACE.medium, padding: SPACE.medium },
  cards: { flexDirection: 'row', gap: SPACE.small },
  card: { flex: 1, minWidth: 0, alignItems: 'center', gap: SPACE.tiny, padding: SPACE.small },
  figure: { alignItems: 'center', justifyContent: 'flex-end' },
});
