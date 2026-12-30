/** The path of quests of a festival: a list that opens one quest at a time for editing. */

import { rawContent } from '@game/content';
import type { EventDef, LiveConfig, QuestDef } from '@game/core';
import { useState } from 'react';
import { describeGrants, FESTIVAL_REWARDS } from '../../lib/grants.ts';
import { describeObjective } from '../../lib/objectives.ts';
import { festivalsOf } from '../../live/config.ts';
import { addQuest, moveQuest, orderedQuests, withQuests } from '../../live/festival.ts';
import { GrantEditor } from '../../parts/grant-editor.tsx';
import { Button, IconButton } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { TextArea, TextField } from '../../ui/field.tsx';
import { Empty } from '../../ui/states.tsx';
import { ObjectiveEditor } from './objective-editor.tsx';
import { t } from './texts.ts';

const ROOM = { title: 34, text: 90 } as const;

export function QuestPath({
  festival,
  live,
  onChange,
  canEdit,
}: {
  festival: EventDef;
  live: LiveConfig;
  onChange: (festival: EventDef) => void;
  canEdit: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const quests = orderedQuests(festival);
  const put = (quest: QuestDef): void =>
    onChange(
      withQuests(
        festival,
        quests.map((q) => (q.id === quest.id ? quest : q)),
      ),
    );
  const add = (): void => {
    const taken = [...rawContent.quests, ...festivalsOf(rawContent, live).flatMap((e) => e.quests)].map((q) => q.id);
    const next = addQuest(festival, taken);
    onChange(next);
    setOpen(next.quests.at(-1)!.id);
  };
  const addButton = canEdit && (
    <Button small icon="plus" onClick={add}>
      {t.addQuest}
    </Button>
  );
  return (
    <Card title={t.path} text={t.pathText} action={quests.length > 0 && addButton}>
      {quests.length ? (
        <ol className="quest-path">
          {quests.map((quest, i) => (
            <li key={quest.id}>
              <span className="quest-number" aria-hidden="true">
                {i + 1}
              </span>
              <div className="grow">
                <div className="quest-line">
                  <div className="grow">
                    <h3>{quest.title || t.questNumber(i + 1)}</h3>
                    <p className="muted small">
                      {describeObjective(quest.objective)} · {describeGrants(quest.rewards)}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="row" style={{ gap: 0 }}>
                      <IconButton
                        icon="up"
                        label={`${t.moveUp}: ${quest.title}`}
                        disabled={i === 0}
                        onClick={() => onChange(moveQuest(festival, i, -1))}
                      />
                      <IconButton
                        icon="down"
                        label={`${t.moveDown}: ${quest.title}`}
                        disabled={i === quests.length - 1}
                        onClick={() => onChange(moveQuest(festival, i, 1))}
                      />
                      <IconButton
                        icon="trash"
                        label={`${t.removeQuest}: ${quest.title}`}
                        onClick={() =>
                          onChange(
                            withQuests(
                              festival,
                              quests.filter((q) => q !== quest),
                            ),
                          )
                        }
                      />
                      <Button
                        kind="quiet"
                        small
                        aria-expanded={open === quest.id}
                        onClick={() => setOpen(open === quest.id ? null : quest.id)}
                      >
                        {open === quest.id ? t.closeQuest : t.editQuest}
                      </Button>
                    </div>
                  )}
                </div>
                {open === quest.id && <QuestForm quest={quest} festival={festival} onChange={put} />}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <Empty icon="star" title={t.noQuests} action={addButton || undefined} />
      )}
    </Card>
  );
}

const QuestForm = ({
  quest,
  festival,
  onChange,
}: {
  quest: QuestDef;
  festival: EventDef;
  onChange: (quest: QuestDef) => void;
}) => (
  <div className="quest-form stack">
    <TextField
      label={t.questTitle}
      value={quest.title}
      max={ROOM.title}
      onChange={(title) => onChange({ ...quest, title })}
      autoFocus
    />
    <TextArea
      label={t.questText}
      value={quest.text}
      max={ROOM.text}
      rows={2}
      onChange={(text) => onChange({ ...quest, text })}
    />
    <ObjectiveEditor
      objective={quest.objective}
      festival={festival}
      onChange={(objective) => onChange({ ...quest, objective })}
    />
    <fieldset>
      <legend className="field-label" style={{ marginBottom: 8 }}>
        {t.rewards}
      </legend>
      <GrantEditor
        grants={quest.rewards}
        onChange={(rewards) => onChange({ ...quest, rewards })}
        types={FESTIVAL_REWARDS}
        showProblems
      />
    </fieldset>
  </div>
);
