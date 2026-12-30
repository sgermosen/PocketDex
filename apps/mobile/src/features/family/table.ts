/** Who sits where at the kitchen table, and what lies in the jar. Nothing here knows React. */
import type { AvatarLook, FamilyInfo, GameContent, MemberInfo, PlayerState, QuestDef, QuestState } from '@game/core';
import { targetOf } from '@game/core';
import type { SessionStore } from '../../contracts/state.ts';

/** away = the server does not know this phone any more, paused = by the support team, loading = signed in, but nobody has told us yet who belongs to it. */
export type TableState = 'guest' | 'away' | 'paused' | 'loading' | 'family';

export function tableState({
  status,
  problem,
  family,
}: Pick<SessionStore, 'status' | 'problem' | 'family'>): TableState {
  if (status === 'guest') return 'guest';
  if (problem === 'expired') return 'away';
  if (problem === 'suspended') return 'paused';
  return family ? 'family' : 'loading';
}

/** So high is a phone on which the table and a long card below it do not fit. */
export const LOWEST = 640;

// ---------------------------------------------------------------- people

/** A name and a face. Nothing else about a person is shown here, so nothing else comes along. */
export interface Sitting {
  id: string;
  /** As it is stored: show it with t.nickname. null = that is me. */
  nickname: string | null;
  avatar: AvatarLook;
}

/** Me first, then the grown-ups, then the children, each of them as the server lists them. */
export function sittingAt(family: FamilyInfo | null, playerId: string | null, avatar: AvatarLook): Sitting[] {
  const others = (family?.members ?? []).filter((one) => one.playerId !== playerId);
  const of = (role: MemberInfo['role']): Sitting[] =>
    others
      .filter((one) => one.role === role)
      .map(({ playerId: id, nickname, avatar: look }) => ({ id, nickname, avatar: look }));
  return [{ id: playerId ?? 'me', nickname: null, avatar }, ...of('adult'), ...of('kid')];
}

/** A kitchen has chairs, also when nobody has sat down yet. A family sees the chairs of its own people and no other one. */
const KITCHEN_CHAIRS = 4;
export const emptyChairs = (state: TableState): number =>
  state === 'guest' || state === 'loading' ? KITCHEN_CHAIRS - 1 : 0;

// ---------------------------------------------------------------- places

export interface Seat {
  /** Middle of the face. */
  x: number;
  y: number;
  size: number;
}
export interface Box {
  width: number;
  height: number;
}
/** Up to six people have large faces. */
const FEW = 6;
const FACE = { few: 72, many: 52 } as const;
/** On a tablet everything is so much larger. */
const LARGE = { from: 500, few: 1.6, many: 1.35 } as const;
const scaleOf = (count: number, width: number): number =>
  width < LARGE.from ? 1 : LARGE[count > FEW ? 'many' : 'few'];
export const faceSize = (count: number, width: number): number =>
  Math.round(FACE[count > FEW ? 'many' : 'few'] * scaleOf(count, width));

export const JAR = { width: 92, height: 110 } as const;
export const jarSize = (count: number, width: number): Box => ({
  width: Math.round(JAR.width * scaleOf(count, width)),
  height: Math.round(JAR.height * scaleOf(count, width)),
});

/** So much of a chair looks out above a head. */
export const CHAIR_ABOVE = 9;
/** The name is a card that leans against the face, and covers so much of it. */
export const NAME_OVER = 9;
/** Air between two people, and between people and the jar. */
const AIR = 4;

const NO_NAME: Box = { width: 0, height: 0 };
/** Everything that belongs to somebody: chair, face and name. */
const placeOf = (size: number, name: Box) => {
  const above = size / 2 + CHAIR_ABOVE;
  const below = size / 2 + Math.max(0, name.height - NAME_OVER);
  return { width: Math.max(size, name.width), above, below, height: above + below };
};

/**
 * How a table is laid: one at the front, pairs at the sides, and at the back one or two. Where three fit beside each other, the first
 * and the last pair sit a little closer to the ends: that makes the ends round, and the table short enough for a small phone.
 */
