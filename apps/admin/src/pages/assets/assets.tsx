import { useMemo, useState } from 'react';
import type { AssetFile, AssetManifest, AssetPack, SignedManifest } from '@game/core';
import { content, rawContent } from '@game/content';
import { useClient } from '../../api/context.tsx';
import type { Part } from '../../charts/small.tsx';
import { Meter, PartsBar } from '../../charts/small.tsx';
import type { Loaded } from '../../hooks/use-load.ts';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf, usePlace } from '../../hooks/use-route.ts';
import type { AssetKind } from '../../lib/asset-check.ts';
import { checkSignature, kindOfFile, sameList } from '../../lib/asset-check.ts';
import { bytes, dateTime, fromNow, number, percent } from '../../lib/format.ts';
import { ButtonLink } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { Id } from '../../ui/copy.tsx';
import { TextField } from '../../ui/field.tsx';
import { PageHead } from '../../ui/page.tsx';
import type { NoteTone } from '../../ui/states.tsx';
import { Empty, FailureNote, LoadView, Note, Skeleton } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Pager, RowLink, Table, useLocalPages } from '../../ui/table.tsx';
import { t } from './texts.ts';

const ASSET_KEY = import.meta.env.VITE_ASSET_KEY as string | undefined;

export default function AssetsPage() {
  const client = useClient();
  const { parts } = usePlace();
  const load = useLoad('assets', (signal) => client.call('GET /admin/api/assets', { signal }));
  const id = parts[0];
  if (id) return <PackPage key={id} id={id} load={load} />;
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <LoadView load={load}>
        {(manifest) =>
          manifest.packs.length ? (
            <div className="stack side-by-side">
              <Signature manifest={manifest} />
              <Summary manifest={manifest} />
              <Packs packs={manifest.packs} />
            </div>
          ) : (
            <Card flush>
              <Empty icon="package" title={t.none}>
                {t.noneText}
              </Empty>
            </Card>
          )
        }
      </LoadView>
    </>
  );
}

/** What the id of a pack stands for. */
function nameOf(id: string): { name: string; what: string } {
  if (id === 'core') return { name: t.core, what: t.coreText };
  const globe = content.realmById.get(id);
  if (globe) return { name: globe.name, what: t.globe };
  const festival = rawContent.events.find((e) => e.id === id);
  return festival ? { name: festival.name, what: t.festival } : { name: id, what: t.unknown };
}

const TONES: Record<keyof typeof t.states, NoteTone> = { valid: 'good', invalid: 'bad', unsigned: 'bad', noKey: 'info', notSupported: 'info' };

function Signature({ manifest }: { manifest: AssetManifest }) {
  const client = useClient();
  const load = useLoad(`signature|${manifest.version}`, async (signal) => {
    const signed: SignedManifest = await client.call('GET /v1/assets/manifest', { signal });
    return { state: await checkSignature(signed, ASSET_KEY), same: sameList(signed, manifest), keyId: signed.keyId };
  });
  if (load.failure) return <FailureNote failure={load.failure} onRetry={load.reload} />;
  if (!load.data) return <Skeleton height={64} label={t.checking} />;
  const { state, same, keyId } = load.data;
  const tone = same ? TONES[state] : 'warn';
  return (
    <Note tone={tone} title={t.states[state].title}>
      <p>
        {t.states[state].text} {state !== 'unsigned' && `${t.signedWith} "${keyId}".`}
      </p>
      {!same && <p>{t.differs}</p>}
    </Note>
  );
}

const KIND_COLORS: Record<AssetKind, string> = { models: 'var(--rank-4)', pictures: 'var(--rank-2)', sounds: 'var(--chart-2)', other: 'var(--line-strong)' };

