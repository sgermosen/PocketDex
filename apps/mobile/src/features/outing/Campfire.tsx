import type { PlayerState } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StageCreature } from '../../contracts/stage.ts';
import { useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, READING_WIDTH, SPACE, Swiper, useText } from '../../ui/index.ts';
import { FriendsCard, StepsCard, TalkCard, ThanksCard } from './Cards.tsx';
import { GoodNight } from './GoodNight.tsx';
import { useRecap } from './use-recap.ts';

/** As many as find a place around the fire. */
const SEATS = 10;

/** Who sits at the fire: everybody from today, then the team. So nobody is ever alone there. */
function guestsOf({ outing, creatures, team, buddy }: PlayerState): StageCreature[] {
  const today = [...new Set(outing?.purified ?? [])].map((speciesId) => ({ key: `today:${speciesId}`, speciesId }));
  const own = [...new Set([buddy, ...team])].flatMap((uid) => {
    const one = uid ? creatures[uid] : undefined;
    if (!one || today.some(({ speciesId }) => speciesId === one.speciesId)) return [];
    return [{ key: one.uid, speciesId: one.speciesId, prismatic: one.prismatic, size: one.size }];
  });
  return [...today, ...own].slice(0, SEATS);
}

/** The end of every walk: fire, friends, four cards about today, and then the phone goes to bed. There is no "one more". */
export function CampfireScreen() {
  const t = useText();
  const insets = useSafeAreaInsets();
  const [night, setNight] = useState(false);
  const [covered, setCovered] = useState(0);
  // the guests are invited before the walk ends: afterwards nobody remembers who was there
  const [friends] = useState(() => guestsOf(useGame.getState().player));
  const { avatar } = useGame((g) => g.player.profile);
  const { equipped } = useGame((g) => g.player.wardrobe);
  const keeper = useMemo(() => ({ avatar, equipped }), [avatar, equipped]);
  const recap = useRecap();

  useStage({ kind: 'campfire', friends, keeper }, { covers: { bottom: covered } });
  useMusic(night ? null : 'campfire');
  useEffect(() => {
    if (night) return;
    const fire = services.audio.loop('campfire-crackle', { volume: 0.5 });
    return () => fire.stop();
  }, [night]);

  return (
    <View style={styles.screen}>
      <View
        style={[styles.panel, { paddingBottom: insets.bottom + SPACE.normal }]}
        onLayout={({ nativeEvent: { layout } }) => setCovered(layout.height)}
      >
        <Swiper>
          <StepsCard recap={recap} />
          <FriendsCard recap={recap} />
          <TalkCard recap={recap} />
          <ThanksCard recap={recap} />
        </Swiper>
        <View style={styles.home}>
          <Button
            label={t('common.button.home')}
            icon="home"
            size="big"
            wide
            onPress={() => setNight(true)}
            testID="campfire-home"
          />
        </View>
      </View>
      {night ? <GoodNight /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  panel: { position: 'absolute', bottom: 0, left: 0, right: 0, gap: SPACE.medium, alignItems: 'center' },
  home: { width: '100%', maxWidth: READING_WIDTH, paddingHorizontal: SPACE.normal },
});
