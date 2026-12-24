/** Spanish (Latin America). One file per globe and festival, plus everything shared. */
import type { ContentTranslation, FestivalText, GlobeText } from '../translate.ts';
import { shared } from './shared.ts';

const globes: Record<string, GlobeText> = {};
const festivals: Record<string, FestivalText> = {};

export const es: ContentTranslation = { globes, festivals, shared };
