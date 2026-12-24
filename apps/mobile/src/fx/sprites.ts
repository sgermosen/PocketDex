/**
 * Little pictures for all particle effects on one sheet. They are grey: every particle brings its own colour, and the
 * grey becomes the soft shading of moulded vinyl. Drawn once, on the processor, and shared by all canvases.
 */
import type { SkCanvas, SkImage } from '@shopify/react-native-skia';
import { BlurStyle, PaintStyle, Skia, StrokeCap } from '@shopify/react-native-skia';

/** Pixels of one picture on the sheet. */
export const CELL = 96;
const COLUMNS = 8;

export const SPRITES = [
  // confetti turns in the air: four widths of the same piece
  'card-0',
  'card-1',
  'card-2',
  'card-3',
  'round-0',
  'round-1',
  'round-2',
  'round-3',
  'button',
  'streamer',
  'heart',
  'petal',
  'spark',
  'dust',
  'puff',
  'ray',
  'ring',
] as const;
export type SpriteName = (typeof SPRITES)[number];
export const spriteIndex = (name: SpriteName): number => SPRITES.indexOf(name);
/** Upper left corner of a picture on the sheet. */
export function cellOf(index: number): { x: number; y: number } {
  'worklet';
  return { x: (index % COLUMNS) * CELL, y: Math.floor(index / COLUMNS) * CELL };
}

/** How wide a turning piece looks, and how bright: it catches the light when it stands across. */
const TURNS = [
  { width: 1, light: '#ffffff' },
  { width: 0.72, light: '#e9e6ee' },
  { width: 0.38, light: '#cfcad8' },
  { width: 0.12, light: '#ffffff' },
];

const DRAW: Record<SpriteName, (canvas: SkCanvas) => void> = {
  ...(Object.fromEntries(
    TURNS.flatMap(({ width, light }, i) => [
      [`card-${i}`, (canvas: SkCanvas) => canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(48 - 25 * width, 18, 50 * width, 60), 8 * width, 9), ink(light))],
      [`round-${i}`, (canvas: SkCanvas) => canvas.drawOval(Skia.XYWHRect(48 - 28 * width, 20, 56 * width, 56), ink(light))],
    ]),
  ) as Record<'card-0' | 'card-1' | 'card-2' | 'card-3' | 'round-0' | 'round-1' | 'round-2' | 'round-3', (canvas: SkCanvas) => void>),
  button: (canvas) => {
    canvas.drawCircle(48, 48, 33, ink('#c9c3d3'));
    canvas.drawCircle(48, 46, 33, ink('#ffffff'));
    canvas.drawCircle(48, 47, 25, ink('#e6e2ec'));
    for (const [x, y] of [
      [40, 40],
      [56, 40],
      [40, 55],
      [56, 55],
    ] as const)
      canvas.drawCircle(x, y, 4.6, ink('#8d86a0'));
  },
  streamer: (canvas) => line(canvas, 'M22 74C34 78 40 66 32 58S30 42 44 44S62 40 56 28S66 14 76 22', 9, '#ffffff'),
  heart: (canvas) => {
    shape(canvas, 'M48 82C20 62 11 48 11 34C11 22 20 14 31 14C38 14 44 18 48 24C52 18 58 14 65 14C76 14 85 22 85 34C85 48 76 62 48 82Z', '#dedae6');
    shape(canvas, 'M48 77C24 60 16 47 16 34C16 25 23 19 31 19C39 19 45 25 48 31C51 25 57 19 65 19C73 19 80 25 80 34C80 47 72 60 48 77Z', '#ffffff');
  },
  petal: (canvas) => shape(canvas, 'M48 12C70 28 74 58 48 84C22 58 26 28 48 12Z', '#ffffff'),
  spark: (canvas) => shape(canvas, 'M48 6C51 34 62 45 90 48C62 51 51 62 48 90C45 62 34 51 6 48C34 45 45 34 48 6Z', '#ffffff'),
  dust: (canvas) => canvas.drawCircle(48, 48, 15, soft('#ffffff', 9)),
  puff: (canvas) => canvas.drawCircle(48, 48, 24, soft('#ffffff', 15)),
  ray: (canvas) => {
    // a beam that starts in the lower middle and gets wide and soft
    const paint = soft('#ffffff', 2.4);
    paint.setShader(Skia.Shader.MakeLinearGradient(Skia.Point(48, 92), Skia.Point(48, 4), [Skia.Color('rgba(255,255,255,0.95)'), Skia.Color('rgba(255,255,255,0.4)'), Skia.Color('rgba(255,255,255,0)')], [0, 0.45, 1], 0));
    const path = Skia.Path.MakeFromSVGString('M46 94L30 4H66L50 94Z');
    if (path) canvas.drawPath(path, paint);
  },
  ring: (canvas) => {
    const paint = soft('#ffffff', 1.6);
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(5);
    canvas.drawCircle(48, 48, 38, paint);
  },
};

const ink = (colour: string) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  return paint;
};
const soft = (colour: string, blur: number) => {
  const paint = ink(colour);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true));
  return paint;
};
function shape(canvas: SkCanvas, d: string, colour: string): void {
  const path = Skia.Path.MakeFromSVGString(d);
  if (path) canvas.drawPath(path, ink(colour));
}
function line(canvas: SkCanvas, d: string, width: number, colour: string): void {
  const path = Skia.Path.MakeFromSVGString(d);
  if (!path) return;
  const paint = ink(colour);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeWidth(width);
  canvas.drawPath(path, paint);
}

let sheet: SkImage | null = null;
/** The sheet, drawn on first use. */
export function spriteSheet(): SkImage | null {
  if (sheet) return sheet;
  const surface = Skia.Surface.Make(CELL * COLUMNS, CELL * Math.ceil(SPRITES.length / COLUMNS));
  if (!surface) return null;
  const canvas = surface.getCanvas();
  SPRITES.forEach((name, index) => {
    const { x, y } = cellOf(index);
    canvas.save();
    canvas.translate(x, y);
    DRAW[name](canvas);
    canvas.restore();
  });
  surface.flush();
  sheet = surface.makeImageSnapshot();
  return sheet;
}
