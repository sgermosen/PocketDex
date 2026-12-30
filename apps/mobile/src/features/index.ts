/**
 * All screens of the app. Every folder in src/features exports `screens` from its index.ts:
 *
 *   export const screens = {
 *     album: { component: AlbumScreen, presentation: 'full', tab: 'album' },
 *     species: { component: SpeciesScreen, presentation: 'sheet' },
 *   } satisfies ScreenTable;
 *
 * A new feature adds one import and one name to the list below. Features never import each other: nav.push('species', { id }).
 */
import type { ScreenId, ScreenTable } from '../contracts/nav.ts';
import { screens as account } from './account/index.ts';
import { screens as album } from './album/index.ts';
import { screens as bag } from './bag/index.ts';
import { screens as creature } from './creature/index.ts';
import { screens as encounter } from './encounter/index.ts';
import { screens as family } from './family/index.ts';
import { screens as festival } from './festival/index.ts';
import { screens as friends } from './friends/index.ts';
import { screens as garden } from './garden/index.ts';
import { screens as globe } from './globe/index.ts';
import { screens as match } from './match/index.ts';
import { screens as outing } from './outing/index.ts';
import { screens as pairing } from './pairing/index.ts';
import { screens as parents } from './parents/index.ts';
import { screens as photo } from './photo/index.ts';
import { screens as placeGlobe } from './place-globe/index.ts';
import { screens as quests } from './quests/index.ts';
import { screens as safety } from './safety/index.ts';
import { screens as saga } from './saga/index.ts';
import { screens as settings } from './settings/index.ts';
import { screens as shop } from './shop/index.ts';
import { screens as store } from './store/index.ts';
import { screens as story } from './story/index.ts';
import { screens as trades } from './trades/index.ts';
import { screens as wardrobe } from './wardrobe/index.ts';
import { screens as welcome } from './welcome/index.ts';

const FEATURES: readonly ScreenTable[] = [
  account,
  album,
  bag,
  creature,
  encounter,
  family,
  festival,
  friends,
  garden,
  globe,
  match,
  outing,
  pairing,
  parents,
  photo,
  placeGlobe,
  quests,
  safety,
  saga,
  settings,
  shop,
  store,
  story,
  trades,
  wardrobe,
  welcome,
];

function merge(tables: readonly ScreenTable[]): ScreenTable {
  const all: ScreenTable = {};
  for (const table of tables) {
    for (const id of Object.keys(table) as ScreenId[])
      if (__DEV__ && all[id]) throw new Error(`Two features have a screen "${id}"`);
    Object.assign(all, table);
  }
  return all;
}

/** The gallery is not part of a store build: both conditions are constants there and the import disappears. */
const workshop: readonly ScreenTable[] =
  __DEV__ || process.env.EXPO_PUBLIC_HARNESS === '1'
    ? [(require('./gallery/index.ts') as typeof import('./gallery/index.ts')).screens]
    : [];

export const screens: ScreenTable = merge([...FEATURES, ...workshop]);
