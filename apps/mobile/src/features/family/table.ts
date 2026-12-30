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
const LARGE = { from: 500, times: 1.35 } as const;
const scaleOf = (width: number): number => (width >= LARGE.from ? LARGE.times : 1);
export const faceSize = (count: number, width: number): number =>
  Math.round(FACE[count > FEW ? 'many' : 'few'] * scaleOf(width));

export const JAR = { width: 92, height: 110 } as const;
export const jarSize = (width: number): Box => ({
  width: Math.round(JAR.width * scaleOf(width)),
  height: Math.round(JAR.height * scaleOf(width)),
});

/** So much of a chair looks out above a head. */
export const CHAIR_ABOVE = 9;
/** The name is a card that leans against the face, and covers so much of it. */
export const NAME_OVER = 9;
/** Air between two people, and between people and the jar. */
const AIR = 4;
/** How finely the way around the table is measured. */
const STEPS = 720;

const NO_NAME: Box = { width: 0, height: 0 };
/** Everything that belongs to somebody: chair, face and name. */
const placeOf = (size: number, name: Box) => {
  const above = size / 2 + CHAIR_ABOVE;
  const below = size / 2 + Math.max(0, name.height - NAME_OVER);
  return { width: Math.max(size, name.width), above, below, height: above + below };
};

interface Ellipse {
  x: number;
  y: number;
  a: number;
  b: number;
}
function ellipseFor(width: number, height: number, place: ReturnType<typeof placeOf>): Ellipse {
  const [top, bottom] = [place.above, height - place.below];
  return {
    x: width / 2,
    y: (top + bottom) / 2,
    a: Math.max(0, (width - place.width) / 2),
    b: Math.max(0, (bottom - top) / 2),
  };
}

/**
 * Places on an ellipse around the table, clockwise. The first one is at the front in the middle, and the others follow in steps
 * that feel equal for boxes: beside each other people need the width of a name, one above the other its height.
 */
export function seats(count: number, width: number, height: number, name: Box = NO_NAME): Seat[] {
  const size = faceSize(count, width);
  const place = placeOf(size, name);
  const { x, y, a, b } = ellipseFor(width, height, place);
  const at = (step: number) => {
    const turn = (step / STEPS) * 2 * Math.PI;
    return { x: x - Math.sin(turn) * a, y: y + Math.cos(turn) * b };
  };
  const way = [0];
  for (let step = 1; step <= STEPS; step++) {
    const [from, to] = [at(step - 1), at(step)];
    way.push(way[step - 1]! + Math.max(Math.abs(to.x - from.x) / place.width, Math.abs(to.y - from.y) / place.height));
  }
  const all = way[STEPS]!;
  return Array.from({ length: count }, (_, i) => {
    const step = way.findIndex((gone) => gone >= (all * i) / count - 1e-9);
    return { ...at(step), size };
  });
}

export interface TableLayout {
  height: number;
  seats: Seat[];
  /** Middle of the jar: half way between the name at the back and the head at the front. */
  jar: { x: number; y: number };
  top: Ellipse;
}

/** The lowest table at which nobody touches somebody else, a name or the jar. */
export function layTable(count: number, width: number, name: Box): TableLayout {
  const jar = jarSize(width);
  const place = placeOf(faceSize(count, width), name);
  const lay = (height: number): TableLayout => {
    const top = ellipseFor(width, height, place);
    return {
      height,
      seats: seats(count, width, height, name),
      jar: { x: top.x, y: top.y + (place.below - place.above) / 2 },
      top,
    };
  };
  const least = Math.ceil(2 * place.height + jar.height + 2 * AIR);
  let table = lay(least);
  for (let height = least; height < HIGHEST && !isRoomy(table, place, jar); height += 6) table = lay(height);
  return table;
}
const HIGHEST = 2_400;

function isRoomy({ seats: all, jar }: TableLayout, place: ReturnType<typeof placeOf>, size: Box): boolean {
  const boxes = [
    ...all.map((seat) => ({
      x: seat.x,
      y: seat.y + (place.below - place.above) / 2,
      width: place.width,
      height: place.height,
    })),
    { ...jar, ...size },
  ];
  return boxes.every((one, i) =>
    boxes
      .slice(i + 1)
      .every(
        (other) =>
          Math.abs(one.x - other.x) >= (one.width + other.width) / 2 + AIR ||
          Math.abs(one.y - other.y) >= (one.height + other.height) / 2 + AIR,
      ),
  );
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

/**
 * One size of letters for everybody at the table, so that nobody is written smaller than somebody else: as large as the family
 * wants it, as long as the longest word stays whole. A name of two words takes a second line when it needs one.
 */
export function nameCards(names: readonly string[], count: number, width: number, fontScale: number): NameCards {
  const beside = (width - jarSize(width).width) / 2 - AIR;
  const most = Math.floor(count > FEW ? Math.min(beside, (width - 2 * AIR) / 3) : Math.min(beside, 170));
  const room = most - 2 * PADDING.side;
  const longest = Math.max(1, ...names.flatMap((name) => name.split(/\s+/)).map((word) => word.length));
  const wished = LABEL.size * scaleOf(width) ** 0.5 * Math.min(LABEL.grow, Math.max(1, fontScale));
  const letters = Math.max(LABEL.least, Math.min(wished, room / (longest * LETTER)));
  const widest = Math.max(1, ...names.map((name) => name.length)) * LETTER * letters;
  const lines = widest <= room ? 1 : 2;
  return {
    width: Math.ceil(Math.min(most, widest + 2 * PADDING.side)),
    height: Math.ceil(lines * letters * LABEL.line + 2 * PADDING.edge + 2),
    letters: Math.round(letters * 10) / 10,
  };
}
export const NAME_PADDING = PADDING;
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
