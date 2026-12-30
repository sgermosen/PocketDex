/** The one place that tells the engine about materials, and that knows which of them have arrived. */
import { ViroMaterials } from '@reactvision/react-viro';
import { useSyncExternalStore } from 'react';
import type { TurboModule } from 'react-native';
import { Platform, TurboModuleRegistry } from 'react-native';
import { createLessons } from './lessons.ts';

type Looks = Parameters<typeof ViroMaterials.createMaterials>[0];
interface Answering extends TurboModule {
  getCurrentAppState(answer: () => void, failed: () => void): void;
}
/**
 * The materials get no answer of their own. This question takes its turn right behind them: on the main queue of the iPhone, on the thread
 * for modules of Android. What it asks for does not matter.
 */
const nextInLine = Platform.OS === 'web' ? null : TurboModuleRegistry.get<Answering>('AppState');

export const lessons = createLessons<object>({
  learn: (looks) => ViroMaterials.createMaterials(looks as Looks),
  heard: () => new Promise((resolve) => (nextInLine ? nextInLine.getCurrentAppState(resolve, resolve) : resolve())),
});

/** true as soon as the engine knows all these materials: only then a view may ask for them. */
export const useKnown = (names: readonly string[]): boolean =>
  useSyncExternalStore(lessons.onLearned, () => names.every(lessons.knows));
