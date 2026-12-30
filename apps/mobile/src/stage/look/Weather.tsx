/** Sky, fog, sun and the light from all sides. A new mood of the same set blends in softly. */
import { ViroDirectionalLight, ViroLightingEnvironment, ViroNode, ViroSphere } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { AssetSource } from '../../contracts/services.ts';
import { cameraNow } from '../camera/now.ts';
import { useMade } from '../files/made.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { mix } from '../math.ts';
import { place } from '../place.ts';
import { SUN } from './groups.ts';
import type { Vec4 } from './materials.ts';
import { engineName, materialInUse, paint, paintAll } from './materials.ts';
import type { Mood } from './moods.ts';
import { nextLight } from './StudioLight.tsx';
import { paintStudio } from './studio.ts';
import { sceneLight } from './tone.ts';
import { lightAtTheEdge, upperEdge } from './upper-edge.ts';

const SKY_RADIUS = 420;
const BLEND_S = 2.5;

interface Values {
  fog: Vec4;
  shape: [from: number, to: number, reach: number];
  top: Vec4;
  low: Vec4;
  sun: Vec4;
  sunColor: Vec4;
}
const light = (hex: string, a: number): Vec4 => [...sceneLight(hex), a];
const valuesOf = (mood: Mood): Values => ({
  fog: light(mood.fog.color, mood.fog.most),
  shape: [mood.fog.from, mood.fog.to, mood.sky.reach],
  top: light(mood.sky.top, mood.sky.stars),
  low: light(mood.sky.low, mood.sky.glass),
  sun: [...mood.sky.sun, mood.sky.sunGlow],
  sunColor: light(mood.sky.sunColor, 1),
});
const mixAll = <T extends number[]>(a: T, b: T, t: number): T => a.map((v, i) => mix(v, b[i]!, t)) as T;

export interface WeatherProps {
  mood: Mood;
  /** Middle and width of the place that gets crisp shadows. */
  shadowAt?: V3;
  shadowWidth: number;
  shadowMap: number;
  /** How far behind its thing a shadow begins, in 3.5 widths. With too little of it slopes get stripes, with too much of it everything floats. */
  shadowBias?: number;
  /** Where the fog begins and ends right now, for a camera that flies far away. thicker: 1 = it also hides what the mood lets through. */
  fogAt?: RefObject<readonly [from: number, to: number, thicker: number]>;
}

interface Light {
  turn: number;
  source: AssetSource;
}
/**
 * The old light stays until the new one is there. On a phone one lamp does that for all sets. A browser puts the light out as soon as one of them goes,
 * and everything would stand in the dark for a moment: there all of them stay as long as the place does, and the last one shines.
 */
function useLights(wanted: AssetSource | null): readonly Light[] {
  const [lights, setLights] = useState<readonly Light[]>([]);
  useEffect(() => {
    if (!wanted) return;
    if (Platform.OS === 'web') setLights((before) => [...before, { turn: before.length, source: wanted }]);
    else nextLight.want(wanted);
  }, [wanted]);
  return lights;
}

export function Weather({
  mood,
  shadowAt = [0, 0, 0],
  shadowWidth,
  shadowMap,
  shadowBias = 0.004,
  fogAt,
}: WeatherProps) {
  const sky = useRef<ViroNode>(null);
  const shown = useRef<Values | null>(null);
  const studio = useMade(`studio-${mood.name.replace(/[^a-z0-9-]/gi, '')}.hdr`, () => paintStudio(mood.studio));
  const lights = useLights(studio);

  useEffect(() => {
    const [from, to] = [shown.current, valuesOf(mood)];
    let t = from ? 0 : 1;
    let asked = Number.NEGATIVE_INFINITY;
    const leave = materialInUse('sky');
    const stop = loop.onFrame(({ dt, time }) => {
      place(sky, cameraNow.position);
      if (time - asked > 0.5) {
        asked = time;
        upperEdge.settle(lightAtTheEdge(mood, cameraNow, cameraNow.screen));
      }
      t = Math.min(1, t + dt / BLEND_S);
      const now: Values =
        !from || t >= 1
          ? to
          : {
              fog: mixAll(from.fog, to.fog, t),
              shape: mixAll(from.shape, to.shape, t),
              top: mixAll(from.top, to.top, t),
              low: mixAll(from.low, to.low, t),
              sun: mixAll(from.sun, to.sun, t),
              sunColor: mixAll(from.sunColor, to.sunColor, t),
            };
      shown.current = now;
      const [begins, ends, thicker] = fogAt?.current ?? [now.shape[0], now.shape[1], 0];
      const [red, green, blue, most] = now.fog;
      paintAll('stage_fog', [red, green, blue, mix(most, 1, thicker)]);
      paintAll('stage_fog_shape', [begins, ends, now.shape[2], time % 3600]);
      paint('sky', 'stage_sky_top', now.top);
      paint('sky', 'stage_sky_low', now.low);
      paint('sky', 'stage_sun', now.sun);
      paint('sky', 'stage_sun_color', now.sunColor);
    });
    return () => {
      stop();
      leave();
    };
  }, [mood, fogAt]);

  const { key } = mood;
  const far = shadowWidth * 1.6;
  const from: V3 = [shadowAt[0] + key.from[0] * far, shadowAt[1] + key.from[1] * far, shadowAt[2] + key.from[2] * far];
  return (
    <>
      {lights.map(({ turn, source }) => (
        <ViroLightingEnvironment key={turn} source={source as { uri: string }} />
      ))}
      <ViroDirectionalLight
        color={key.color}
        intensity={key.intensity}
        direction={[-key.from[0], -key.from[1], -key.from[2]]}
        influenceBitMask={SUN}
        castsShadow={shadowMap > 0}
        shadowMapSize={Math.max(512, shadowMap)}
        shadowOpacity={key.shadow}
        shadowOrthographicSize={shadowWidth}
        shadowOrthographicPosition={from}
        shadowNearZ={far * 0.2}
        shadowFarZ={far * 2.4}
        shadowBias={shadowBias}
      />
      <ViroNode ref={sky}>
        <ViroSphere
          radius={SKY_RADIUS}
          facesOutward={false}
          widthSegmentCount={32}
          heightSegmentCount={20}
          materials={[engineName('sky')]}
          renderingOrder={-1000}
          shadowCastingBitMask={0}
          lightReceivingBitMask={0}
          ignoreEventHandling
        />
      </ViroNode>
    </>
  );
}
