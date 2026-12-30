import type { ElementId, Species } from '@game/core';
import { SOFT_SPOTS } from '@game/core';
import { useMemo, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { playFx } from '../../fx/index.ts';
import { nav, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  colours,
  ElementBadge,
  EmptyState,
  GrownUpLine,
  Icon,
  iconOr,
  MOOD_COLOURS,
  mix,
  Page,
  Portrait,
  RarityButton,
  RibbonShape,
  ROUND,
  Row,
  Rows,
  readableUnder,
  realmColours,
  SHADOW,
  SPACE,
  Tag,
  ThemeProvider,
  Toggle,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Look } from './book.ts';
import { lookOf } from './book.ts';
import type { Clue } from './clues.ts';
import { clueOf, homeOf, tellClue } from './clues.ts';
import { Family } from './Family.tsx';
import { Living } from './Living.tsx';
import { ReadAloud } from './ReadAloud.tsx';

/** From this width on the sticker stands beside its story. */
const WIDE = 520;
/** Four words do not fit beside each other. */
const NARROW = 360;

/** The page of one Brumigo: the little moment it was born from, and something to talk about. Its family opens in the same sheet. */
export function SpeciesScreen({ params }: { params: Screens['species'] }) {
  const t = useText();
  const [id, setId] = useState(params.id);
  const species = useGame((g) => g.content.speciesById.get(id));
  const look = useGame((g) => lookOf(g.player, id));
  useMusic('album');
  const theme = useMemo(
    () =>
      realmColours({
        accent: look === 'friend' && species ? species.tint[0] : MIST,
        sky: ['#4d5aa8', '#ffc58f'],
        ground: '#e9b98a',
      }),
    [species, look],
  );
  if (!species)
    return (
      <Page title={t('shell.tabs.album')} onBack={nav.back} backSign="close" testID="species">
        <EmptyState
          icon="tab-album"
          title={t('album.unknown.title')}
          text={t('album.unknown.text')}
          action={{ label: t('album.unknown.back'), icon: 'sign-back', onPress: nav.back }}
        />
      </Page>
    );
  const Body = look === 'friend' ? Friend : Stranger;
  return (
    <ThemeProvider realm={theme}>
      {/* another member of the family is another page: it begins at its top */}
      <Page
        key={id}
        title={look === 'friend' ? species.name : t('album.species.who')}
        onBack={nav.back}
        backSign="close"
        testID="species"
      >
        <Body species={species} look={look} onOpen={setId} />
      </Page>
    </ThemeProvider>
  );
}
/** Silver-blue, like every picture of somebody in the Mist. */
const MIST = '#6f8fc4';

interface BodyProps {
  species: Species;
  look: Look;
  onOpen: (id: string) => void;
}

/** Phone: one below the other. From 520 points on: the picture on the left, the words on the right. */
function Spread({ picture, children }: { picture: React.ReactNode; children: React.ReactNode }) {
  const wide = useWindowDimensions().width >= WIDE;
  return (
    <View style={wide ? styles.spread : styles.column}>
      <View style={wide ? styles.left : styles.column}>{picture}</View>
      <View style={wide ? styles.right : styles.column}>{children}</View>
    </View>
  );
}

/** The sticker on a round piece of felt in its own colour. */
function Hero({ species, colour, children }: { species: Species; colour: string; children: React.ReactNode }) {
  const t = useText();
  return (
    <View style={styles.hero}>
      <View
        style={[
          styles.felt,
          {
            borderColor: mix(colour, colours.paper, 0.4),
            backgroundImage: `radial-gradient(circle at 50% 50%, ${colours.paperLight} 30%, ${mix(colour, colours.paper, 0.52)} 100%)`,
          },
        ]}
      />
      {children}
      <View style={styles.number}>
        <Tag label={t('album.species.number', { number: species.no })} colour={colour} />
      </View>
    </View>
  );
}

function Friend({ species, look, onOpen }: BodyProps) {
  const t = useText();
  const entry = useGame((g) => g.player.album[species.id]);
  const realms = useGame((g) => g.player.realms);
  const content = useGame((g) => g.content);
  const treat = content.itemById.get(species.treat);
  const { width, fontScale } = useWindowDimensions();
  /** Beside its sign, a long word in the largest letters would break in the middle. */
  const below = width < NARROW && fontScale > 1.2;
  const pairs = width < NARROW || width >= WIDE || fontScale > 1.2;
  const mark = [styles.mark, { width: pairs ? '50%' : '25%' } as const];
  const [shimmer, setShimmer] = useState(false);
  const home = homeOf(species, { realms }, content);
  const [first, second] = SOFT_SPOTS[species.element];
  const { element, rarity, seal, mood, softSpot } = species;

  return (
    <Spread
      picture={
        <>
          <Hero species={species} colour={species.tint[0]}>
            <Portrait species={species} size={170} prismatic={shimmer} />
          </Hero>
          <View style={styles.marks}>
            <ElementBadge element={element} label={t(`common.element.${element}`)} named size={46} style={mark} />
            <RarityButton rarity={rarity} label={t(`common.rarity.${rarity}`)} named size={46} style={mark} />
            <RibbonShape seal={seal} label={t(`common.ribbon.${seal}`)} named size={46} style={mark} />
            <Feeling mood={mood} style={mark} />
          </View>
          {entry?.prismatic ? <Shimmer on={shimmer} onChange={setShimmer} beside={width >= WIDE} /> : null}
        </>
      }
    >
      <Card style={styles.moment}>
        <Words kind="story" align="center">
          {species.moment}
        </Words>
        <View style={styles.listen}>
          <ReadAloud text={species.moment} />
        </View>
      </Card>
      <View style={styles.story}>
        <Then species={species} look="misted" title={t('album.species.before')} text={species.mischief} />
        <Then species={species} look={look} title={t('album.species.today')} text={species.gift} />
      </View>
      <View style={styles.group} testID="soft-spots">
        <Words kind="strong" align="center">
          {t('album.species.softSpots')}
        </Words>
        {softSpot ? <OwnSpot species={species} {...softSpot} below={below} /> : null}
        <View style={below ? styles.group : styles.spots}>
          <SoftSpot style={!below && styles.half} needs={first.needs} text={t(`common.because.${element}.first`)} />
          <SoftSpot style={!below && styles.half} needs={second.needs} text={t(`common.because.${element}.second`)} />
        </View>
      </View>
      <Rows>
        {treat ? <Row icon={iconOr(treat.icon, 'treats')} title={treat.name} text={t('album.species.treat')} /> : null}
        <Row icon={pictureOf(home, species)} title={t('album.species.home')} text={tellClue(home, t)} />
      </Rows>
      <Family species={species} onOpen={onOpen} />
      <Living species={species} />
      <Talk species={species} talked={entry?.talked ?? false} />
    </Spread>
  );
}

/** The switch for the shimmering colours. Beside the story its column is narrow: there the words stand below. */
function Shimmer({ on, onChange, beside }: { on: boolean; onChange: (on: boolean) => void; beside: boolean }) {
  const t = useText();
  const words = t('album.species.shimmer');
  const toggle = <Toggle value={on} onChange={onChange} label={words} />;
  if (!beside)
    return (
      <Rows>
        <Row icon="spark" title={words} end={toggle} />
      </Rows>
    );
  return (
    <View style={styles.shimmer}>
      <View style={styles.switch}>
        <Icon name="spark" size={36} />
        {toggle}
      </View>
      <Words kind="label" align="center">
        {words}
      </Words>
    </View>
  );
}

/** Somebody in the Mist shows its feeling and what it is up to. Whom nobody has met shows its element. Both have a clue, and a surprise left. */
function Stranger({ species, look, onOpen }: BodyProps) {
  const t = useText();
  const album = useGame((g) => g.player.album);
  const realms = useGame((g) => g.player.realms);
  const content = useGame((g) => g.content);
  const clue = clueOf(species, { album, realms }, content);
  const misted = look === 'misted';
  const words = tellClue(clue, t);
  return (
    <Spread
      picture={
        <>
          <Hero species={species} colour={MIST}>
            <View aria-hidden>
              <Portrait species={species} size={150} look={look} />
            </View>
          </Hero>
          <View style={styles.marks}>
            {misted ? (
              <Feeling mood={species.mood} />
            ) : (
              <ElementBadge
                element={species.element}
                label={t(`common.element.${species.element}`)}
                named
                size={56}
                style={styles.mark}
              />
            )}
          </View>
        </>
      }
    >
      {misted ? (
        <Card style={styles.moment}>
          <Words kind="story" align="center">
            {species.mischief}
          </Words>
        </Card>
      ) : null}
      <Card look="felt" style={styles.clue}>
        <Icon name={pictureOf(clue, species)} size={52} />
        <View style={styles.words}>
          <Words kind="heading">{t('album.species.clue')}</Words>
          <Words kind="body">{words}</Words>
        </View>
        <ReadAloud text={misted ? `${species.mischief} ${words}` : words} />
      </Card>
      {misted ? null : <Family species={species} onOpen={onOpen} />}
    </Spread>
  );
}

const Feeling = ({ mood, style = styles.mark }: Pick<Species, 'mood'> & { style?: StyleProp<ViewStyle> }) => {
  const t = useText();
  const label = t(`common.mood.${mood}`);
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={[styles.face, { backgroundColor: mix(MOOD_COLOURS[mood], colours.paperLight, 0.7) }]}>
        <Icon name={`mood-${mood}`} size={42} />
      </View>
      <Words kind="label" align="center" lines={1}>
        {label}
      </Words>
    </View>
  );
};

