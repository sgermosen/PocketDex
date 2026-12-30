/**
 * Puts the picture together, on the phone and only there: the part of the 3D picture that was in the window, or the painted hill, and on top
 * of it the same marks that the screen shows.
 */
import type { SkCanvas, SkImage, SkPath } from '@shopify/react-native-skia';
import {
  ClipOp,
  FillType,
  FilterMode,
  ImageFormat,
  loadData,
  MipmapMode,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
} from '@shopify/react-native-skia';
import { services } from '../../services/index.ts';
import type { Drawing, Mark } from '../../ui/icons/draw.ts';
import type { Layer } from './painted.ts';
import { HORIZON } from './painted.ts';
import type { Box } from './picture.ts';
import { GRID } from './picture.ts';

/** Pixels. Enough for a frame on the wall. */
const WIDTH = 1440;
const FILE = 'photo.jpg';

/** The picture goes, not only its address: an empty file takes its place, and the older one is deleted with it. */
export async function throwAway(name: string = FILE): Promise<void> {
  await services.assets.temporary(name, new Uint8Array(0)).catch(() => undefined);
}

export interface Parts {
  /** The whole 3D picture, and which points of the screen belong to the picture. */
  shot: { uri: string; window: Box; screen: number } | null;
  /** Instead of the 3D picture. */
  painted: { sky: readonly [string, string]; layers: readonly Layer[] } | null;
  /** On top of everything: frame and stickers. */
  marks: Drawing;
  /** Height divided by width. */
  tall: number;
}

type Disposable = { dispose(): void };

/** Address of the finished picture in the cache of the app. null = this phone could not do it. */
export async function compose({ shot, painted, marks, tall }: Parts): Promise<string | null> {
  const rubbish: Disposable[] = [];
  const keep = <T extends Disposable>(one: T): T => {
    rubbish.push(one);
    return one;
  };
  const imageOf = async (source: string | number): Promise<SkImage | null> => {
    const image = await loadData(source, (data) => {
      const made = Skia.Image.MakeImageFromEncoded(data);
      data.dispose();
      return made;
    });
    return image && keep(image);
  };
  try {
    const height = Math.round(WIDTH * tall);
    const surface = Skia.Surface.Make(WIDTH, height);
    if (!surface) return null;
    keep(surface);
    const canvas = surface.getCanvas();
    const whole = Skia.XYWHRect(0, 0, WIDTH, height);

    if (shot) {
      const image = await imageOf(shot.uri);
      if (!image) return null;
      const dots = image.width() / shot.screen;
      const { x, y, width } = shot.window;
      const part = Skia.XYWHRect(x * dots, y * dots, width * dots, width * tall * dots);
      canvas.drawImageRectCubic(image, part, whole, 1 / 3, 1 / 3, keep(Skia.Paint()));
    } else if (painted) {
      const sky = keep(Skia.Paint());
      const colours = painted.sky.map((colour) => Skia.Color(colour));
      sky.setShader(
        keep(
          Skia.Shader.MakeLinearGradient(
            Skia.Point(0, 0),
            Skia.Point(0, height * HORIZON),
            colours,
            null,
            TileMode.Clamp,
          ),
        ),
      );
      canvas.drawRect(whole, sky);
      for (const layer of painted.layers) {
        if (layer.kind === 'marks') draw(canvas, layer.marks, keep);
        else {
          const source = typeof layer.source === 'number' ? layer.source : layer.source.uri;
          const image = await imageOf(source);
          if (!image) continue;
          const size = layer.size * WIDTH;
          const own = Math.min(size / image.width(), size / image.height());
          const [w, h] = [image.width() * own, image.height() * own];
          canvas.save();
          canvas.translate(layer.x * WIDTH, layer.y * WIDTH);
          canvas.rotate(layer.turn, 0, 0);
          canvas.drawImageRectOptions(
            image,
            Skia.XYWHRect(0, 0, image.width(), image.height()),
            Skia.XYWHRect(-w / 2, -h / 2, w, h),
            FilterMode.Linear,
            MipmapMode.None,
          );
          canvas.restore();
        }
      }
    } else return null;

    draw(canvas, marks, keep);
    surface.flush();
    const picture = keep(surface.makeImageSnapshot());
    const file = await services.assets.temporary(FILE, picture.encodeToBytes(ImageFormat.JPEG, 92));
    return typeof file === 'number' ? null : file.uri;
  } catch (error) {
    if (__DEV__) console.warn('The picture could not be put together', error);
    return null;
  } finally {
    // the whole 3D picture has done its work. In a browser it is only an address in memory
    const raw = shot && /stage-picture-\d+/.exec(shot.uri)?.[0];
    if (raw) void throwAway(`${raw}.jpg`);
    for (const one of rubbish.reverse()) one.dispose();
  }
}

/** Marks in the order of `toSvgBody` in ui/icons/svg-text.ts: place, then within, then clip, then move, then colour. */
function draw(canvas: SkCanvas, marks: Drawing, keep: <T extends Disposable>(one: T) => T): void {
  const paths = new Map<string, SkPath | null>();
  const pathOf = (d: string): SkPath | null => {
    const known = paths.get(d);
    if (known !== undefined) return known;
    const made = Skia.Path.MakeFromSVGString(d);
    paths.set(d, made && keep(made));
    return made;
  };
  const shapeOf = ({ d, holes }: Mark): SkPath | null => {
    const path = pathOf(d);
    if (!holes || !path) return path;
    const known = paths.get(`holes ${d}`);
    if (known) return known;
    const made = keep(keep(Skia.PathBuilder.MakeFromPath(path)).setFillType(FillType.EvenOdd).build());
    paths.set(`holes ${d}`, made);
    return made;
  };
  const paint = keep(Skia.Paint());
  paint.setAntiAlias(true);
  paint.setStrokeJoin(StrokeJoin.Round);

  canvas.save();
  canvas.scale(WIDTH / GRID, WIDTH / GRID);
  for (const mark of marks) {
    const shape = shapeOf(mark);
    if (!shape) continue;
    canvas.save();
    if (mark.place) {
      const [a, b, c, d, e, f] = mark.place;
      canvas.concat([a, c, e, b, d, f, 0, 0, 1]);
    }
    for (const cut of [mark.within, mark.clip]) {
      const edge = cut ? pathOf(cut) : null;
      if (edge) canvas.clipPath(edge, ClipOp.Intersect, true);
    }
    if (mark.move) canvas.translate(mark.move[0], mark.move[1]);
    const colour = (value: string): void => {
      paint.setColor(Skia.Color(value));
      if (mark.opacity !== undefined) paint.setAlphaf(paint.getColor()[3]! * mark.opacity);
    };
    if (mark.fill) {
      paint.setStyle(PaintStyle.Fill);
      colour(mark.fill);
      canvas.drawPath(shape, paint);
    }
    if (mark.stroke) {
      paint.setStyle(PaintStyle.Stroke);
      paint.setStrokeWidth(mark.width ?? 1);
      paint.setStrokeCap(mark.cap === 'butt' ? StrokeCap.Butt : StrokeCap.Round);
      colour(mark.stroke);
      canvas.drawPath(shape, paint);
    }
    canvas.restore();
  }
  canvas.restore();
}
