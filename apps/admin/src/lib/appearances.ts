/** Finds every place where a creature is used, so that an operator knows what a change would touch. */
import type { Grant, Objective, RawContent, StageDef } from '@game/core';
import type { PageName } from '../hooks/use-route.ts';

export interface Appearance {
  where: string;
  as: string;
  /** Address within the console: page and parts. */
  link: [page: PageName, ...parts: string[]];
}

const givesIt = (grants: readonly Grant[] | undefined, id: string): boolean =>
  !!grants?.some((g) => 'speciesId' in g && g.speciesId === id);
const wantsIt = (goals: readonly Objective[] | undefined, id: string): boolean =>
  !!goals?.some((o) => o.kind === 'purify' && o.speciesId === id);

function inStage(stage: StageDef, id: string): string[] {
  return [
    ...(stage.match?.foes.some((f) => f.speciesId === id) ? ['takes part in the Cheer-Off'] : []),
    ...(wantsIt([...stage.goals, ...(stage.bonus ?? [])], id) ? ['is the goal'] : []),
    ...(givesIt([...stage.rewards, ...(stage.bonusRewards ?? [])], id) ? ['is a reward'] : []),
    ...([...(stage.intro ?? []), ...(stage.outro ?? [])].some((b) => b.speaker === id) ? ['speaks'] : []),
  ];
}

export function appearancesOf(id: string, raw: RawContent): Appearance[] {
  const found: Appearance[] = [];
  for (const realm of raw.realms) {
    if (realm.guardian === id)
      found.push({ where: realm.name, as: 'is the guardian', link: ['content', 'globes', realm.id] });
    realm.stages.forEach((stage, i) => {
      for (const as of inStage(stage, id))
        found.push({
          where: `${realm.name}, stage ${i + 1}: ${stage.title}`,
          as,
          link: ['content', 'globes', realm.id],
        });
    });
  }
  for (const festival of raw.events) {
    for (const quest of festival.quests) {
      const as = givesIt(quest.rewards, id) ? 'is a reward' : wantsIt([quest.objective], id) ? 'is the goal' : '';
      if (as) found.push({ where: `${festival.name}: ${quest.title}`, as, link: ['live', 'festivals', festival.id] });
    }
  }
  for (const quest of raw.quests) {
    const as = givesIt(quest.rewards, id) ? 'is a reward' : wantsIt([quest.objective], id) ? 'is the goal' : '';
    if (as) found.push({ where: `Quest: ${quest.title}`, as, link: ['content', 'quests'] });
  }
  for (const offer of raw.offers) {
    if (givesIt(offer.grants, id))
      found.push({ where: `Offer: ${offer.name}`, as: 'is inside', link: ['content', 'offers'] });
  }
  for (const pool of raw.seedPools) {
    if (pool.species.includes(id))
      found.push({ where: `Dream seed: ${pool.name}`, as: 'can grow out of it', link: ['content', 'items'] });
  }
  if (raw.starters.includes(id))
    found.push({
      where: 'Beginning of the game',
      as: 'can be chosen as the first friend',
      link: ['content', 'creatures', id],
    });
  return found;
}
