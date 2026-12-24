/** Every piece of music of the game and the file it becomes. */
import type { MusicId } from '../ids.ts';
import type { Piece } from '../mix/piece.ts';
import { album } from './album.ts';
import { backyardWilds } from './backyard-wilds.ts';
import { campfire } from './campfire.ts';
import { cheerOff } from './cheer-off.ts';
import { cozyHollow } from './cozy-hollow.ts';
import { crumbKingdom } from './crumb-kingdom.ts';
import { dreamlightLibrary } from './dreamlight-library.ts';
import { echoAttic } from './echo-attic.ts';
import { festival } from './festival.ts';
import { garden } from './garden.ts';
import { guardian } from './guardian.ts';
import { hullabalooFair } from './hullabaloo-fair.ts';
import { lullaby } from './lullaby.ts';
import { mainTheme } from './main-theme.ts';
import { puddleHarbor } from './puddle-harbor.ts';
import { snowdriftLane } from './snowdrift-lane.ts';

export interface Layer {
  piece: Piece;
  layer: 'theme' | 'wonder';
}

const theme = (piece: Piece): Layer => ({ piece, layer: 'theme' });
const wonder = (piece: Piece): Layer => ({ piece, layer: 'wonder' });

export const MUSIC: Record<MusicId, Layer> = {
  'cozy-hollow': theme(cozyHollow),
  'backyard-wilds': theme(backyardWilds),
  'puddle-harbor': theme(puddleHarbor),
  'crumb-kingdom': theme(crumbKingdom),
  'hullabaloo-fair': theme(hullabalooFair),
  'echo-attic': theme(echoAttic),
  'snowdrift-lane': theme(snowdriftLane),
  'dreamlight-library': theme(dreamlightLibrary),
  'cozy-hollow-wonder': wonder(cozyHollow),
  'backyard-wilds-wonder': wonder(backyardWilds),
  'puddle-harbor-wonder': wonder(puddleHarbor),
  'crumb-kingdom-wonder': wonder(crumbKingdom),
  'hullabaloo-fair-wonder': wonder(hullabalooFair),
  'echo-attic-wonder': wonder(echoAttic),
  'snowdrift-lane-wonder': wonder(snowdriftLane),
  'dreamlight-library-wonder': wonder(dreamlightLibrary),
  'main-theme': theme(mainTheme),
  garden: theme(garden),
  album: theme(album),
  'cheer-off': theme(cheerOff),
  guardian: theme(guardian),
  campfire: theme(campfire),
  festival: theme(festival),
  lullaby: theme(lullaby),
};
