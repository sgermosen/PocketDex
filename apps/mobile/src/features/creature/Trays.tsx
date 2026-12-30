/** The four sheets of a friend: what a Glow-Up needs, more about it, its name, and who sits down when the team is full. */
import type { Creature, Species } from '@game/core';
import { cleanPetName } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav, useInFront } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  ask,
  Button,
  colours,
  feel,
  Heard,
  Icon,
  IconButton,
  iconOr,
  Page,
  Portrait,
  ProgressRibbon,
  ROUND,
  Row,
  Rows,
  realmColours,
  SHADOW,
  SPACE,
  say,
  ThemeProvider,
  TOUCH,
  Toggle,
  toast,
  toSay,
  useSaid,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { GlowStep } from './care.ts';
import { glowSteps, letGo, teamInstead } from './care.ts';
import { namesOf, surprise } from './names.ts';
import { useClock } from './use-clock.ts';

interface One {
  creature: Creature;
  species: Species;
  name: string;
}
/** The friend that this sheet is about. When it is gone (a trade has just been answered) the sheet goes as well. */
function useOne(uid: string): One | null {
  const creature = useGame((g) => g.player.creatures[uid]);
  const species = useGame((g) => (creature ? g.content.speciesById.get(creature.speciesId) : undefined));
  const last = useRef<One | null>(null);
  if (creature && species) last.current = { creature, species, name: creature.nickname ?? species.name };
  // not while it is on its way out: this "back" would close the screen below
  const inFront = useInFront();
  const gone = !creature && inFront;
  useEffect(() => {
    if (gone) nav.back();
  }, [gone]);
  return last.current;
}
const Coloured = ({ species, children }: { species: Species; children: React.ReactNode }) => {
  const realm = useMemo(
    () => realmColours({ accent: species.tint[0], sky: ['#4d5aa8', '#ffc58f'], ground: '#e9b98a' }),
    [species],
  );
  return <ThemeProvider realm={realm}>{children}</ThemeProvider>;
};

// ---------------------------------------------------------------- the Glow-Up

const STEP_ICONS: Record<Exclude<GlowStep['kind'], 'item'>, IconName> = {
  hearts: 'heart',
  thread: 'thread',
  day: 'sun',
  night: 'moon',
  together: 'thumbs',
  walked1km: 'steps',
};

/** Who it can become, and every single thing that this asks for: a picture, a tick or a ribbon, and one line how to get there. */
export function GlowTray({ params: { uid } }: { params: { uid: string } }) {
  const t = useText();
  const one = useOne(uid);
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const clock = useClock();
  if (!one) return null;
  const { creature, species, name } = one;
  const next = species.glowUp ? content.speciesById.get(species.glowUp.to) : undefined;
  const steps = glowSteps(player, creature, content, clock);
  if (!steps || !next)
    return (
      <Coloured species={species}>
        <Page title={t('common.word.glowUp')} icon="glow-up" onBack={nav.back} backSign="close" testID="glow-card">
          <Heard text={toSay(t('creature.right'), t('creature.glow.rightText'))}>
            <View style={styles.right}>
              <Portrait species={species} prismatic={creature.prismatic} size={148} />
              <Words kind="title" align="center">
                {t('creature.right')}
              </Words>
              <Words align="center" color="soft">
                {t('creature.glow.rightText')}
              </Words>
            </View>
          </Heard>
        </Page>
      </Coloured>
    );
  const met = (player.album[next.id]?.purified ?? 0) > 0;
  const ready = steps.every(({ ok }) => ok);
  /** Walking side by side only counts for a buddy. */
  const alone = player.buddy !== uid && steps.some(({ kind, ok }) => kind === 'walked1km' && !ok);
  return (
    <Coloured species={species}>
      <Page
        title={t('common.word.glowUp')}
        icon="glow-up"
        onBack={nav.back}
        backSign="close"
        testID="glow-card"
        footer={
          ready ? (
            <Button
              label={t('creature.glow.go')}
              icon="glow-up"
              size="big"
              wide
              colour={species.tint[1]}
              onPress={() => {
                nav.back();
                nav.push('glowUp', { uid });
              }}
              testID="glow-card-go"
            />
          ) : alone ? (
            <Button
              label={t('creature.buddy.make')}
              icon="buddy"
              wide
              onPress={() => {
                const result = useGame.getState().run({ type: 'creature.buddy', uid });
                if (result.ok) toast({ text: t('creature.buddy.on', { name }), icon: 'buddy', key: 'creature' });
              }}
              testID="glow-card-buddy"
            />
          ) : null
        }
      >
        <View style={styles.pair}>
          <View accessible accessibilityRole="image" accessibilityLabel={name}>
            <Portrait species={species} prismatic={creature.prismatic} size={92} />
          </View>
          <Icon name="sign-next" size={30} color={colours.inkSoft} />
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={met ? next.name : t('creature.glow.surprise')}
            style={styles.halo}
          >
            <Portrait species={next} look={met ? 'friend' : 'shape'} prismatic={creature.prismatic} size={116} />
          </View>
        </View>
        <Rows>
          {/* what is still missing stands first: a low phone shows only two of them */}
          {[...steps.filter(({ ok }) => !ok), ...steps.filter(({ ok }) => ok)].map((step, i) => (
            <Need key={step.kind} step={step} first={i === 0} />
          ))}
        </Rows>
      </Page>
    </Coloured>
  );
}

