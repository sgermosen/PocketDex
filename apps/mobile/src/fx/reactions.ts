/**
 * What the app does when something happens in the game: sounds, a tick in the hand, small notes, rewards that fly into the HUD.
 * One line per event, everything in one table. No rules in here: the event has already happened.
 *
 * Left out on purpose, because their screens time them to the picture: encounter.*, purified, slipped, glowup, match.result,
 * together, outing.ended.
 */
import type { GameContent, GameEvent, GameEventType, PlayerState } from '@game/core';
import type { Translator } from '@game/i18n';
import type { SoundId } from '@game/sound-factory/ids';
import type { Nav, ScreenId } from '../contracts/nav.ts';
import type { HapticsService } from '../contracts/services.ts';
import type { GameStore } from '../contracts/state.ts';
import type { IconName } from '../ui/icons/names.ts';
import { iconOr } from '../ui/icons/names.ts';
import type { Reward } from '../ui/shell/flights.ts';
import type { Toast } from '../ui/shell/toasts.ts';

export type Touch = Parameters<HapticsService['play']>[0];
export interface Reaction {
  sound?: SoundId;
  /** Quieter than usual, 0-1. */
  volume?: number;
  touch?: Touch;
  /** Notes of the same key replace each other. */
  note?: Toast;
  fly?: Reward[];
  fx?: 'confetti' | 'burst' | 'hearts';
}
export interface Scene {
  content: GameContent;
  player: PlayerState;
  t: Translator;
  /** What the person is looking at. A note about it would only repeat the picture. */
  screen: ScreenId;
  open: Nav['push'];
  /** To one of the five big places. */
  go: Nav['reset'];
}
/** Here the picture tells everything, second by second. What else has happened is told when they are over. */
export const UNDISTURBED: ReadonlySet<ScreenId> = new Set([
  'welcome',
  'handshake',
  'encounter',
  'campfire',
  'glowUp',
  'match',
  'coop',
  'story',
  'photo',
]);

type Table = { [T in GameEventType]?: (event: Extract<GameEvent, { type: T }>, scene: Scene) => Reaction | null };

/** The one who is meant, by the name that the family gave it. */
const nameOf = ({ player, content }: Scene, uid: string): string => {
  const one = player.creatures[uid];
  return one?.nickname ?? (one ? (content.speciesById.get(one.speciesId)?.name ?? '') : '');
};
const speciesOf = ({ player, content }: Scene, uid: string): Pick<Toast, 'species'> => {
  const species = content.speciesById.get(player.creatures[uid]?.speciesId ?? '');
  return species ? { species } : {};
};
const stageTitle = ({ content }: Scene, id: string): string => {
  for (const realm of content.realms) for (const stage of realm.stages) if (stage.id === id) return stage.title;
  return '';
};
const itemIcon = ({ content }: Scene, id: string): IconName => iconOr(content.itemById.get(id)?.icon ?? id, 'gift');

const unless = (scene: Scene, screen: ScreenId, note: Toast): Pick<Reaction, 'note'> =>
  scene.screen === screen ? {} : { note };

/** They were met without a network, and the server could not let them come home. One is named, several are counted. */
export function wentBackNote(
  { species, clock }: NonNullable<GameStore['wentBack']>,
  content: GameContent,
  t: Translator,
): Toast {
  const one = content.speciesById.get(species[0] ?? '');
  const text = t(clock ? 'shell.note.wentBackClock' : 'shell.note.wentBack', {
    count: species.length,
    name: one?.name ?? '',
  });
  return { text, key: 'went-back', ...(one ? { species: one } : {}) };
}

