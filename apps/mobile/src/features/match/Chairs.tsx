import type { GameContent, MatchDef, Species } from '@game/core';
import { suggestTeam } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, Card, Icon, SPACE, useText, Words } from '../../ui/index.ts';
import { friendsOf } from './people.ts';
import { byFit, fitOf, justRight, sitDown } from './solo.ts';
import { TeamTable } from './TeamTable.tsx';
import { useAloud } from './use-ease.ts';

interface ChairsProps {
  match: MatchDef;
  guests: readonly Species[];
  chosen: string[];
  walks: boolean;
  content: GameContent;
  onChoose(uids: string[]): void;
  onStart(): void;
}

/** Who sits on the three chairs of this family. The last team is there already, so one touch is enough. */
export function Chairs({ match, guests, chosen, walks, content, onChoose, onStart }: ChairsProps) {
  const t = useText();
  // walking changes the player all the time, the friends only now and then
  const creatures = useGame((g) => g.player.creatures);
  const friends = useMemo(() => {
    const player = { ...useGame.getState().player, creatures };
    return friendsOf(byFit(player, match, content), player, content).map((one) => ({
      ...one,
      fit: fitOf(one.species.id, match, content),
    }));
  }, [creatures, match, content]);
  /** What Wick has found: somebody who is just right, or only the strongest ones. The words are made when they are shown. */
  const [advice, setAdvice] = useState<{ right: ReturnType<typeof justRight> } | null>(null);
  const toggle = (uid: string): void => {
    setAdvice(null);
    onChoose(chosen.includes(uid) ? chosen.filter((one) => one !== uid) : sitDown(chosen, uid, chosen));
  };
  const askWick = (): void => {
    const { player } = useGame.getState();
    const team = suggestTeam(player, match, content);
    onChoose(team);
    setAdvice({ right: justRight(team, player, match, content) });
  };
  const friend = friends.find(({ uid }) => uid === advice?.right?.uid);
  const guest = content.speciesById.get(advice?.right?.guest ?? '');
  const words =
    friend && guest
      ? t('match.team.right', { friend: friend.name, guest: guest.name })
      : advice && t('match.team.strong');
  // what Wick says he says himself
  useAloud(walks ? t('match.play.still') : words ? null : t('match.team.ask'));
  return (
    <TeamTable
      title={match.name}
      guests={guests}
      friends={friends}
      chosen={chosen}
      advice={words}
      onToggle={toggle}
      onAdvice={askWick}
      onBack={nav.back}
      footer={
        walks ? (
          <Card style={styles.still} testID="match-still">
            <Icon name="stand-still" size={44} />
            <View style={styles.words}>
              <Words kind="strong" accessibilityLiveRegion="polite">
                {t('match.play.still')}
              </Words>
            </View>
          </Card>
        ) : (
          <Button
            label={t('common.button.start')}
            icon="stage-match"
            size="big"
            wide
            disabled={!chosen.length}
            onPress={onStart}
            testID="match-start"
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  still: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.medium,
    padding: SPACE.medium,
  },
  words: { flexShrink: 1 },
});
