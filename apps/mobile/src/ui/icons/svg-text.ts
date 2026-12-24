/** Drawings as plain SVG text: for the app icon, the store pictures and for looking at icons without a phone. */
import type { Drawing, Mark } from './draw.ts';
import { SIGN, SIGN_SHADE } from './draw.ts';

const attributes = (values: Record<string, string | number | undefined>): string =>
  Object.entries(values)
    .filter((entry) => entry[1] !== undefined)
    .map(([key, value]) => ` ${key}="${value}"`)
    .join('');

let serial = 0;

export function toSvgBody(drawing: Drawing, sign = { color: '#2b2540', shade: '#544b70' }): string {
  const paint = (value: string | undefined): string | undefined =>
    value === SIGN ? sign.color : value === SIGN_SHADE ? sign.shade : value;
  const one = (m: Mark): string =>
    `<path${attributes({
      d: m.d,
      fill: paint(m.fill) ?? 'none',
      'fill-rule': m.holes ? 'evenodd' : undefined,
      stroke: paint(m.stroke),
      'stroke-width': m.width,
      'stroke-linecap': m.stroke ? (m.cap ?? 'round') : undefined,
      'stroke-linejoin': m.stroke ? 'round' : undefined,
      opacity: m.opacity,
      transform: m.move ? `translate(${m.move[0]} ${m.move[1]})` : undefined,
    })}/>`;
  return drawing
    .map((m) => {
      let out = one(m);
      for (const cut of [m.clip, m.within]) {
        if (!cut) continue;
        const id = `cut${serial++}`;
        out = `<clipPath id="${id}"><path d="${cut}"/></clipPath><g clip-path="url(#${id})">${out}</g>`;
      }
      return m.place ? `<g transform="matrix(${m.place.join(' ')})">${out}</g>` : out;
    })
    .join('');
}

export const toSvg = (drawing: Drawing, size: number, sign?: { color: string; shade: string }): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${toSvgBody(drawing, sign)}</svg>`;
