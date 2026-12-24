import { registerRootComponent } from 'expo';
import { Root } from './Root.tsx';

/** iOS and Android ask for the root component as soon as the bundle was read, so nothing here may wait. */
export function start(): void {
  registerRootComponent(Root);
}
