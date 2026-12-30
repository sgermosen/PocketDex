import type { RealmDef, StageDef, StageProgress, StoryBeat } from '@game/core';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { StoryRef } from '../../state/stories.ts';
import { markerOf } from '../../state/stories.ts';
import { colours, Icon, IconButton, Portrait, ROUND, SHADOW, SPACE, useSize, useText } from '../../ui/index.ts';
import { Landscape, Thing, thingsOf } from './Landscape.tsx';
import { wonMatch } from './next-step.ts';
import { onlyOn } from './one-touch.ts';

/** The story of a stage that fits now: how it begins, or what happened when it is over. null = none is told. */
export function storyOn(def: StageDef, cleared: boolean): { beats: StoryRef['beats']; first: StoryBeat } | null {
  for (const beats of cleared ? (['outro', 'intro'] as const) : (['intro'] as const)) {
    const first = def[beats]?.[0];
    if (first) return { beats, first };
  }
  return null;
}

/** Just as high as the space below the buttons in the corners. */
const THING = 70;

export interface PictureProps {
  realm: RealmDef;
  def: StageDef;
  progress: StageProgress;
}

/** The front of the postcard: a piece of the globe, and in it what this stage is about. For a Cheer-Off its guests. */
export function Picture({ realm, def, progress }: PictureProps) {
  const t = useText();
  const { height: window } = useWindowDimensions();
  const [{ width }, print] = useSize();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const story = useMemo(() => storyOn(def, progress.cleared), [def, progress.cleared]);
  const untold = story !== null && markerOf({ beats: story.beats, stage: def.id }, player, content) !== null;

  const { match } = def;
  const low = window < 640;
  /** Three and more stand below the two buttons in the corners. */
  const crowd = (match?.foes.length ?? 0) > 2;
  const height = match ? (low && crowd ? 140 : low ? 116 : 176) : low ? 116 : 164;
  // a tired guest has its colours back
  const look = wonMatch(def, progress) ? 'friend' : 'misted';
  // every card shows another corner of the globe. Beside a crowd and on a low phone there is no room for it
  const things = thingsOf(realm);
  const place = realm.stages.indexOf(def) * 2;
  const guests = (match?.foes ?? []).flatMap(({ speciesId }) => content.speciesById.get(speciesId) ?? []);
  const guest = Math.min(
    crowd ? (low ? 62 : 78) : low ? 74 : 100,
    (width - SPACE.normal * 2) / Math.max(1, guests.length) - 4,
  );
  return (
    <View style={[styles.paper, { height }]}>
      {/* a picture for the eyes: what this stage is about stands in words below its title */}
      <View {...print} style={styles.print} aria-hidden>
        {width ? <Landscape theme={realm.theme} width={width} height={height} sky={height * 0.62} /> : null}
        {width && things.length > 1 && !crowd && !low
          ? [SPACE.medium, width - THING - SPACE.medium].map((x, i) => (
              <Thing key={x} id={things[(place + i) % things.length]!} size={THING} x={x} y={height - THING - 38} />
            ))
          : null}
        {match ? (
          <View style={[styles.guests, crowd && styles.crowd]} testID="guests">
            {width
              ? guests.map((species, i) => (
                  <Portrait key={`${species.id} ${i}`} species={species} size={guest} look={look} />
                ))
              : null}
          </View>
        ) : (
          <View style={styles.kind} pointerEvents="none">
            <View style={[styles.shade, low && styles.lowShade]} />
            <View>
              <Icon name={`stage-${def.kind}`} size={low ? 68 : 104} />
            </View>
          </View>
        )}
      </View>
      <View style={styles.back}>
        <IconButton
          icon="sign-close"
          label={t('common.button.close')}
          onPress={onlyOn('stage', nav.back)}
          feeling="back"
          testID="back"
        />
      </View>
      {story ? (
        <View style={styles.story}>
          <IconButton
            icon="story"
            label={t('saga.step.story')}
            {...(untold ? { badge: true as const } : {})}
            onPress={onlyOn('stage', () => nav.push('story', { beats: story.beats, stage: def.id }))}
            testID="hear"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // the white edge of a photograph
  paper: {
    padding: 7,
    borderRadius: ROUND.medium + 5,
    backgroundColor: '#fffefb',
    borderWidth: 1,
    borderColor: colours.paperEdge,
    boxShadow: SHADOW.toy,
  },
  print: { flex: 1, borderRadius: ROUND.medium, overflow: 'hidden', backgroundColor: '#dce8f5' },
  kind: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: SPACE.small },
  crowd: { paddingBottom: 14 },
  shade: {
    position: 'absolute',
    bottom: 20,
    width: 96,
    height: 16,
    borderRadius: 40,
    backgroundColor: 'rgba(60,32,14,0.22)',
  },
  lowShade: { bottom: 14, width: 70, height: 13 },
  guests: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    paddingBottom: 26,
  },
  back: { position: 'absolute', left: 3, top: 3 },
  story: { position: 'absolute', right: 3, top: 3 },
});
