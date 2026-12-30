import type { LiveConfig } from '@game/core';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useMay } from '../../api/context.tsx';
import { go, hrefOf, usePlace } from '../../hooks/use-route.ts';
import { useDraft } from '../../live/draft-context.tsx';
import { Button } from '../../ui/button.tsx';
import { ConfirmDialog } from '../../ui/dialog.tsx';
import { Icon } from '../../ui/icon.tsx';
import { PageHead } from '../../ui/page.tsx';
import { FailureNote, LoadView } from '../../ui/states.tsx';
import { Tabs } from '../../ui/tabs.tsx';
import { useToast } from '../../ui/toast.tsx';
import { RestingCreatures } from './creatures.tsx';
import { FestivalPage } from './festival.tsx';
import { Festivals } from './festivals.tsx';
import { Messages } from './messages.tsx';
import { Numbers } from './numbers.tsx';
import { ReviewDialog } from './review.tsx';
import { Shop } from './shop.tsx';
import { t } from './texts.ts';
import { Versions } from './versions.tsx';

export type Edit = (change: (old: LiveConfig) => LiveConfig) => void;
export interface PartProps {
  live: LiveConfig;
  edit: Edit;
}

type TabName = keyof typeof t.tabs;

export default function LivePage() {
  const { parts } = usePlace();
  const { load, draft, published, edit } = useDraft();
  const canEdit = useMay()('PUT /admin/api/live');
  const [part, id] = parts;
  if (!draft || !published) {
    return (
      <>
        <PageHead title={t.title} text={t.text} />
        <div className="card card-flush">
          <LoadView load={load}>{() => null}</LoadView>
        </div>
      </>
    );
  }
  const props: PartProps = { live: draft, edit };
  const tab = (part && part in t.tabs ? part : 'festivals') as TabName;
  if (tab === 'festivals' && id) {
    return (
      <WithDraftBar canEdit={canEdit}>
        <FestivalPage key={id} id={id} {...props} />
      </WithDraftBar>
    );
  }
  return (
    <WithDraftBar canEdit={canEdit}>
      <PageHead title={t.title} text={canEdit ? t.text : t.textReadOnly}>
        <span className="muted small">{t.version(published.version)}</span>
      </PageHead>
      <Tabs<TabName>
        label={t.tabsLabel}
        value={tab}
        onChange={(value) => go(hrefOf('live', value === 'festivals' ? [] : [value]))}
        tabs={(Object.keys(t.tabs) as TabName[]).map((value) => ({ value, label: t.tabs[value] }))}
      >
        {/* Disables every control at once for people who may only look. */}
        <fieldset disabled={!canEdit} className="stack side-by-side">
          {tab === 'festivals' && <Festivals {...props} canEdit={canEdit} />}
          {tab === 'messages' && <Messages {...props} canEdit={canEdit} />}
          {tab === 'shop' && <Shop {...props} />}
          {tab === 'creatures' && <RestingCreatures {...props} canEdit={canEdit} />}
          {tab === 'numbers' && <Numbers {...props} canEdit={canEdit} />}
          {tab === 'versions' && <Versions {...props} />}
        </fieldset>
      </Tabs>
    </WithDraftBar>
  );
}

/** The bar with unpublished changes stays in sight on every part of the live pages. */
function WithDraftBar({ canEdit, children }: { canEdit: boolean; children: ReactNode }) {
  const { load, changes, discard } = useDraft();
  const toast = useToast();
  const [dialog, setDialog] = useState<'review' | 'discard' | null>(null);
  const count = changes.length;
  return (
    <>
      {load.failure && (
        <div style={{ marginBottom: 16 }}>
          <FailureNote failure={load.failure} onRetry={load.reload} />
        </div>
      )}
      {children}
      {canEdit && count > 0 && (
        <div className="draft-bar" role="status">
          <Icon name="edit" />
          <p className="grow">
            <strong>{t.waiting(count)}</strong> <span className="muted">{t.waitingText(count)}</span>
          </p>
          <Button kind="quiet" onClick={() => setDialog('discard')}>
            {t.discard}
          </Button>
          <Button kind="primary" onClick={() => setDialog('review')}>
            {t.review}
          </Button>
        </div>
      )}
      {dialog === 'review' && <ReviewDialog onClose={() => setDialog(null)} />}
      {dialog === 'discard' && (
        <ConfirmDialog
          title={t.discardTitle}
          kind="danger"
          confirm={t.discardConfirm}
          effects={[
            { icon: 'trash', tone: 'bad', text: t.discardEffects.lost(count) },
            { icon: 'live', text: t.discardEffects.stays },
          ]}
          onConfirm={async () => {
            discard();
            toast.good(t.discarded);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
