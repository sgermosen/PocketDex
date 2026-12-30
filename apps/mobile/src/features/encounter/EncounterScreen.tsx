import { useEffect, useState } from 'react';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Meeting } from './Meeting.tsx';

/** Somebody sits in the Mist. The rules know who it is; without them there is nothing to see here. */
export function EncounterScreen() {
  const [met] = useState(() => {
    const { player, content } = useGame.getState();
    const species = player.encounter ? content.speciesById.get(player.encounter.speciesId) : undefined;
    return player.encounter && species ? { first: player.encounter, species: species.id } : null;
  });
  useEffect(() => {
    if (met) return;
    // somebody from a newer version of the album: it waits outside until this phone knows it as well
    useGame.getState().run({ type: 'purify.leave' });
    nav.back();
  }, [met]);
  const species = useGame((g) => (met ? g.content.speciesById.get(met.species) : undefined));
  return met && species ? <Meeting first={met.first} species={species} /> : null;
}
