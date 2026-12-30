/** Where the tasks lie: on a path that winds from side to side, as somebody walks who has time. */
import type { Point } from '../../ui/icons/draw.ts';
import { curve } from '../../ui/icons/draw.ts';

export interface PathPlan {
  /** Middle of every task, in the order of the path. */
  stops: Point[];
  /** Path data from the first one to the middle of the lower edge. */
  line: string;
  height: number;
}

/** Air between two tasks, and between two rows. */
const BESIDE = 8;
const BETWEEN = 16;
/** From the last row to the end of the path: down first, then to the middle. A long row needs a longer way, or the path runs into its neighbours. */
const TAIL = { short: 44, long: 88 } as const;

/** `size` = a task with its ring. */
export function pathOf(count: number, { width, size }: { width: number; size: number }): PathPlan {
  const most = Math.max(1, Math.floor((width + BESIDE) / (size + BESIDE)));
  const rows = Math.ceil(count / most);
  /** Rows are as even as possible, the longer ones first. */
  const lengths = Array.from({ length: rows }, (_, row) => Math.floor(count / rows) + (row < count % rows ? 1 : 0));
  /** One long row waves more than several short ones. */
  const wave = rows > 1 ? 7 : size * 0.24;
  const stops: Point[] = [];
  const line: Point[] = [];
  lengths.forEach((length, row) => {
    const back = row % 2 === 1;
    const middle = wave + size / 2 + row * (size + BETWEEN);
    for (let i = 0; i < length; i++) {
      const column = back ? length - 1 - i : i;
      const stop: Point = [(width * (column + 0.5)) / length, middle + (i % 2 ? wave : -wave)];
      stops.push(stop);
      line.push(stop);
    }
    // a wide turn at the side, so that the next row is reached from outside
    if (row < rows - 1) line.push([back ? size * 0.12 : width - size * 0.12, middle + (size + BETWEEN) / 2]);
  });
  const tail = (lengths.at(-1) ?? 0) > 3 ? TAIL.long : TAIL.short;
  const height = rows * size + Math.max(0, rows - 1) * BETWEEN + 2 * wave + tail;
  const last = stops.at(-1);
  if (last) line.push([last[0] + (width / 2 - last[0]) * 0.16, last[1] + size * 0.62], [width / 2, height]);
  return { stops, line: count ? curve(line) : '', height: count ? height : 0 };
}
