/** One creature: its texts, its facts, its Glow-Up family and everywhere it is used. */
import type { Species } from '@game/core';
import { SOFT_SPOTS } from '@game/core';
import { Meter } from '../../charts/small.tsx';
import { go, hrefOf } from '../../hooks/use-route.ts';
import { appearancesOf } from '../../lib/appearances.ts';
import { number } from '../../lib/format.ts';
import { homeOf, itemName, title } from '../../lib/names.ts';
import { useDraft } from '../../live/draft-context.tsx';
import { RarityName } from '../../parts/rarity.tsx';
import { SpeciesDot } from '../../parts/species-dot.tsx';
import { ButtonLink, IconButton } from '../../ui/button.tsx';
import { Card, Pairs } from '../../ui/card.tsx';
import { Id } from '../../ui/copy.tsx';
import { Icon } from '../../ui/icon.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Empty, Note } from '../../ui/states.tsx';
import type { BrowserProps } from './content.tsx';
import { lastCreatureList } from './creatures.tsx';
import { t } from './texts.ts';

/** Largest base value that content may use. */
const STRONGEST = 120;

export function CreaturePage({ id, raw, linkTo }: BrowserProps & { id: string }) {
  const index = raw.species.findIndex((s) => s.id === id);
  const species = raw.species[index];
  const resting = useDraft().published?.disabledSpecies.includes(id);
  const back = { href: lastCreatureList() ?? linkTo([]), label: t.allCreatures };
  if (!species) {
    return (
      <>
        <PageHead title={t.tabs.creatures} back={back} />
        <Card flush>
          <Empty icon="search" title={t.gone} action={<ButtonLink href={back.href}>{t.allCreatures}</ButtonLink>}>
            {t.goneText}
          </Empty>
        </Card>
      </>
    );
  }
  const step = (by: 1 | -1) => raw.species[index + by];
  const open = (next: Species | undefined) => () => next && go(linkTo(['creatures', next.id]));
  return (
    <>
      <PageHead
        title={species.name}
        back={back}
        text={
          <>
            {t.number} {species.no}, {homeOf(species)}
          </>
        }
      >
        <IconButton icon="left" label={t.previous} disabled={!step(-1)} onClick={open(step(-1))} />
        <IconButton icon="right" label={t.next} disabled={!step(1)} onClick={open(step(1))} />
      </PageHead>
      <div className="grid profile">
        <div className="stack side-by-side">
          {resting && (
            <Note tone="warn" title={t.resting}>
              <p>{t.restingText}</p>
            </Note>
          )}
          <Texts species={species} />
          <Family species={species} raw={raw} linkTo={linkTo} />
          <Places species={species} raw={raw} linkTo={linkTo} />
        </div>
        <Facts species={species} />
      </div>
    </>
  );
}

function Texts({ species }: { species: Species }) {
  const texts: ReadonlyArray<readonly [string, string]> = [
    [t.mischief, species.mischief],
    [t.gift, species.gift],
    [t.askTogether, species.askTogether],
    [t.trick, `${species.trick.name} (${species.trick.id})`],
  ];
  return (
    <section className="card">
      <div className="creature-lead">
        <SpeciesDot id={species.id} size={76} />
        <div>
          <h2>{t.moment}</h2>
          <p>{species.moment}</p>
        </div>
      </div>
      <dl className="texts">
        {texts.map(([name, text]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Facts({ species: s }: { species: Species }) {
  const [first, second] = SOFT_SPOTS[s.element];
  return (
    <div className="stack side-by-side">
      <Card title={t.facts}>
        <Pairs
          list={[
            [t.element, title(s.element)],
            [t.mood, title(s.mood)],
            [t.rarity, <RarityName key="rarity" rarity={s.rarity} />],
            [
              t.needs,
              <span key="needs" className="two-lines">
                {t.needsHint(title(first.needs), title(second.needs))}
                <br />
                <span>
                  {first.because} {second.because}
                </span>
              </span>,
            ],
            [
              t.ownNeed,
              s.softSpot ? (
                <span key="own" className="two-lines">
                  {title(s.softSpot.needs)}
                  <br />
                  <span>{s.softSpot.because}</span>
                </span>
              ) : (
                t.noOwnNeed
              ),
            ],
            [t.ribbon, title(s.seal)],
            [t.treat, itemName(s.treat)],
            [t.ring, t.rings[s.ring]],
            [t.daypart, s.daypart ? t.dayparts[s.daypart] : t.anyTime],
            [t.how, t.roles[s.role ?? 'wild']],
            [
              t.colours,
              <span key="colours" className="row" style={{ gap: 12 }}>
                {s.tint.map((color) => (
                  <Swatch key={color} color={color} />
                ))}
              </span>,
            ],
            [t.id, <Id key="id" value={s.id} />],
          ]}
        />
      </Card>
      <Card title={t.strengths}>
        <dl className="strengths">
          {(Object.keys(t.strengthNames) as Array<keyof Species['stats']>).map((stat) => (
            <div key={stat}>
              <dt>{t.strengthNames[stat]}</dt>
              <dd>
                <Meter value={s.stats[stat] / STRONGEST} label={t.of(s.stats[stat], STRONGEST)} />
              </dd>
              <dd className="nums strong">{s.stats[stat]}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

export const Swatch = ({ color }: { color: string }) => (
  <span className="row" style={{ gap: 6 }}>
    <span className="swatch" style={{ background: color }} />
    <code className="small">{color}</code>
  </span>
);

/** The way from the first form to the last one, and what every step needs. */
function Family({ species, raw, linkTo }: BrowserProps & { species: Species }) {
  const forms = raw.species.filter((s) => s.line === species.line).sort((a, b) => a.stage - b.stage);
  return (
    <Card title={t.family}>
      {forms.length > 1 ? (
        <ol className="family">
          {forms.map((form) => (
            <li key={form.id}>
              <a href={linkTo(['creatures', form.id])} aria-current={form.id === species.id ? 'page' : undefined}>
                <SpeciesDot id={form.id} size={40} />
                <span className="strong">{form.name}</span>
              </a>
              {form.glowUp && (
                <span className="family-step">
                  <Icon name="right" size={18} />
                  <span>
                    {[
                      t.hearts(form.glowUp.hearts),
                      t.thread(number(form.glowUp.thread)),
                      form.glowUp.item ? itemName(form.glowUp.item) : '',
                      form.glowUp.when ? t.when[form.glowUp.when] : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">{t.single}</p>
      )}
    </Card>
  );
}

function Places({ species, raw, linkTo }: BrowserProps & { species: Species }) {
  const places = appearancesOf(species.id, raw);
  return (
    <Card title={t.places}>
      {places.length ? (
        <ul className="places">
          {places.map(({ where, as, link: [page, ...parts] }) => (
            <li key={`${where} ${as}`}>
              <a href={page === 'content' ? linkTo(parts) : hrefOf(page, parts)}>{where}</a>
              <span className="muted">{as}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t.noPlaces}</p>
      )}
    </Card>
  );
}
