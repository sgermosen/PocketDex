import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAwake, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, SPACE, Swiper, useText } from '../../ui/index.ts';
import { FriendsCard, StepsCard, StoryCard, TalkCard, ThanksCard } from './Cards.tsx';
import { guestsOf } from './friends.ts';
import { GoodNight } from './GoodNight.tsx';
import { PaintedFire } from './PaintedFire.tsx';
import { useRecap } from './use-recap.ts';

/** Place of the story among the cards. */
const STORY = 3;

/** The end of every walk: fire, friends, a few cards about today, and then the phone goes to bed. There is no "one more". */
export function CampfireScreen() {
  const t = useText();
  const [night, setNight] = useState(false);
  const [card, setCard] = useState(0);
  // the guests are invited before the walk ends: afterwards nobody remembers who was there
  const [friends] = useState(() => {
    const { player, content } = useGame.getState();
    return guestsOf(player, content);
  });
  const { avatar } = useGame((g) => g.player.profile);
  const { equipped } = useGame((g) => g.player.wardrobe);
  const keeper = useMemo(() => ({ avatar, equipped }), [avatar, equipped]);
  const recap = useRecap();

  useMusic(night ? null : 'campfire');
  useAwake(!night);
  useEffect(() => {
    if (night) return;
    const fire = services.audio.loop('campfire-crackle', { volume: 0.5 });
    return () => fire.stop();
  }, [night]);

  return (
    <View style={styles.screen} pointerEvents="box-none">
      <OnStage
        scene={{ kind: 'campfire', friends, keeper }}
        instead={<PaintedFire keeper={avatar} friends={friends} />}
        footer={
          <>
            <View style={styles.cards}>
              <Swiper onCard={setCard}>
                <StepsCard recap={recap} />
                <FriendsCard recap={recap} />
                <TalkCard recap={recap} />
                {recap?.story ? <StoryCard story={recap.story} inFront={card === STORY && !night} /> : null}
                <ThanksCard recap={recap} />
              </Swiper>
            </View>
            <Button
              label={t('common.button.home')}
              icon="home"
              size="big"
              wide
              onPress={() => setNight(true)}
              testID="campfire-home"
            />
          </>
        }
      />
      {night ? <GoodNight /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // the cards come in from the edge of the screen
  cards: { flexShrink: 1, marginHorizontal: -SPACE.normal },
});
