/** The cards at the campfire: how far, whom, what to talk about, a story when one was earned, thank you. */
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { playFx } from '../../fx/index.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { StoryRef } from '../../state/stories.ts';
import { markerOf, storyOf } from '../../state/stories.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  Countless,
  Icon,
  Portrait,
  Scroller,
  SoftEdges,
  SPACE,
  Speaker,
  Tag,
  useEdges,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Met } from './friends.ts';
import { metOn } from './friends.ts';
import { longAs, MOST } from './long-as.ts';
import type { Recap } from './use-recap.ts';

/** More of them would only be a pattern. */
const FACES = 6;
const QUESTIONS = ['funny', 'window', 'smell', 'sound', 'name', 'far', 'smile'] as const;

/** Scrolls when large letters need more room than there is. The story has no title up here: it stands beside whoever tells it. */
function RecapCard({ icon, title, children }: { icon?: IconName; title?: string; children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  const { above, below, scrolls } = useEdges();
  return (
    <Card style={[styles.card, { minHeight: Math.min(252, height * 0.31) }]} testID="campfire-card">
      <View style={styles.window}>
        <Scroller contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} {...scrolls}>
          {icon && title ? (
            <View style={styles.title}>
              <Icon name={icon} size={34} />
              <Words kind="heading" style={styles.about}>
                {title}
              </Words>
            </View>
          ) : null}
          <View style={styles.body}>{children}</View>
        </Scroller>
        <SoftEdges above={above} below={below} />
      </View>
    </Card>
  );
}

/** A number that is different for every walk and stays the same for this one. */
const minuteOf = (recap: Recap | null): number => Math.floor((recap?.outing.startedAt ?? 0) / 60_000);

/** Everybody who was found today. They stay on the cards, whatever happens to them afterwards. */
function useMet(recap: Recap | null): Met[] {
  return useMemo(() => {
    const { player, content } = useGame.getState();
    return recap ? metOn(recap.outing, player.creatures, content) : [];
  }, [recap]);
}

export function StepsCard({ recap }: { recap: Recap | null }) {
  const t = useText();
  const metres = recap?.outing.meters ?? 0;
  const like = longAs(metres, minuteOf(recap));
  // as many as the sentence says, or only one of them
  const drawn = like && like.count <= MOST ? like.count : 1;
  return (
    <RecapCard icon="steps" title={t('outing.campfire.steps.title')}>
      <Countless kind="display" value={Math.round(metres)} format={t.distance} time={1_400} color="accent" />
      {like ? (
        <>
          <View style={styles.row} aria-hidden>
            {Array.from({ length: drawn }, (_, i) => (
              <Icon key={i} name={`length-${like.of}`} size={drawn > 5 ? 30 : 52} />
            ))}
          </View>
          <Words kind="strong" align="center">
            {t(`outing.campfire.steps.${like.of}`, { count: like.count })}
          </Words>
        </>
      ) : (
        <Words kind="strong" align="center">
          {t('outing.campfire.steps.little')}
        </Words>
      )}
    </RecapCard>
  );
}

export function FriendsCard({ recap }: { recap: Recap | null }) {
  const t = useText();
  const met = useMet(recap);
  const pages = recap?.outing.newPages ?? 0;
  return (
    <RecapCard icon="friends" title={t('outing.campfire.friends.title')}>
      {met.length ? (
        <View style={styles.faces}>
          {met.slice(0, FACES).map(({ species, prismatic }) => (
            <Portrait
              key={species.id}
              species={species}
              size={met.length > 3 ? 64 : 84}
              named={met.length <= 3}
              prismatic={prismatic}
            />
          ))}
        </View>
      ) : (
        <>
          <Icon name="cloud" size={84} />
          <Words kind="strong" align="center">
            {t('outing.campfire.friends.none')}
          </Words>
        </>
      )}
      {pages ? (
        <View>
          <Tag icon="tab-album" label={t('common.count.pages', { count: pages })} />
        </View>
      ) : null}
    </RecapCard>
  );
}