function SoftSpot({ needs, text, style }: { needs: ElementId; text: string; style: StyleProp<ViewStyle> }) {
  const t = useText();
  const element = t(`common.element.${needs}`);
  return (
    <View style={[styles.spot, style]} accessible accessibilityLabel={`${element}. ${text}`}>
      <Icon name={`element-${needs}`} size={60} />
      <Words kind="strong" align="center">
        {element}
      </Words>
      <Words kind="label" color="soft" align="center">
        {text}
      </Words>
    </View>
  );
}

/** A white creature has a card that ends somewhere, too. */
const edgeOf = (tint: string): string => readableUnder(mix(tint, colours.paperLight, 0.35), colours.paperLight, 1.6);

/** The one that nobody else has for this reason. It comes before the two that everybody with its element shares. */
function OwnSpot({
  species,
  needs,
  because,
  below,
}: {
  species: Species;
  needs: ElementId;
  because: string;
  /** The words stand below the sign and not beside it. */
  below: boolean;
}) {
  const t = useText();
  const align = below ? 'center' : 'left';
  return (
    <View
      style={[styles.own, below && styles.below, { borderColor: edgeOf(species.tint[0]) }]}
      accessible
      accessibilityLabel={`${t(`common.element.${needs}`)}. ${because} ${t('album.species.ownSpot', { name: species.name })}.`}
      testID="own-spot"
    >
      <Icon name={`element-${needs}`} size={68} />
      <View style={below ? styles.beneath : styles.words}>
        <Words kind="strong" align={align}>
          {t(`common.element.${needs}`)}
        </Words>
        <Words kind="body" align={align}>
          {because}
        </Words>
        <View style={styles.only}>
          <Icon name="heart" size={20} />
          <Words kind="label" color="soft" style={below ? styles.whose : styles.words}>
            {t('album.species.ownSpot', { name: species.name })}
          </Words>
        </View>
      </View>
    </View>
  );
}

