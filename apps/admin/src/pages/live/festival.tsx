/** One festival: the form on the left, how it looks and what the check says on the right. */

import type { ContentProblem } from '@game/content';
import { rawContent } from '@game/content';
import type { EventDef, LiveConfig } from '@game/core';
import { useDeferredValue, useMemo, useState } from 'react';
import { useMay } from '../../api/context.tsx';
import { go, hrefOf } from '../../hooks/use-route.ts';
import { checkDraft } from '../../live/check.ts';
import { byId, dropFestival, festivalsOf, putFestival } from '../../live/config.ts';
import { stateOf } from '../../live/festival.ts';
import type { NamedProblem } from '../../live/problems.ts';
import { nameProblem } from '../../live/problems.ts';
import { Button, ButtonLink } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { ConfirmDialog } from '../../ui/dialog.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Empty, Note } from '../../ui/states.tsx';
import { FestivalForm } from './festival-form.tsx';
import { OriginBadge, StateBadge } from './festivals.tsx';
import type { PartProps } from './live.tsx';
import { FestivalPoster } from './poster.tsx';
import { QuestPath } from './quests.tsx';
import { ProblemNote } from './review.tsx';
import { t } from './texts.ts';

const back = { href: hrefOf('live'), label: t.back };

export function FestivalPage({ id, live, edit }: PartProps & { id: string }) {
  const festival = byId(festivalsOf(rawContent, live), id);
  const canEdit = useMay()('PUT /admin/api/live');
  const [asking, setAsking] = useState(false);
  if (!festival) {
    return (
      <>
        <PageHead title={t.tabs.festivals} back={back} />
        <Card flush>
          <Empty icon="search" title={t.gone} action={<ButtonLink href={back.href}>{t.back}</ButtonLink>}>
            {t.goneText}
          </Empty>
        </Card>
      </>
    );
  }
  const shipped = !!byId(rawContent.events, id);
  const changed = !!byId(live.events, id);
  const change = (next: EventDef): void => edit((old) => putFestival(old, next, rawContent));
  const name = festival.name || festival.id;
  return (
    <>
      <PageHead
        title={name}
        back={back}
        text={
          <span className="row row-wrap" style={{ gap: 8 }}>
            <StateBadge state={stateOf(festival, live, Date.now())} />
            <OriginBadge festival={festival} live={live} />
            <code className="small">{id}</code>
          </span>
        }
      >
        {canEdit && changed && (
          <Button icon={shipped ? 'undo' : 'trash'} onClick={() => setAsking(true)}>
            {shipped ? t.reset : t.delete}
          </Button>
        )}
      </PageHead>
      <div className="grid festival">
        <fieldset disabled={!canEdit} className="stack side-by-side">
          {!canEdit && <Note>{t.readOnly}</Note>}
          <FestivalForm festival={festival} onChange={change} />
          <QuestPath festival={festival} live={live} onChange={change} canEdit={canEdit} />
        </fieldset>
        <Aside festival={festival} live={live} />
      </div>
      {asking && (
        <ConfirmDialog
          title={shipped ? t.resetTitle(name) : t.deleteTitle(name)}
          kind="danger"
          confirm={shipped ? t.reset : t.delete}
          effects={[
            { icon: shipped ? 'undo' : 'trash', text: shipped ? t.resetEffects.goes : t.deleteEffects.goes },
            { icon: 'live', text: shipped ? t.resetEffects.comes : t.deleteEffects.rewards },
          ]}
          onConfirm={async () => {
            edit((old) => dropFestival(old, id, rawContent));
            if (!shipped) go(back.href);
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

/** Only what the check says about this festival. */
function problemsOf(live: LiveConfig, id: string): { errors: NamedProblem[]; warnings: NamedProblem[] } {
  const festivals = festivalsOf(rawContent, live);
  const mine = (problems: readonly ContentProblem[]): NamedProblem[] =>
    problems.map((p) => nameProblem(p, festivals)).filter((p) => p.festival?.id === id);
  const all = checkDraft(live, rawContent, Date.now());
  return { errors: mine(all.errors), warnings: mine(all.warnings) };
}

function Aside({ festival, live }: { festival: EventDef; live: LiveConfig }) {
  // The check reads all texts of the game. Typing goes first, the check follows a moment later.
  const later = useDeferredValue(live);
  const { errors, warnings } = useMemo(() => problemsOf(later, festival.id), [later, festival.id]);
  return (
    <aside className="stack festival-aside">
      <section>
        <h2 className="preview-title">{t.preview}</h2>
        <FestivalPoster festival={festival} />
      </section>
      <section aria-live="polite">
        <h2 className="preview-title">{t.checks}</h2>
        {errors.length > 0 && <ProblemNote tone="bad" title={t.errorsTitle(errors.length)} problems={errors} />}
        {warnings.length > 0 && (
          <ProblemNote tone="warn" title={t.warningsTitle(warnings.length)} problems={warnings} />
        )}
        {!errors.length && !warnings.length && <Note tone="good">{t.checksFine}</Note>}
      </section>
    </aside>
  );
}
