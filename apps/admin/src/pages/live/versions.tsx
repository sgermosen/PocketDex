/** Which app is in the stores, and which one is too old for our server. */
import type { AppVersions, DevicePlatform } from '@game/core';
import { compareVersions, isVersion } from '@game/core';
import { putVersions } from '../../live/config.ts';
import { PLATFORM_NAMES } from '../../live/diff.ts';
import { Card, Pairs } from '../../ui/card.tsx';
import { TextField } from '../../ui/field.tsx';
import type { PartProps } from './live.tsx';
import { versionTexts as t } from './texts.ts';

const STORES: readonly DevicePlatform[] = ['ios', 'android'];
const NOTHING: AppVersions = { newest: '', oldest: '' };

export function Versions({ live, edit }: PartProps) {
  return (
    <>
      <Card title={t.title} text={t.text}>
        {STORES.map((store) => (
          <StoreRow
            key={store}
            store={store}
            versions={live.apps[store] ?? NOTHING}
            onChange={(versions) => edit((old) => putVersions(old, store, versions))}
          />
        ))}
      </Card>
      <Card title={t.when}>
        <Pairs
          list={[
            [t.newest, t.whenNewest],
            [t.oldest, t.whenOldest],
          ]}
        />
      </Card>
    </>
  );
}

/** What families notice of these two numbers. */
function meaning({ newest, oldest }: AppVersions): string {
  if (!newest && !oldest) return t.nobody;
  if (!isVersion(newest) || !isVersion(oldest) || compareVersions(oldest, newest) > 0) return t.unclear;
  return compareVersions(oldest, newest) === 0 ? t.onlyNewest(newest) : t.both(newest, oldest);
}

function StoreRow({
  store,
  versions,
  onChange,
}: {
  store: DevicePlatform;
  versions: AppVersions;
  onChange: (versions: AppVersions) => void;
}) {
  const { newest, oldest } = versions;
  const used = !!newest || !!oldest;
  const field = (key: keyof AppVersions, problem: string | undefined) => (
    <TextField
      label={t[key]}
      aria-label={`${t[key]}: ${PLATFORM_NAMES[store]}`}
      value={versions[key]}
      onChange={(text) => onChange({ ...versions, [key]: text.trim() })}
      inputMode="decimal"
      placeholder={t.example}
      spellCheck={false}
      autoComplete="off"
      error={used && !isVersion(versions[key]) ? t.form : problem}
    />
  );
  const isAbove = isVersion(newest) && isVersion(oldest) && compareVersions(oldest, newest) > 0;
  return (
    <div className="setting version-row">
      <div className="setting-text">
        <h3>{PLATFORM_NAMES[store]}</h3>
        <p>{meaning(versions)}</p>
      </div>
      <div className="version-fields">
        {field('newest', undefined)}
        {field('oldest', isAbove ? t.above : undefined)}
      </div>
    </div>
  );
}
