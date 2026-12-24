import { useState } from 'react';
import type { RouteReply } from '@game/core';
import type { Loaded } from '../../hooks/use-load.ts';
import { dateTime, duration, fromNow } from '../../lib/format.ts';
import { STORE_NAMES, title } from '../../lib/names.ts';
import { Badge } from '../../ui/badge.tsx';
import { Button } from '../../ui/button.tsx';
import { Icon } from '../../ui/icon.tsx';
import { LoadView, Skeleton } from '../../ui/states.tsx';
import { t } from './texts.ts';

type Health = RouteReply<'GET /admin/api/health'>;

export function HealthCard({ load }: { load: Loaded<Health> }) {
  return (
    <section className="card health" aria-label={t.healthy}>
      <LoadView load={load} waiting={<Skeleton height={42} />}>
        {(health) => <HealthLine health={health} />}
      </LoadView>
    </section>
  );
}

function HealthLine({ health }: { health: Health }) {
  const failed = health.jobs.filter((j) => !j.ok);
  const fine = health.ok && health.db && !failed.length;
  const [open, setOpen] = useState(false);
  const facts: Array<[string, string]> = [
    [t.database, health.db ? t.answers : t.silent],
    [t.jobs, failed.length ? t.jobsBad(failed.length, health.jobs.length) : t.jobsFine(health.jobs.length)],
    [t.stores, health.storeProviders.map((p) => STORE_NAMES[p as keyof typeof STORE_NAMES] ?? p).join(', ') || '–'],
    [t.integrity, t.integrityModes[health.integrityMode] ?? health.integrityMode],
    [t.version, health.version],
    [t.uptime, duration(health.uptimeS)],
  ];
  return (
    <>
      <div className="health-line">
        <p className="health-state" data-fine={fine}>
          <Icon name={fine ? 'done' : 'warning'} size={22} />
          {fine ? t.healthy : t.unhealthy}
        </p>
        <dl className="health-facts">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <Button kind="quiet" small icon={open ? 'up' : 'down'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t.hideJobs : t.showJobs}
        </Button>
      </div>
      {(open || failed.length > 0) && (
        <ul className="health-jobs">
          {(open ? health.jobs : failed).map((job) => (
            <li key={job.name}>
              <Badge tone={job.ok ? 'good' : 'bad'} icon={job.ok ? 'check' : 'close'}>
                {job.ok ? t.jobOk : t.jobFailed}
              </Badge>
              <span className="strong">{title(job.name.replaceAll('-', ' '))}</span>
              <span className="muted grow">{job.detail}</span>
              <span className="muted nowrap" title={job.lastRun ? dateTime(job.lastRun) : undefined}>
                {job.lastRun ? fromNow(job.lastRun) : t.jobNever}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