function plan(count: number, width: number, place: ReturnType<typeof placeOf>) {
  const others = Math.max(0, count - 1);
  /** One at the back, or two beside each other. Two alone sit at the sides, left and right of the jar. */
  const back = others % 2 ? 1 : others > 2 ? 2 : 0;
  const sides = (others - back) / 2;
  const a = (width - place.width) / 2;
  const row = place.height + AIR;
  const bent = a >= place.width + AIR ? row * 0.34 : row;
  const fromFront = bent;
  const fromBack = back === 2 ? row : bent;
  const jar = jarSize(count, width);
  const span = Math.max(
    place.height + jar.height + 2 * AIR,
    sides ? fromFront + fromBack + (sides - 1) * row : 0,
    // a single pair sits in the middle, and has to be free of both ends
    sides === 1 ? 2 * Math.max(fromFront, fromBack) : 0,
  );
  return { back, sides, a, fromFront, fromBack, span };
}

/** Wood behind the jar when nobody sits at the back. */
const ALONE = 26;
const jarAlone = (jar: Box): number => ALONE * 1.5 + jar.height / 2;
/** On a phone the jar of a long table stands so near to the back that it is seen before anybody scrolls. */
const FIRST_LOOK = 215;

/** Places around the table, clockwise. The first one is at the front in the middle. */
export function seats(count: number, width: number, height: number, name: Box = NO_NAME): Seat[] {
  if (count < 1) return [];
  const size = faceSize(count, width);
  const place = placeOf(size, name);
  const { back, sides, a, fromFront, fromBack } = plan(count, width, place);
  const x = width / 2;
  const [top, bottom] = [place.above, height - place.below];
  const [first, last] = [bottom - fromFront, top + fromBack];
  const left = Array.from(
    { length: sides },
    (_, i): Seat => ({
      x: x - a,
      y: !back
        ? Math.min(jarAlone(jarSize(count, width)), first)
        : sides === 1
          ? (top + bottom) / 2
          : first + ((last - first) * i) / (sides - 1),
      size,
    }),
  );
  const right = left.map((seat): Seat => ({ ...seat, x: x + a })).reverse();
  const beside = back === 2 ? [-1, 1].map((side) => (side * (place.width + AIR)) / 2) : back ? [0] : [];
  return [{ x, y: bottom, size }, ...left, ...beside.map((dx): Seat => ({ x: x + dx, y: top, size })), ...right];
}

export interface TableLayout {
  height: number;
  seats: Seat[];
  /** Middle of the jar: half way between the names at the back and the head at the front. */
  jar: { x: number; y: number };
  /** The table top: its ends are round. */
  top: { x: number; y: number; width: number; height: number };
}

/** The lowest table at which nobody touches somebody else, a name or the jar. */
export function layTable(count: number, width: number, name: Box): TableLayout {
  const place = placeOf(faceSize(count, width), name);
  const { a, back, span, fromFront } = plan(count, width, place);
  const jar = jarSize(count, width);
  if (!back) {
    const deep = Math.max(
      ALONE + jar.height + 2 * AIR + place.above,
      count > 1 ? place.above + fromFront - ALONE / 2 : 0,
    );
    const height = Math.ceil(ALONE / 2 + deep + place.below);
    return {
      height,
      seats: seats(count, width, height, name),
      jar: { x: width / 2, y: jarAlone(jar) },
      top: { x: width / 2 - a, y: ALONE / 2, width: 2 * a, height: deep },
    };
  }
  const height = Math.ceil(place.above + span + place.below);
  const middle = place.above + span / 2 + (place.below - place.above) / 2;
  return {
    height,
    seats: seats(count, width, height, name),
    jar: {
      x: width / 2,
      y:
        width < LARGE.from
          ? Math.min(middle, Math.max(FIRST_LOOK - jar.height / 2, place.height + AIR + jar.height / 2))
          : middle,
    },
    top: { x: width / 2 - a, y: place.above, width: 2 * a, height: span },
  };
}

// ---------------------------------------------------------------- names