export function TalkCard({ recap }: { recap: Recap | null }) {
  const t = useText();
  const met = useMet(recap);
  const [talked, setTalked] = useState(false);
  // the question of a friend from today that was not answered yet. The album is read only once, so that the friend stays after the answer
  const friend = useMemo(() => {
    const { album } = useGame.getState().player;
    return met.find(({ species: { id } }) => album[id]?.purified && !album[id].talked);
  }, [met]);
  const general = QUESTIONS[minuteOf(recap) % QUESTIONS.length]!;

  const done = (): void => {
    if (!friend) return;
    setTalked(true);
    playFx('hearts');
    services.audio.play('heart-up');
    services.haptics.play('success');
    // already answered on another phone of the family: the talk was good all the same
    useGame.getState().run({ type: 'talk', speciesId: friend.species.id });
  };
  return (
    <RecapCard
      icon="talk"
      // who has walked alone takes the question home
      title={t(recap && !recap.outing.together ? 'outing.campfire.talk.atHome' : 'outing.campfire.talk.title')}
    >
      {friend ? <Portrait species={friend.species} size={72} prismatic={friend.prismatic} /> : null}
      <Words kind="story" align="center">
        {talked && friend
          ? t('outing.campfire.talk.after', { name: friend.species.name })
          : (friend?.species.askTogether ?? t(`outing.campfire.ask.${general}`))}
      </Words>
      {friend && !talked ? (
        <Button
          label={t('outing.campfire.talk.done')}
          icon="emote-hug"
          kind="secondary"
          lines={1}
          feeling={null}
          onPress={done}
          testID="campfire-talked"
        />
      ) : null}
    </RecapCard>
  );
}

/** What happened in the globe. More than half of these stories are a single bubble; a longer one goes on with a touch. */
export function StoryCard({ story, inFront }: { story: StoryRef; inFront: boolean }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const beats = storyOf(story, content);
  const whole = beats?.length === 1;
  useEffect(() => {
    // a longer one is remembered when somebody wants to hear the rest
    if (!inFront || !whole) return;
    const { player, content: all, run } = useGame.getState();
    const marker = markerOf(story, player, all);
    if (marker) run(marker);
  }, [inFront, whole, story]);

  const first = beats?.[0];
  if (!first) return null;
  return (
    <RecapCard>
      <Speaker
        title={<Words kind="heading">{t('outing.campfire.story.title')}</Words>}
        who={first.speaker}
        {...(first.face ? { face: first.face } : {})}
        species={content.speciesById.get(first.speaker)}
        text={first.text}
        silent={!inFront}
      />
      {whole ? null : (
        <Button
          label={t('outing.campfire.story.more')}
          icon="story"
          kind="secondary"
          lines={1}
          onPress={() => nav.push('story', story)}
          testID="campfire-story"
        />
      )}
    </RecapCard>
  );
}

export function ThanksCard({ recap }: { recap: Recap | null }) {
  const t = useText();
  const outings = useGame((g) => g.player.trail.outings);
  const buttons = (recap?.grants ?? []).reduce((sum, grant) => sum + (grant.type === 'buttons' ? grant.amount : 0), 0);
  return (
    <RecapCard icon="heart" title={t('outing.campfire.thanks.title')}>
      <Icon name={recap?.outing.together ? 'hand-in-hand' : 'emote-thanks'} size={84} />
      <Words kind="strong" align="center">
        {t(recap?.outing.together ? 'outing.campfire.thanks.together' : 'outing.campfire.thanks.alone')}
      </Words>
      {buttons ? (
        <View>
          <Tag icon="buttons" label={t('common.count.buttons', { count: buttons })} />
        </View>
      ) : null}
      {buttons && outings ? (
        <Words kind="label" color="soft" align="center">
          {t('outing.campfire.thanks.trail', { count: outings })}
        </Words>
      ) : null}
    </RecapCard>
  );
}

/** Just inside of the sewn edge. */
const SEAM = 9;

const styles = StyleSheet.create({
  card: { flexShrink: 1, padding: SEAM },
  window: { flexGrow: 1, flexShrink: 1 },
  content: {
    flexGrow: 1,
    gap: SPACE.small,
    paddingHorizontal: SPACE.normal - SEAM,
    paddingVertical: SPACE.medium - SEAM,
  },
  title: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  // without it a phone never takes a second line, and the picture is pushed out of the card
  about: { flexShrink: 1 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 300 },
  faces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.medium },
});
