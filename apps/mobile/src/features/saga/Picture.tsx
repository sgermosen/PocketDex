import type { RealmDef, StageDef, StageProgress, StoryBeat } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { StoryRef } from '../../state/stories.ts';
import { markerOf } from '../../state/stories.ts';
import { colours, Icon, IconButton, Portrait, ROUND, SHADOW, SPACE, Tag, useText } from '../../ui/index.ts';
import { Landscape } from './Landscape.tsx';
import { wonMatch } from './next-step.ts';

/** The story of a stage that fits now: how it begins, or what happened when it is over. null = none is told. */
export function storyOn(def: StageDef, cleared: boolean): { beats: StoryRef['beats']; first: StoryBeat } | null {
  for (const beats of cleared ? (['outro', 'intro'] as const) : (['intro'] as const)) {
    const first = def[beats]?.[0];
    if (first) return { beats, first };
  }
  return null;
}

export interface PictureProps {
  realm: RealmDef;
  def: StageDef;
  progress: StageProgress;
}

/** The front of the postcard: a piece of the globe, and in it what this stage is about. For a Cheer-Off its guests. */
export function Picture({ realm, def, progress }: PictureProps) {
  const t = useText();
  const { height: window } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const story = useMemo(() => storyOn(def, progress.cleared), [def, progress.cleared]);
  const untold = story !== null && markerOf({ beats: story.beats, stage: def.id }, player, content) !== null;

  const { match } = def;
  const low = window < 640;
  const height = match ? (low ? 172 : 204) : low ? 136 : 164;
  // a tired guest has its colours back
  const look = wonMatch(def, progress) ? 'friend' : 'misted';
  const guests = (match?.foes ?? []).flatMap(({ speciesId }) => content.speciesById.get(speciesId) ?? []);
  const guest = Math.min(low ? 80 : 96, (width - SPACE.normal * 2) / Math.max(1, guests.length) - 4);
  return (
    <View style={[styles.paper, { height }]}>
      <View style={styles.print} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        {width ? <Landscape theme={realm.theme} width={width} height={height} sky={height * 0.62} /> : null}
        {match ? (
          <View style={styles.guests} testID="guests">
            {width
              ? guests.map((species, i) => (
                  <Portrait key={`${species.id} ${i}`} species={species} size={guest} look={look} />
                ))
              : null}
          </View>
        ) : (
          <View style={styles.kind} pointerEvents="none">
            <View style={styles.shade} />
            <Icon name={`stage-${def.kind}`} size={low ? 84 : 104} />
          </View>
        )}
        {match ? (
          <View style={styles.name}>
            <Tag icon="stage-match" label={match.name} />
          </View>
        ) : null}
      </View>
      <View style={styles.back}>
        <IconButton
          icon="sign-close"
          label={t('common.button.close')}
          onPress={nav.back}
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
            onPress={() => nav.push('story', { beats: story.beats, stage: def.id })}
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
  shade: {
    position: 'absolute',
    bottom: 20,
    width: 96,
    height: 16,
    borderRadius: 40,
    backgroundColor: 'rgba(60,32,14,0.22)',
  },
  guests: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    paddingBottom: 50,
  },
  name: { position: 'absolute', top: SPACE.medium, left: 64, right: 64, alignItems: 'center' },
  back: { position: 'absolute', left: 3, top: 3 },
  story: { position: 'absolute', right: 3, top: 3 },
});