export const REACTIONS: Table = {
  // ---------------------------------------------------------------- walking
  'outing.started': () => ({ sound: 'lantern-gate', touch: 'success' }),
  'outing.dusk': (_, s) => ({
    sound: 'sunset-bell',
    volume: 0.5,
    touch: 'soft',
    note: { text: s.t('shell.note.dusk'), icon: 'sunset', key: 'sun' },
  }),
  'outing.sunset': () => ({ sound: 'sunset-bell', touch: 'soft' }),
  'walk.goal': (_, s) => ({
    sound: 'goal-reached',
    touch: 'success',
    note: { text: s.t('shell.note.walkGoal'), icon: 'steps', key: 'goal' },
  }),
  light: ({ amount, reason }) =>
    amount > 0
      ? {
          sound: 'light-gained',
          ...(reason === 'walk' ? { volume: 0.6 } : {}),
          touch: 'tick',
          fly: [{ icon: 'light', amount, to: 'light' }],
        }
      : null,
  'personal.spawn': ({ kind }) => (kind === 'stage' ? null : { sound: 'creature-near', touch: 'soft' }),
  'walkwell.spawn': () => ({ sound: 'well-near', touch: 'soft' }),
  well: () => ({ sound: 'well-gives', touch: 'light' }),
  'trail.found': () => ({ sound: 'creature-near', touch: 'soft' }),
  chime: (_, s) => ({
    sound: 'wind-chime',
    ...unless(s, 'bag', { text: s.t('shell.note.chime'), icon: 'wind-chime', key: 'chime' }),
  }),
  // it is the middle of the day then, and on the globe Wick says it himself
  sleepy: ({ reason }, s) =>
    reason === 'eclipse'
      ? unless(s, 'globe', { text: s.t('common.error.eclipse'), icon: 'eclipse-glasses', key: 'sun' })
      : { note: { text: s.t('shell.note.sleepy'), icon: 'moon', key: 'sun' } },

  // ---------------------------------------------------------------- goods
  wallet: ({ currency, amount }) => {
    if (amount <= 0) return null;
    return {
      sound: currency === 'buttons' ? 'buttons-in-jar' : 'thread-gained',
      touch: 'light',
      fly: [{ icon: currency, amount, to: currency }],
    };
  },
  item: ({ id, qty }, s) =>
    qty > 0 ? { sound: 'reward', touch: 'light', fly: [{ icon: itemIcon(s, id), amount: qty, to: 'bag' }] } : null,
  cosmetic: () => ({ sound: 'reward', touch: 'light', fly: [{ icon: 'slot-outfit', amount: 1, to: 'keeper' }] }),
  // a few buttons fall into the jar of the stall, and that is all
  bought: () => ({ sound: 'buttons-in-jar', touch: 'light' }),

  // ---------------------------------------------------------------- growing
  'level.up': ({ level }, s) => ({
    sound: 'level-up',
    touch: 'success',
    fx: 'burst',
    note: { text: s.t('shell.note.levelUp', { level }), icon: 'medal', key: 'level' },
  }),
  'charm.mastery': ({ element }, s) => ({
    sound: 'ui-success',
    touch: 'light',
    note: {
      text: s.t('shell.note.charm', { element: s.t(`common.element.${element}`) }),
      icon: `element-${element}`,
      key: `charm:${element}`,
    },
  }),
  'creature.level': ({ uid, level }, s) => ({
    touch: 'light',
    ...unless(s, 'creature', {
      text: s.t('shell.note.creatureLevel', { name: nameOf(s, uid), level }),
      key: `level:${uid}`,
      ...speciesOf(s, uid),
    }),
  }),

  // ---------------------------------------------------------------- friends
  fed: () => ({ sound: 'feed-munch', touch: 'soft' }),
  love: ({ uid, heartUp }, s) =>
    heartUp
      ? {
          sound: 'heart-up',
          touch: 'success',
          ...unless(s, 'creature', {
            text: s.t('shell.note.heart', { name: nameOf(s, uid) }),
            key: `heart:${uid}`,
            ...speciesOf(s, uid),
          }),
        }
      : null,
  'creature.joined': ({ creature }, s) => ({
    sound: 'new-page',
    touch: 'success',
    note: {
      text: s.t('shell.note.joined', { name: nameOf(s, creature.uid) }),
      key: `joined:${creature.uid}`,
      ...speciesOf(s, creature.uid),
    },
  }),
  'pot.planted': () => ({ sound: 'pot-plant', touch: 'light' }),
  'pot.ready': (_, s) => ({
    sound: 'pot-ready',
    touch: 'success',
    ...unless(s, 'garden', {
      text: s.t('shell.note.potReady'),
      icon: 'pot',
      key: 'pot',
      onPress: () => s.go('garden'),
    }),
  }),
  hatched: () => ({ sound: 'pot-hatch', touch: 'success' }),
  'trade.done': () => ({ sound: 'trade-done', touch: 'success' }),

  // ---------------------------------------------------------------- quests and journey
  'quest.done': ({ id }, s) => {
    const quest = s.content.questById.get(id);
    if (!quest) return null;
    // the jar of a family stands on the kitchen table, and there it glows by itself
    if (quest.tier === 'family')
      return {
        sound: 'goal-reached',
        touch: 'success',
        ...unless(s, 'family', {
          text: s.t('shell.note.questDone', { quest: quest.title }),
          icon: 'jar',
          key: `quest:${id}`,
          onPress: () => s.go('family'),
        }),
      };
    // the tasks of a festival hang on its poster, all others on the board
    const festival = s.content.events.find((event) => event.id === quest.eventId);
    const place = festival ? 'festival' : 'quests';
    return {
      sound: 'goal-reached',
      touch: 'success',
      ...unless(s, place, {
        text: s.t('shell.note.questDone', { quest: quest.title }),
        icon: festival ? iconOr(festival.theme.icon, 'quests') : 'quests',
        key: `quest:${id}`,
        onPress: () => s.open(place),
      }),
    };
  },
  'quest.claimed': () => ({ sound: 'reward', touch: 'success' }),
  'stage.star': ({ stage }, s) => ({
    sound: 'ui-success',
    touch: 'light',
    note: {
      text: s.t('shell.note.stageStar', { stage: stageTitle(s, stage) }),
      icon: 'star-button',
      key: `stage:${stage}`,
      onPress: () => s.open('stage', { id: stage }),
    },
  }),
  'stage.cleared': ({ stage }, s) => ({
    sound: 'goal-reached',
    touch: 'success',
    fx: 'confetti',
    note: {
      text: s.t('shell.note.stageDone', { stage: stageTitle(s, stage) }),
      icon: 'tab-saga',
      key: `stage:${stage}`,
      onPress: () => s.go('saga'),
    },
  }),
  'realm.cleared': () => ({ sound: 'level-up', touch: 'success', fx: 'confetti' }),
};