function Summary({ manifest }: { manifest: AssetManifest }) {
  const files = manifest.packs.flatMap((p) => p.files);
  const total = files.reduce((n, f) => n + f.bytes, 0);
  const parts = (Object.keys(t.kinds) as AssetKind[])
    .map((kind): Part => ({ label: t.kinds[kind], color: KIND_COLORS[kind], value: files.filter((f) => kindOfFile(f.path) === kind).reduce((n, f) => n + f.bytes, 0) }))
    .filter((p) => p.value > 0);
  const figures: Array<[string, string, string?]> = [
    [t.version, manifest.version],
    [t.built, fromNow(manifest.createdAt), dateTime(manifest.createdAt)],
    [t.size, bytes(total)],
    [t.files, number(files.length)],
  ];
  return (
    <div className="grid columns-2">
      <Card>
        <dl className="figures asset-figures">
          {figures.map(([name, value, title]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd title={title}>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title={t.spaceTitle}>
        <PartsBar label={t.spaceTitle} parts={parts} format={(value, share) => `${bytes(value)} (${percent(share)})`} />
      </Card>
    </div>
  );
}

function Packs({ packs }: { packs: readonly AssetPack[] }) {
  const largest = Math.max(1, ...packs.map((p) => p.bytes));
  const columns: Array<Column<AssetPack>> = [
    {
      key: 'pack',
      title: t.pack,
      cell: (p) => (
        <span className="two-lines">
          <RowLink href={hrefOf('assets', [p.id])}>{nameOf(p.id).name}</RowLink>
          <br />
          <span>{nameOf(p.id).what}</span>
        </span>
      ),
    },
    { key: 'files', title: t.files, number: true, width: '14%', cell: (p) => number(p.files.length) },
    { key: 'size', title: t.packSize, number: true, width: '14%', cell: (p) => bytes(p.bytes) },
    { key: 'share', title: '', width: '34%', minor: true, cell: (p) => <Meter value={p.bytes / largest} label={bytes(p.bytes)} /> },
  ];
  return (
    <Card flush title={t.packs} text={t.packsText}>
      <Table caption={t.packs} columns={columns} rows={packs} rowKey={(p) => p.id} href={(p) => hrefOf('assets', [p.id])} />
    </Card>
  );
}

function PackPage({ id, load }: { id: string; load: Loaded<AssetManifest> }) {
  const { name, what } = nameOf(id);
  const back = { href: hrefOf('assets'), label: t.back };
  return (
    <>
      <PageHead title={name} text={what} back={back} />
      <LoadView load={load}>
        {({ packs }) => {
          const pack = packs.find((p) => p.id === id);
          return pack ? (
            <Files files={pack.files} />
          ) : (
            <Card flush>
              <Empty icon="package" title={t.gone} action={<ButtonLink href={back.href}>{t.back}</ButtonLink>}>
                {t.goneText}
              </Empty>
            </Card>
          );
        }}
      </LoadView>
    </>
  );
}

const FILE_COLUMNS: ReadonlyArray<Column<AssetFile>> = [
  { key: 'file', title: t.file, cell: (f) => <code className="break-word">{f.path}</code> },
  { key: 'kind', title: t.kind, width: '15%', cell: (f) => t.kinds[kindOfFile(f.path)] },
  { key: 'size', title: t.packSize, number: true, width: '14%', cell: (f) => bytes(f.bytes) },
  { key: 'sha', title: t.fingerprint, width: '24%', cell: (f) => <Id value={f.sha256} /> },
];

function Files({ files }: { files: readonly AssetFile[] }) {
  const [search, setSearch] = useState('');
  const found = useMemo(() => {
    const word = search.trim().toLowerCase();
    return files.filter((f) => f.path.toLowerCase().includes(word)).sort((a, b) => b.bytes - a.bytes);
  }, [files, search]);
  const { rows, pager } = useLocalPages(found, 25, search);
  return (
    <>
      <div className="toolbar">
        <div className="toolbar-search">
          <TextField label={t.find} icon="search" type="search" value={search} onChange={setSearch} />
        </div>
      </div>
      <Card flush>
        {rows.length ? (
          <Table caption={t.files} columns={FILE_COLUMNS} rows={rows} rowKey={(f) => f.path} />
        ) : (
          <Empty icon="search" title={t.noFile}>
            {t.noFileText}
          </Empty>
        )}
        <Pager paged={pager} note={t.count(number(found.length), number(files.length))} />
      </Card>
    </>
  );
}
