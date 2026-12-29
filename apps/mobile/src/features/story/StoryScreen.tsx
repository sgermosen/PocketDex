import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screens } from '../../contracts/nav.ts';
import { nav, useAwake } from '../../nav/index.ts';
import { useStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { markerOf, placeOf, storyOf } from '../../state/stories.ts';
import { RibbonTitle, realmColours, SPACE, StoryPlayer, Tag, ThemeProvider, useRoom, useText } from '../../ui/index.ts';

/** How a globe or a stage begins, and what happened then: the people of the story talk, one bubble at a time. */
export function StoryScreen({ params }: { params: Screens['story'] }) {
  const t = useText();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { heading } = useRoom();
  const content = useGame((g) => g.content);
  const here = useGame((g) => g.player.realm);
  const place = placeOf(params, content);
  const beats = storyOf(params, content);
  const told = beats !== null;

  // one picture for the whole story: a curtain in the middle of a sentence would be the loudest thing in it
  useStage(place?.realm.id === here ? { kind: 'globe', view: 'overview' } : { kind: 'title', lit: true }, {
    covers: { bottom: height * 0.5 },
  });
  useAwake(told);
  useEffect(() => {
    // nobody can have asked for it on purpose: an older content knew this stage
    if (!told) return nav.back();
    const { player, content: all, run } = useGame.getState();
    const marker = markerOf(params, player, all);
    if (marker) run(marker);
  }, [told, params]);

  if (!place || !beats) return null;
  return (
    <ThemeProvider realm={realmColours(place.realm.theme)}>
      <View style={[styles.player, { paddingBottom: insets.bottom }]}>
        <StoryPlayer
          beats={beats}
          speciesOf={(id) => content.speciesById.get(id)}
          onDone={nav.back}
          onSkip={nav.back}
        />
      </View>
      <View style={[styles.head, { top: insets.top + SPACE.small }]} pointerEvents="none">
        <RibbonTitle ref={heading} title={place.stage?.title ?? place.realm.name} />
        <View>
          <Tag icon="story" label={t(params.beats === 'intro' ? 'story.before' : 'story.after')} />
        </View>
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  player: { flex: 1 },
  head: { position: 'absolute', left: SPACE.normal, right: SPACE.normal, alignItems: 'center', gap: SPACE.tiny },
});
