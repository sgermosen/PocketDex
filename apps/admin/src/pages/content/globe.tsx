/** One globe: how it looks, its rule, and all stages with goals, rewards and story. */
import type { RealmDef, Species, StageDef, StoryBeat } from '@game/core';
import { describeGrants } from '../../lib/grants.ts';
import { globeName, speciesName, title } from '../../lib/names.ts';
import { describeObjective } from '../../lib/objectives.ts';
import { SkyPicture } from '../../parts/sky-picture.tsx';
import { SpeciesDot } from '../../parts/species-dot.tsx';
import { Badge } from '../../ui/badge.tsx';
import { ButtonLink } from '../../ui/button.tsx';
import { Card, Pairs } from '../../ui/card.tsx';
import { Id } from '../../ui/copy.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Empty } from '../../ui/states.tsx';
import type { BrowserProps } from './content.tsx';
import { t } from './texts.ts';

export function GlobePage({ id, raw, linkTo }: BrowserProps & { id: string }) {
  const globe = raw.realms.find((r) => r.id === id);
  const back = { href: linkTo(['globes']), label: t.allGlobes };
  if (!globe) {
    return (
      <>
        <PageHead title={t.tabs.globes} back={back} />
        <Card flush>
          <Empty icon="search" title={t.noGlobe} action={<ButtonLink href={back.href}>{t.allGlobes}</ButtonLink>}>
            {t.noGlobeText}
          </Empty>
        </Card>
      </>
    );
  }
  const creatures = raw.species.filter((s) => s.realm === id);
  return (
    <>
      <PageHead title={globe.name} back={back} text={globe.description} />
      <div className="grid profile">
        <Card title={t.stages} text={t.stagesText}>
          <Story name={t.introOf} beats={globe.intro} />
          <ol className="quest-path stage-path">
            {globe.stages.map((stage, i) => (
              <Stage key={stage.id} stage={stage} index={i} />
            ))}
          </ol>
          <Story name={t.outroOf} beats={globe.outro} />
        </Card>
        <div className="stack side-by-side">
          <Facts globe={globe} linkTo={linkTo} />
          <Inhabitants creatures={creatures} linkTo={linkTo} />
        </div>
      </div>
    </>
  );
}

function Stage({ stage, index }: { stage: StageDef; index: number }) {
  const lines: Array<[string, string]> = [
    [t.goals, stage.goals.map(describeObjective).join(', ')],
    [t.bonus, (stage.bonus ?? []).map(describeObjective).join(', ')],
    [t.foes, (stage.match?.foes ?? []).map((f) => t.foe(speciesName(f.speciesId), f.level)).join(', ')],
    [t.rewards, describeGrants([...stage.rewards, ...(stage.bonusRewards ?? [])])],
  ];
  return (
    <li>
      <span className="quest-number" aria-hidden="true">
        {index + 1}
      </span>
      <div className="grow">
        <div className="row row-wrap" style={{ gap: 10 }}>
          <h3>{stage.title}</h3>
          <Badge tone={stage.kind === 'guardian' ? 'warn' : 'plain'}>{t.stageKinds[stage.kind]}</Badge>
        </div>
        <dl className="stage-facts">
          {lines
            .filter(([, text]) => text)
            .map(([name, text]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
        </dl>
        <Story name={t.storyOf} beats={[...(stage.intro ?? []), ...(stage.outro ?? [])]} />
      </div>
    </li>
  );
}

function Story({ name, beats }: { name: string; beats: readonly StoryBeat[] }) {
  if (!beats.length) return null;
  return (
    <details className="story">
      <summary>{name}</summary>
      <dl>
        {beats.map((beat, i) => (
          <div key={i}>
            <dt>{title(speciesName(beat.speaker))}</dt>
            <dd>{beat.text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Facts({ globe, linkTo }: { globe: RealmDef; linkTo: BrowserProps['linkTo'] }) {
  const { theme } = globe;
  return (
    <section className="card globe-facts">
      <SkyPicture sky={theme.sky} particles={theme.particles} ground={theme.ground} />
      <Pairs
        list={[
          [t.elements, globe.elements.map(title).join(', ')],
          [t.rule, t.rules[globe.rule]],
          [
            t.guardian,
            <a key="guardian" href={linkTo(['creatures', globe.guardian])}>
              {speciesName(globe.guardian)}
            </a>,
          ],
          [t.opensAfter, globe.unlockAfter ? globeName(globe.unlockAfter) : t.fromStart],
          [t.well, globe.wellName],
          [t.id, <Id key="id" value={globe.id} />],
        ]}
      />
    </section>
  );
}

const Inhabitants = ({ creatures, linkTo }: { creatures: readonly Species[]; linkTo: BrowserProps['linkTo'] }) => (
  <Card title={`${t.creaturesOf} (${creatures.length})`}>
    <ul className="chips">
      {creatures.map((s) => (
        <li key={s.id}>
          <a className="chip" href={linkTo(['creatures', s.id])}>
            <SpeciesDot id={s.id} />
            {s.name}
          </a>
        </li>
      ))}
    </ul>
  </Card>
);
