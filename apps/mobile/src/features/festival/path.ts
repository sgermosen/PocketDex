/** Where the tasks lie: on a path that winds from side to side, as somebody walks who has time. */
import type { Point } from '../../ui/icons/draw.ts';
import { curve } from '../../ui/icons/draw.ts';

export interface PathPlan {
  /** Middle of every task, in the order of the path. */
  stops: Point[];
  /** Path data from the first one to the middle of the lower edge, and a little further. */
  line: string;
  height: number;
}

/** Air between two tasks, and between two rows. */
const BESIDE = 8;
const BETWEEN = 22;
/** From the last row to the end of the path: down first, then to the middle. */
const TAIL = 48;
/** From the side to the middle of a turn: half of the road with its outline (Trail.tsx), what the curve swings out, and a little air. */
const TURN = 16;

/** `size` = a task with its ring. */
export function pathOf(count: number, { width, size }: { width: number; size: number }): PathPlan {
  const most = Math.max(1, Math.floor((width + BESIDE) / (size + BESIDE)));
  const rows = Math.ceil(count / most);
  /** Rows are as even as possible, the longer ones first. */
  const lengths = Array.from({ length: rows }, (_, row) => Math.floor(count / rows) + (row < count % rows ? 1 : 0));
  /** One long row waves more than several short ones. */
  const wave = rows > 1 ? 5 : size * 0.24;
  const stops: Point[] = [];
  const line: Point[] = [];
  lengths.forEach((length, row) => {
    const back = row % 2 === 1;
    const middle = wave + size / 2 + row * (size + BETWEEN);
    for (let i = 0; i < length; i++) {
      const column = back ? length - 1 - i : i;
      // the last one of a row lies low: from there the path goes on, and passes below its neighbours
      const low = (length - 1 - i) % 2 === 0;
      const stop: Point = [(width * (column + 0.5)) / length, middle + (low ? wave : -wave)];
      stops.push(stop);
      line.push(stop);
    }
    // a wide turn at the side, so that the next row is reached from outside
    if (row < rows - 1) line.push([back ? TURN : width - TURN, middle + (size + BETWEEN) / 2]);
  });
  const height = rows * size + Math.max(0, rows - 1) * BETWEEN + 2 * wave + TAIL;
  const last = stops.at(-1);
  if (last) {
    const far = last[0] - width / 2;
    // it goes on straight down, below whatever lies there
    line.push(
      [last[0] - far * 0.16, last[1] + size * 0.62],
      [width / 2 + far * 0.1, height - 17],
      [width / 2, height + 12],
    );
  }
  return { stops, line: count ? curve(line) : '', height: count ? height : 0 };
}
