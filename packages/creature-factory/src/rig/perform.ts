import type { Assembly } from '../assemble.ts';
import { type Character, CLIP_NAMES, clipsFor } from './clips.ts';
import { greeters, greetingOf } from './greeting.ts';
import { keepAboveGround } from './ground.ts';
import { type RigContext, restOf } from './motion.ts';
import { skinOf } from './reach.ts';
import type { SampledClip } from './sample.ts';
import type { Skeleton } from './skeleton.ts';

export interface Nature {
  /** A creature has all clips, a thing only rests. */
  alive: boolean;
  /** Feeling and signature trick of the species. */
  mood?: string;
  trick?: string;
}

/** Everything that a model does, exactly as its file gets it. */
export function perform(assembly: Assembly, skeleton: Skeleton, nature: Nature): Record<string, SampledClip> {
  const { alive, mood = 'gloomy', trick = 'spin' } = nature;
  const { look, pieces, top, base, ground } = assembly;
  const calm = alive ? 1 : 0;
  const life = { breath: calm, sway: calm, hop: 0.34, speed: 1, float: 0, ...look.life };
  const pose = look.pose ?? {};
  const arms = greeters(skeleton);
  const greetings = new Map(arms.map((bone) => [bone.name, greetingOf(bone, pieces, restOf(bone, pose))]));
  const rig: RigContext = { skeleton, middle: (top + Math.max(0, base)) / 2, life, pose, greetings };
  const arm = arms.find(({ kind }) => kind === 'arm');
  const character: Character = {
    mood,
    trick,
    hop: life.hop,
    breath: life.breath,
    sway: life.sway,
    float: life.float,
    arm: arm ? (greetings.get(arm.name)?.side ?? 0) : 0,
    hasFeet: skeleton.joints.some(({ bone }) => bone.kind === 'foot'),
  };
  const clips = clipsFor(character);
  const skin = skinOf(assembly, skeleton);
  const wanted = alive ? CLIP_NAMES : (['idle'] as const);
  return Object.fromEntries(wanted.map((name) => [name, keepAboveGround(clips[name], rig, skin, ground)]));
}
