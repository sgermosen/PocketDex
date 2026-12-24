/** Read-only view of what the app was shipped with. The data is part of the console itself, so this page asks no server. */

import { rawContentIn, translations } from '@game/content';
import type { RawContent } from '@game/core';
import { go, hrefOf, setQuery, usePlace } from '../../hooks/use-route.ts';
import { SelectField } from '../../ui/field.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Tabs } from '../../ui/tabs.tsx';
import { CreaturePage } from './creature.tsx';
import { CreatureTable } from './creatures.tsx';
import { GlobePage } from './globe.tsx';
import { Globes } from './globes.tsx';
import { t } from './texts.ts';
import { ItemTable, LookTable, OfferTable, QuestTable } from './things.tsx';

/** The texts that are shown, and links that keep the language. */
export interface BrowserProps {
  raw: RawContent;
  linkTo: (parts: readonly string[], query?: Record<string, string | undefined>) => string;
}

type TabName = keyof typeof t.tabs;

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
const LANGUAGES = ['en', ...Object.keys(translations)].map((value) => ({
  value,
  label: languageNames.of(value) ?? value,
}));

export default function ContentPage() {
  const { parts, query } = usePlace();
  const [part, id] = parts;
  const language = LANGUAGES.some((l) => l.value === query.lang) ? query.lang! : 'en';
  const lang = language === 'en' ? undefined : language;
  const props: BrowserProps = {
    raw: rawContentIn(language),
    linkTo: (to, more = {}) => hrefOf('content', to, { ...more, lang }),
  };
  if (part === 'creatures' && id) return <CreaturePage key={id} id={id} {...props} />;
  if (part === 'globes' && id) return <GlobePage key={id} id={id} {...props} />;
  const tab = (part && part in t.tabs ? part : 'creatures') as TabName;
  return (
    <>
      <PageHead title={t.title} text={t.text}>
        {LANGUAGES.length > 1 && (
          <div className="language-choice">
            <SelectField
              label={t.language}
              value={language}
              options={LANGUAGES}
              onChange={(value) => setQuery({ lang: value === 'en' ? undefined : value })}
            />
          </div>
        )}
      </PageHead>
      <Tabs<TabName>
        label={t.tabsLabel}
        value={tab}
        onChange={(value) => go(props.linkTo(value === 'creatures' ? [] : [value]))}
        tabs={(Object.keys(t.tabs) as TabName[]).map((value) => ({ value, label: t.tabs[value] }))}
      >
        <div className="stack side-by-side">
          {tab === 'creatures' && <CreatureTable {...props} />}
          {tab === 'globes' && <Globes {...props} />}
          {tab === 'items' && <ItemTable {...props} />}
          {tab === 'looks' && <LookTable {...props} />}
          {tab === 'offers' && <OfferTable {...props} />}
          {tab === 'quests' && <QuestTable {...props} />}
        </div>
      </Tabs>
    </>
  );
}
