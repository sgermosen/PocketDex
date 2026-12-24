/** Spanish (Latin America). One file per globe and festival, plus everything shared. */
import type { ContentTranslation, FestivalText, GlobeText } from '../translate.ts';
import { globe as backyardWilds } from './backyard-wilds.ts';
import { festival as colorDay } from './color-day.ts';
import { globe as cozyHollow } from './cozy-hollow.ts';
import { globe as crumbKingdom } from './crumb-kingdom.ts';
import { globe as dreamlightLibrary } from './dreamlight-library.ts';
import { globe as echoAttic } from './echo-attic.ts';
import { festival as firstDayBrave } from './first-day-brave.ts';
import { festival as harvestThanks } from './harvest-thanks.ts';
import { festival as homeLights } from './home-lights.ts';
import { globe as hullabalooFair } from './hullabaloo-fair.ts';
import { festival as icePopParade } from './ice-pop-parade.ts';
import { festival as kindMasks } from './kind-masks.ts';
import { festival as kindnessWeek } from './kindness-week.ts';
import { festival as lanternFriends } from './lantern-friends.ts';
import { festival as longLight } from './long-light.ts';
import { festival as moonJourney } from './moon-journey.ts';
import { globe as puddleHarbor } from './puddle-harbor.ts';
import { festival as seedAndSpark } from './seed-and-spark.ts';
import { shared } from './shared.ts';
import { globe as snowdriftLane } from './snowdrift-lane.ts';
import { festival as togetherDays } from './together-days.ts';

const globes: Record<string, GlobeText> = {
  'cozy-hollow': cozyHollow,
  'backyard-wilds': backyardWilds,
  'puddle-harbor': puddleHarbor,
  'crumb-kingdom': crumbKingdom,
  'hullabaloo-fair': hullabalooFair,
  'echo-attic': echoAttic,
  'snowdrift-lane': snowdriftLane,
  'dreamlight-library': dreamlightLibrary,
};
const festivals: Record<string, FestivalText> = {
  'home-lights': homeLights,
  'lantern-friends': lanternFriends,
  'color-day': colorDay,
  'seed-and-spark': seedAndSpark,
  'together-days': togetherDays,
  'long-light': longLight,
  'moon-journey': moonJourney,
  'ice-pop-parade': icePopParade,
  'first-day-brave': firstDayBrave,
  'harvest-thanks': harvestThanks,
  'kind-masks': kindMasks,
  'kindness-week': kindnessWeek,
};

export const es: ContentTranslation = { globes, festivals, shared };