/** What it did, and what it does now: the same place in the picture book twice. */
function Then({ species, look, title, text }: { species: Species; look: Look; title: string; text: string }) {
  return (
    <View style={styles.line}>
      <View aria-hidden>
        <Portrait species={species} look={look} size={64} />
      </View>
      <View style={styles.words}>
        <Words kind="number" color={look === 'friend' ? 'accent' : MIST_INK}>
          {title}
        </Words>
        <Words kind="body">{text}</Words>
      </View>
    </View>
  );
}
const MIST_INK = '#44608f';

function Talk({ species, talked }: { species: Species; talked: boolean }) {
  const t = useText();
  const done = (): void => {
    const result = useGame.getState().run({ type: 'talk', speciesId: species.id });
    // already answered on another phone of the family: the talk was good all the same
    if (!result.ok && result.error !== 'alreadyClaimed') return;
    playFx('hearts');
    services.audio.play('heart-up');
    services.haptics.play('success');
  };
  return (
    <Card look="felt" style={styles.talk}>
      <GrownUpLine text={t('album.species.talk')} />
      <Words kind="story" align="center">
        {species.askTogether}
      </Words>
      {talked ? (
        <View style={styles.after} testID="talked">
          <Icon name="heart" size={28} />
          <Words kind="strong">{t('album.species.after')}</Words>
        </View>
      ) : (
        <Button
          label={t('album.species.talked')}
          icon="emote-hug"
          kind="secondary"
          feeling={null}
          onPress={done}
          testID="talk"
        />
      )}
    </Card>
  );
}

