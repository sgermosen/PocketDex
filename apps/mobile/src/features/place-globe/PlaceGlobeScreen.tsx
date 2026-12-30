/**
 * A grown-up puts the globe over the own streets. This is the only screen that ever knows where a family lives, and it forgets it when it is
 * closed: the place goes into the secure storage of this phone, and nothing but the numbers of large squares of the map goes out.
 */
import type { LatLng } from '@game/core';
import { BALANCE } from '@game/core';
import { useEffect, useState } from 'react';
import { askGrownUp, useLeaveGuard } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { realTimers } from '../../services/shared/timing.ts';
import { useDevice } from '../../state/index.ts';
import { ask, FirstMoments, problemText, tell, toast, useText } from '../../ui/index.ts';
import { ReadCode, ShowCode } from './CopyGlobe.tsx';
import type { FindTownProps } from './FindTown.tsx';
import { FindTown } from './FindTown.tsx';
import { First } from './First.tsx';
import { Here } from './Here.tsx';
import type { MapPageProps } from './MapPage.tsx';
import { MapPage } from './MapPage.tsx';
import { onTheMap } from './placing.ts';
import type { Place } from './put.ts';
import { put } from './put.ts';
import { createSquares } from './squares.ts';

/** Where somebody is on the way, and what that page has to know. */
type Stop = { id: number } & (
  | { on: 'first' | 'here' | 'show' | 'read' }
  | { on: 'town'; because: FindTownProps['because'] }
  | ({ on: 'map' } & Place & Pick<MapPageProps, 'stands' | 'moved'>)
);
type NewStop = Stop extends infer S ? (S extends Stop ? Omit<S, 'id'> : never) : never;

let ids = 0;
const stop = (which: NewStop): Stop => ({ ...which, id: ++ids }) as Stop;
const onMap = (place: Place, stands: MapPageProps['stands'] = 'no', moved = false): NewStop => ({
  on: 'map',
  center: place.center,
  radiusM: place.radiusM,
  stands,
  moved,
});

export function PlaceGlobeScreen() {
  const t = useText();
  const [squares] = useState(() =>
    createSquares({ load: (id) => useDevice.getState().lookAround(id), timers: realTimers }),
  );
  useEffect(
    () =>
      services.net.onOnline((online) => {
        if (online) squares.again();
      }),
    [squares],
  );
  /** With a globe the map comes first. */
  const start = (): Stop[] => {
    const { globe } = useDevice.getState();
    return [stop(globe ? onMap(globe) : { on: 'first' })];
  };
  const [way, setWay] = useState(start);
  const here = way.at(-1)!;
  const go = (to: NewStop): void =>
    setWay((all) => [
      // whoever comes back to the globe does not see it come down once more
      ...all.map((one) => (one.on === 'map' && one.stands === 'now' ? { ...one, stands: 'already' as const } : one)),
      stop(to),
    ]);
  /** Two quick ones can come before the first of them is drawn, and there is always a page left. */
  const back = (): void => setWay((all) => (all.length > 1 ? all.slice(0, -1) : all));
  /** The way back leads past the page that is there now: it would ask at once again. */
  const instead = (to: NewStop): void => setWay((all) => [...all.slice(0, -1), stop(to)]);
  useLeaveGuard(
    way.length > 1
      ? () => {
          back();
          return false;
        }
      : null,
  );

  const mapAt = (center: LatLng): NewStop =>
    onMap({ center: onTheMap(center), radiusM: useDevice.getState().globe?.radiusM ?? BALANCE.reach.defaultGlobeM });
  const place = async (where: Place): Promise<void> => {
    const old = useDevice.getState().globe;
    try {
      const outcome = await put({ device: useDevice, askGrownUp }, where, squares.packs());
      if (outcome === 'closed') return;
      if (outcome === 'stands') {
        const { id } = here;
        // the page stays the same one: the glass comes down where it has been all the time
        // who has copied it needs to tell nobody: the other phone has it already
        setWay([{ ...onMap(where, 'now', old !== null && !where.salt), id } as Stop]);
        return;
      }
      // behind these words the map shows already where it stays
      if (old) setWay(start());
      const read = tell({
        icon: 'place-globe',
        title: t(old ? 'placeGlobe.enough.title' : 'placeGlobe.enough.none'),
        text: t('placeGlobe.enough.text'),
        grownUp: true,
      });
      // a camera looks on only after that. On the map no wheel turns behind these words
      if (here.on === 'read') await read;
    } catch (error) {
      toast({ text: problemText(t, error) });
    }
  };
  const takeAway = async (): Promise<void> => {
    const yes = await ask({
      icon: 'place-globe',
      title: t('placeGlobe.away.ask'),
      text: t('placeGlobe.away.text'),
      yes: { label: t('placeGlobe.away.yes'), icon: 'sign-trash', kind: 'danger' },
      no: true,
      grownUp: true,
    });
    if (!yes) return;
    try {
      await useDevice.getState().removeGlobe();
    } catch (error) {
      return toast({ text: problemText(t, error) });
    }
    setWay([stop({ on: 'first' })]);
    await tell({
      icon: 'place-globe',
      title: t('placeGlobe.away.title'),
      text: t('placeGlobe.away.done'),
      grownUp: true,
    });
  };

  const toTown = (because: FindTownProps['because']) => (): void => go({ on: 'town', because });
  const page = (): React.JSX.Element => {
    switch (here.on) {
      case 'first':
        return <First onHere={() => go({ on: 'here' })} onTown={toTown('asked')} onCopy={() => go({ on: 'read' })} />;
      case 'here':
        return (
          <Here
            onFound={(center) => instead(mapAt(center))}
            onNothing={(because) => instead({ on: 'town', because })}
            onTown={toTown('asked')}
          />
        );
      case 'town':
        return (
          <FindTown
            because={here.because}
            onChosen={(center) => go(mapAt(center))}
            onAllowed={() => instead({ on: 'here' })}
          />
        );
      case 'show':
        return <ShowCode />;
      case 'read':
        return <ReadCode onGlobe={place} onWithout={back} />;
      case 'map':
        return (
          <MapPage
            key={here.id}
            center={here.center}
            radiusM={here.radiusM}
            stands={here.stands}
            moved={here.moved}
            squares={squares}
            onPlace={place}
            onLeave={() => setWay(start())}
            onElsewhere={() => go({ on: 'first' })}
            onShow={() => go({ on: 'show' })}
            onCopy={() => go({ on: 'read' })}
            onAway={() => void takeAway()}
          />
        );
    }
  };
  return (
    <>
      {page()}
      {/* the pages of this screen take each other's place: on "Place it here" follows "To the globe" */}
      <FirstMoments key={`${here.id} ${here.on === 'map' && here.stands}`} />
    </>
  );
}
