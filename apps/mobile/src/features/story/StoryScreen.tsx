import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screens } from '../../contracts/nav.ts';
import { useModelMissing } from '../../meet/index.ts';
import { nav, useAwake } from '../../nav/index.ts';
import { useStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { guardianIsFree, markerOf, placeOf, storyOf } from '../../state/stories.ts';
import {
  Portrait,
  RibbonTitle,
  realmColours,
  SPACE,
  StoryPlayer,
  Tag,
  ThemeProvider,
  useRoom,
  useSize,
  useText,
} from '../../ui/index.ts';

const GUARDIAN = 'guardian';
/** Until both were measured, so that the camera starts where it stays: the ribbon with its tag, and a bubble with three lines. */
const FIRST_GUESS = { head: 96, talk: 340 };
/** Points. A smaller portrait would only be a dot between the ribbon and the bubble, a larger one is not sharp any more. */
const PORTRAIT = { least: 64, most: 400 };

/** How a globe or a stage begins, and what happened then: the people of the story talk, one bubble at a time. */
export function StoryScreen({ params }: { params: Screens['story'] }) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { heading } = useRoom();
  const stage = useStageApi();
  const missing = useStageMissing();
  const content = useGame((g) => g.content);
  const place = placeOf(params, content);
  const beats = storyOf(params, content);
  const told = beats !== null;
  const guardian = place && content.speciesById.get(place.realm.guardian);
  const free = guardianIsFree(params, content);
  const noModel = useModelMissing({ species: told ? guardian : null, creature: GUARDIAN });

  const [{ height: high }, title] = useSize();
  const head = high || FIRST_GUESS.head;
  const [talk, setTalk] = useState(FIRST_GUESS.talk);
  const top = insets.top + SPACE.small + head;
  const bottom = insets.bottom + talk;
  const portrait = Math.min(PORTRAIT.most, width * 0.72, (height - top - bottom) * 0.86);
  /** Very large letters leave no room for a drawing: then the stage shows whatever it has. */
  const drawn = (missing || noModel) && portrait >= PORTRAIT.least;
  // one picture for the whole story: a curtain in the middle of a sentence would be the loudest thing in it
  useStage(
    place && told
      ? {
          kind: 'encounter',
          realm: place.realm.id,
          creature: { key: GUARDIAN, speciesId: place.realm.guardian },
          mist: free ? 0 : 1,
          painted: drawn,
        }
      : null,
    { covers: { top, bottom } },
  );
  useAwake(told);
  useEffect(() => {
    // nobody can have asked for it on purpose: an older content knew this stage
    if (!told) return nav.back();
    const { player, content: all, run } = useGame.getState();
    const marker = markerOf(params, player, all);
    if (marker) run(marker);
  }, [told, params]);

  if (!place || !beats) return null;
  /** The guardian speaks: it moves, or something stirs in the Mist. */
  const listen = (index: number): void => {
    const beat = beats[index];
    if (beat?.speaker !== place.realm.guardian) return;
    if (free) stage.cue({ cue: 'clip', key: GUARDIAN, clip: beat.face === 'happy' ? 'happy' : 'talk' });
    else stage.cue({ cue: 'mistPuff' });
  };
  return (
    <ThemeProvider realm={realmColours(place.realm.theme)}>
      <View style={[styles.screen, { paddingTop: insets.top + SPACE.small, paddingBottom: insets.bottom }]}>
        <View {...title} style={styles.head}>
          <RibbonTitle ref={heading} title={place.stage?.title ?? place.realm.name} />
          <View>
            <Tag icon="story" label={t(params.beats === 'intro' ? 'story.before' : 'story.after')} />
          </View>
        </View>
        <View style={styles.told}>
          {drawn && guardian ? (
            <Animated.View
              style={[styles.picture, { bottom: talk }]}
              {...(missing ? {} : { entering: FadeIn.duration(260), exiting: FadeOut.duration(320) })}
              pointerEvents="none"
              aria-hidden
              testID="guardian-drawn"
            >
              <Portrait species={guardian} look={free ? 'friend' : 'misted'} size={portrait} />
            </Animated.View>
          ) : null}
          <StoryPlayer
            beats={beats}
            speciesOf={(id) => content.speciesById.get(id)}
            misted={free ? undefined : place.realm.guardian}
            onDone={nav.back}
            onSkip={nav.back}
            onBeat={listen}
            // a longer bubble moves the camera once, a shorter one does not move it back
            onHeight={(points) => setTalk((most) => Math.max(most, points))}
          />
        </View>
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { paddingHorizontal: SPACE.normal, alignItems: 'center', gap: SPACE.tiny },
  told: { flex: 1 },
  picture: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
});