const RING_PICTURES = { 0: 'home', 1: 'sprout', 2: 'globe' } as const satisfies Record<number, IconName>;
function pictureOf(clue: Clue, { eventId }: Species): IconName {
  const festival = eventId ? useGame.getState().content.eventById.get(eventId)?.theme.icon : undefined;
  switch (clue.key) {
    case 'place':
      return clue.daypart === 'night' ? 'moon' : clue.daypart === 'dusk' ? 'sunset' : RING_PICTURES[clue.ring];
    case 'guardian':
      return 'stage-guardian';
    case 'legend':
      return 'crown';
    case 'grows':
      return 'glow-up';
    case 'present':
      return 'gift';
    default:
      return iconOr(festival, 'star');
  }
}

const styles = StyleSheet.create({
  spread: { flexDirection: 'row', gap: SPACE.large, alignItems: 'flex-start' },
  left: { width: 208, gap: SPACE.normal },
  right: { flex: 1, gap: SPACE.normal },
  column: { gap: SPACE.normal },
  hero: { alignItems: 'center', justifyContent: 'center', paddingVertical: SPACE.normal },
  felt: {
    position: 'absolute',
    top: SPACE.large,
    bottom: SPACE.large,
    left: 0,
    right: 0,
    borderRadius: ROUND.huge,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  number: { position: 'absolute', left: SPACE.small, top: SPACE.huge },
  marks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: SPACE.medium },
  // four in a row, or two and two: never three and one
  mark: { minWidth: 82, alignItems: 'center', gap: 2 },
  face: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  shimmer: { alignItems: 'center', gap: SPACE.tiny },
  switch: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  moment: { gap: SPACE.small, paddingVertical: SPACE.large - 4 },
  listen: { alignItems: 'center' },
  story: { gap: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1 },
  group: { gap: SPACE.small },
  spots: { flexDirection: 'row', gap: SPACE.medium },
  half: { flex: 1 },
  spot: {
    alignItems: 'center',
    gap: SPACE.tiny,
    paddingVertical: SPACE.medium,
    paddingHorizontal: SPACE.small,
    borderRadius: ROUND.large,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  own: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    padding: SPACE.medium,
    borderRadius: ROUND.large,
    borderWidth: 3,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  below: { flexDirection: 'column' },
  // on a phone it would be as wide as its sign and its words together, and that is more than there is
  beneath: { alignSelf: 'stretch' },
  whose: { flexShrink: 1 },
  only: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.tiny,
    marginTop: SPACE.tiny,
  },
  clue: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  talk: { alignItems: 'center', gap: SPACE.medium },
  after: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, minHeight: 56 },
});