export interface NameCards extends Box {
  letters: number;
}
/** Width of a letter in the type of a label, as a share of its size: a little more than the average. */
const LETTER = 0.6;
/** Letters of a label, and how far the phone may enlarge them. */
const LABEL = { size: 15, line: 1.28, grow: 1.5, least: 11.5 } as const;
const PADDING = { side: 7, edge: 2 } as const;

/** The largest letters, up to the wished ones, in which the longest word of all these lines stays whole. */
export function wholeWords(lines: readonly string[], room: number, wished: number): number {
  const longest = Math.max(1, ...lines.flatMap((line) => line.split(/\s+/)).map((word) => word.length));
  return Math.max(LABEL.least, Math.min(wished, room / (longest * LETTER)));
}
/** What the family wants for the letters of a label. */
export const wishedLetters = (fontScale: number): number => LABEL.size * Math.min(LABEL.grow, Math.max(1, fontScale));

/**
 * One size of letters for everybody at the table, so that nobody is written smaller than somebody else: as large as the family
 * wants it, as long as the longest word stays whole. A name of two words takes a second line when it needs one.
 */
export function nameCards(names: readonly string[], count: number, width: number, fontScale: number): NameCards {
  const beside = (width - jarSize(count, width).width) / 2 - AIR;
  const most = Math.floor(count > 4 ? Math.min(beside, (width - 2 * AIR) / 3) : Math.min(beside, 170));
  const room = most - 2 * PADDING.side;
  const letters = wholeWords(names, room, wishedLetters(fontScale) * scaleOf(count, width) ** 0.5);
  const widest = Math.max(1, ...names.map((name) => name.length)) * LETTER * letters;
  const lines = widest <= room ? 1 : 2;
  return {
    width: Math.ceil(Math.min(most, widest + 2 * PADDING.side)),
    height: Math.ceil(lines * letters * LABEL.line + 2 * PADDING.edge + 2),
    letters: Math.round(letters * 10) / 10,
  };
}
export const NAME_PADDING = PADDING;

/** Width of a line as a share of the size of its letters, close enough to know whether it fits. */
const lengthOf = (line: string): number =>
  [...line].reduce(
    (sum, one) =>
      sum + (/[mwMW]/.test(one) ? 0.86 : /[ fijlrtíI']/.test(one) ? 0.32 : /\p{Lu}/u.test(one) ? 0.66 : 0.56),
    0,
  );
/** A long name breaks where both lines are about as long. A text that wraps by itself keeps a card as wide as it can be, with empty paper. */
export function inLines(name: string, { width, letters }: NameCards): string {
  const words = name.split(' ');
  if (words.length < 2 || lengthOf(name) * letters <= width - 2 * PADDING.side) return name;
  const broken = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (lines: string[]): number => Math.max(...lines.map((line) => line.length));
  return broken.reduce((best, one) => (longest(one) < longest(best) ? one : best)).join('\n');
}
export const lineOf = (letters: number): number => Math.round(letters * LABEL.line);

// ---------------------------------------------------------------- jar

export interface FamilyJar {
  quest: QuestDef;
  state: QuestState;
  /** What all of them have done together, never more than `need`. Who did how much is nobody's business. */
  have: number;
  need: number;
  share: number;
  /** Full, and nobody on this phone has opened it yet. */
  full: boolean;
}

/** null: a jar that this version of the app does not know, or none at all. */
export function jarOf(
  { quests }: Pick<PlayerState, 'quests'>,
  content: Pick<GameContent, 'questById'>,
): FamilyJar | null {
  const [state] = quests.family;
  const quest = state && content.questById.get(state.id);
  if (!state || !quest) return null;
  const need = targetOf(state.objective);
  const have = Math.min(need, state.progress + (state.others ?? 0));
  return { quest, state, have, need, share: have / need, full: have >= need && !state.claimed };
}

export const PIECES = 12;
/** Pieces of felt in the glass. The first bit of help is seen at once, and only a full jar looks full. */
export function piecesIn(jar: FamilyJar | null): number {
  if (!jar || jar.state.claimed || jar.have <= 0) return 0;
  return jar.full ? PIECES : Math.min(PIECES - 1, Math.max(1, Math.floor(jar.share * PIECES)));
}