/** A long list of rewards must not become noise: the most important sounds win, in this order. */
const LOUDEST: SoundId[] = [
  'level-up',
  'goal-reached',
  'new-page',
  'pot-hatch',
  'pot-ready',
  'lantern-gate',
  'sunset-bell',
  'heart-up',
  'trade-done',
  'well-gives',
  'reward',
  'buttons-in-jar',
  'thread-gained',
  'light-gained',
];
const rank = (id: SoundId): number => {
  const at = LOUDEST.indexOf(id);
  return at < 0 ? LOUDEST.length : at;
};
const TOUCHES: Touch[] = ['success', 'warning', 'medium', 'light', 'soft', 'tick'];

export interface Answer {
  /** At most two, the most important one first. */
  sounds: Array<{ id: SoundId; volume: number }>;
  touch: Touch | null;
  notes: Toast[];
  fly: Reward[];
  fx: Reaction['fx'] | null;
}

/** All events of one moment become one answer. */
export function answerTo(events: readonly GameEvent[], scene: Scene): Answer {
  const all = events.flatMap((event) => {
    const react = REACTIONS[event.type] as ((event: GameEvent, scene: Scene) => Reaction | null) | undefined;
    const reaction = react?.(event, scene);
    return reaction ? [reaction] : [];
  });
  const sounds = new Map<SoundId, number>();
  for (const { sound, volume = 1 } of all) if (sound) sounds.set(sound, Math.max(volume, sounds.get(sound) ?? 0));
  // praise is for whoever has walked or understood something, never for spending: first line of docs/ENGAGEMENT.md
  if (events.some(({ type }) => type === 'bought')) sounds.delete('reward');
  const touches = all.flatMap(({ touch }) => (touch ? [touch] : []));
  return {
    sounds: [...sounds]
      .map(([id, volume]) => ({ id, volume }))
      .sort((a, b) => rank(a.id) - rank(b.id))
      .slice(0, 2),
    touch: TOUCHES.find((one) => touches.includes(one)) ?? null,
    notes: all.flatMap(({ note }) => (note ? [note] : [])),
    fly: all.flatMap(({ fly }) => fly ?? []),
    fx: all.find(({ fx }) => fx === 'confetti')?.fx ?? all.find(({ fx }) => fx)?.fx ?? null,
  };
}
