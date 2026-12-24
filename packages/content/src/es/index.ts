/** Spanish (Latin America). One file per globe and festival, plus everything shared. */
import type { ContentTranslation, FestivalText, GlobeText } from '../translate.ts';
import { globe as cozyHollow } from './cozy-hollow.ts';
import { festival as homeLights } from './home-lights.ts';
import { shared } from './shared.ts';

const globes: Record<string, GlobeText> = { 'cozy-hollow': cozyHollow };
const festivals: Record<string, FestivalText> = { 'home-lights': homeLights };

export const es: ContentTranslation = { globes, festivals, shared };