function Need({ step: { kind, have, need, ok, item }, first }: { step: GlowStep; first: boolean }) {
  const t = useText();
  const thing = useGame((g) => (item ? g.content.itemById.get(item) : undefined));
  const title =
    kind === 'item'
      ? (thing?.name ?? '')
      : kind === 'thread'
        ? t('common.count.thread', { count: need })
        : kind === 'hearts'
          ? t('creature.glow.step.hearts', { count: need })
          : kind === 'walked1km'
            ? t('creature.glow.step.walked1km', { distance: t.distance(need) })
            : t(`creature.glow.step.${kind}`);
  const how = t(`creature.glow.how.${kind}`);
  const aloud = toSay(title, how);
  // whoever cannot read hears the one thing that is missing, and every other line after a touch
  useSaid(first && !ok ? aloud : null);
  const icon = kind === 'item' ? iconOr(thing?.icon, 'gift') : STEP_ICONS[kind];
  const walked = kind === 'walked1km';
  const progress = t('common.progress', {
    have: walked ? t.distance(have) : t.number(have),
    need: walked ? t.distance(need) : t.number(need),
  });
  const counts = kind === 'hearts' || kind === 'thread' || kind === 'item';
  return (
    <View testID={`need-${kind}`}>
      <Heard text={aloud}>
        <Row
          icon={icon}
          title={title}
          text={how}
          end={
            ok ? (
              <View
                style={styles.tick}
                accessible
                accessibilityRole="image"
                accessibilityLabel={t('creature.glow.there')}
              >
                <Icon name="sign-check" size={20} color={colours.cream} />
              </View>
            ) : counts ? (
              <Words kind="number" lines={1}>
                {progress}
              </Words>
            ) : null
          }
        />
      </Heard>
      {walked && !ok ? (
        <View style={styles.way}>
          <ProgressRibbon value={have / need} label={progress} text={progress} />
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------- more

/** Everything that is needed once in a while. Sending somebody home stands at the very end, by itself, and quietly. */
export function MoreTray({ params: { uid } }: { params: { uid: string } }) {
  const t = useText();
  const one = useOne(uid);
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const run = useGame((g) => g.run);
  if (!one) return null;
  const { creature, species, name } = one;
  const { why, thread } = letGo(player, uid, content);

  async function sendHome(): Promise<void> {
    const sure = await ask({
      title: t('creature.more.ask', { name }),
      text: t('creature.more.askText', { name, count: thread }),
      picture: <Portrait species={species} prismatic={creature.prismatic} size={112} />,
      yes: { label: t('creature.more.home'), icon: 'home', kind: 'danger' },
      no: true,
    });
    if (!sure) return;
    // first the page goes, then the friend: nobody sees an empty podium
    nav.back();
    nav.back();
    const result = run({ type: 'creature.release', uids: [uid] });
    toast(
      result.ok
        ? { text: t('creature.more.gone', { name }), species, key: 'creature' }
        : { text: t('creature.more.stays.last'), species, key: 'creature' },
    );
  }
  /** Another page takes the place of this sheet: the way back leads to the friend. */
  const instead = (open: () => void) => () => {
    nav.back();
    open();
  };
  return (
    <Coloured species={species}>
      <Page title={t('creature.more.title', { name })} onBack={nav.back} backSign="close" testID="more-tray">
        <Rows>
          <Row
            icon="talk"
            title={t('creature.more.name')}
            text={name}
            onPress={() => nav.tray(NameTray, { uid }, { tall: true })}
            testID="more-name"
          />
          <Row
            icon="heart"
            title={t('creature.more.favourite')}
            text={t('creature.more.favouriteText')}
            end={
              <Toggle
                label={t('creature.more.favourite')}
                value={creature.favourite === true}
                onChange={(on) => void run({ type: 'creature.favourite', uid, on })}
                testID="more-favourite"
              />
            }
          />
          {nav.has('photo') ? (
            <Row
              icon="photo"
              title={t('creature.more.photo')}
              onPress={instead(() => nav.push('photo', { uids: [uid] }))}
              testID="more-photo"
            />
          ) : null}
          {nav.has('species') ? (
            <Row
              icon="tab-album"
              title={t('creature.more.page')}
              text={species.name}
              onPress={instead(() => nav.push('species', { id: species.id }))}
              testID="more-page"
            />
          ) : null}
        </Rows>
        <View style={styles.apart}>
          <Rows>
            <Row
              picture={
                // smaller than the others, but its words stand in line with theirs
                <View style={styles.quiet}>
                  <Icon name="home" size={32} />
                </View>
              }
              title={t('creature.more.home')}
              text={why ? t(`creature.more.stays.${why}`) : t('creature.more.homeText')}
              onPress={why ? undefined : () => void sendHome()}
              testID="more-home"
            />
          </Rows>
        </View>
      </Page>
    </Coloured>
  );
}

// ---------------------------------------------------------------- its name

/** Names to choose from. A touch says each of them aloud, so that whoever cannot read chooses by ear. */
export function NameTray({ params: { uid } }: { params: { uid: string } }) {
  const t = useText();
  const { language } = useTheme();
  const one = useOne(uid);
  const names = useMemo(() => namesOf(t('creature.names')), [t]);
  /** '' = the name of its kind. */
  const [chosen, setChosen] = useState(one?.creature.nickname ?? '');
  const quiet = useRef<(() => void) | null>(null);
  useEffect(() => () => quiet.current?.(), []);
  if (!one) return null;
  const { creature, species } = one;
  const called = (name: string): string => name || species.name;

  const choose = (name: string): void => {
    feel.tap();
    setChosen(name);
    quiet.current = say({ text: called(name), language });
  };
  function keep(): void {
    const result = useGame.getState().run({ type: 'creature.rename', uid, nickname: cleanPetName(chosen) ?? '' });
    if (result.ok) toast({ text: t('creature.naming.done', { name: called(chosen) }), species, key: 'creature' });
    nav.back();
  }
  // a name in the language that was on before is still its name
  const old = creature.nickname && !names.includes(creature.nickname) ? [creature.nickname] : [];
  return (
    <Coloured species={species}>
      <Page
        title={t('creature.naming.title')}
        onBack={nav.back}
        backSign="close"
        testID="name-tray"
        footer={
          <>
            <View style={styles.naming}>
              <View aria-hidden>
                <Portrait species={species} prismatic={creature.prismatic} size={64} />
              </View>
              <Words kind="title" lines={1} style={styles.called} accessibilityLiveRegion="polite" testID="called">
                {called(chosen)}
              </Words>
              <IconButton
                icon="dice"
                label={t('creature.naming.dice')}
                feeling={null}
                // not a rule of the game: any name is as good as the other
                onPress={() => choose(surprise(names, chosen, Math.random() * 1e6))}
                testID="dice"
              />
            </View>
            <Button
              label={t('creature.naming.keep')}
              icon="sign-check"
              size="big"
              wide
              feeling="success"
              onPress={keep}
              testID="keep-name"
            />
          </>
        }
      >
        <View style={styles.names} accessibilityRole="radiogroup" accessibilityLabel={t('creature.naming.title')}>
          {['', ...old, ...names].map((name) => (
            <NameChip key={name} name={called(name)} own={!name} on={name === chosen} onPress={() => choose(name)} />
          ))}
        </View>
      </Page>
    </Coloured>
  );
}

function NameChip({ name, own, on, onPress }: { name: string; own: boolean; on: boolean; onPress: () => void }) {
  const t = useText();
  const { accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={own ? `${name}. ${t('creature.naming.own')}` : name}
      aria-checked={on}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        on && { backgroundColor: accent.face, borderColor: accent.rim },
        pressed && styles.pressed,
      ]}
    >
      {own ? <Icon name="tab-album" size={26} /> : null}
      <Words kind="strong" lines={1} color={on ? accent.on : colours.ink}>
        {name}
      </Words>
    </Pressable>
  );
}

// ---------------------------------------------------------------- the team is full

/** Three sit on the bench of the Cheer-Off. Whoever is touched gets up, and the new one takes exactly this place. */
export function BreakTray({ params: { uid } }: { params: { uid: string } }) {
  const t = useText();
  const one = useOne(uid);
  const team = useGame((g) => g.player.team);
  const creatures = useGame((g) => g.player.creatures);
  const speciesById = useGame((g) => g.content.speciesById);
  const { width } = useWindowDimensions();
  const how = one ? t('creature.team.fullText', { name: one.name }) : '';
  useSaid(one ? toSay(t('creature.team.full'), how) : null);
  if (!one) return null;
  const { species, creature, name } = one;
  const size = Math.min(104, Math.floor((width - 2 * SPACE.normal - 2 * SPACE.small) / 3) - 2 * SPACE.small);
  function swap(leaves: string): void {
    const result = useGame.getState().run({ type: 'creature.team', uids: teamInstead(team, leaves, uid) });
    nav.back();
    if (result.ok) toast({ text: t('creature.team.on', { name }), icon: 'team', key: 'creature' });
  }
  return (
    <Coloured species={species}>
      <Page title={t('creature.team.full')} icon="team" onBack={nav.back} backSign="close" testID="break-tray">
        <Heard text={how}>
          <View style={styles.comes}>
            <Portrait species={species} prismatic={creature.prismatic} size={72} />
            <Words style={styles.called}>{how}</Words>
          </View>
        </Heard>
        <View style={styles.bench}>
          {team.map((member) => {
            const friend = creatures[member];
            const kind = friend && speciesById.get(friend.speciesId);
            if (!friend || !kind) return null;
            const called = friend.nickname ?? kind.name;
            return (
              <Pressable
                key={member}
                accessibilityRole="button"
                accessibilityLabel={t('creature.team.swap', { name: called })}
                onPress={() => {
                  feel.tap();
                  swap(member);
                }}
                style={({ pressed }) => [styles.seat, pressed && styles.pressed]}
                testID={`swap-${member}`}
              >
                <View aria-hidden>
                  <Portrait species={kind} prismatic={friend.prismatic} size={size} />
                </View>
                <Words kind="label" align="center" lines={1} style={{ maxWidth: size + SPACE.small }} aria-hidden>
                  {called}
                </Words>
              </Pressable>
            );
          })}
        </View>
      </Page>
    </Coloured>
  );
}

const styles = StyleSheet.create({
  right: { alignItems: 'center', gap: SPACE.medium, paddingVertical: SPACE.normal },
  pair: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.medium },
  halo: {
    borderRadius: 80,
    padding: SPACE.small,
    backgroundImage: 'radial-gradient(circle, rgba(255,214,120,0.9) 40%, rgba(255,214,120,0) 72%)',
  },
  tick: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.good,
  },
  way: { paddingHorizontal: SPACE.normal, paddingBottom: SPACE.medium },
  apart: { paddingTop: SPACE.normal },
  quiet: { width: 40, alignItems: 'center' },
  naming: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  called: { flex: 1 },
  names: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small, justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.tiny,
    minHeight: TOUCH,
    minWidth: 84,
    paddingHorizontal: SPACE.normal,
    borderRadius: ROUND.large,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  pressed: { transform: [{ scale: 0.95 }] },
  comes: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  bench: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.small },
  seat: {
    alignItems: 'center',
    gap: SPACE.tiny,
    padding: SPACE.small,
    borderRadius: ROUND.large,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
});
