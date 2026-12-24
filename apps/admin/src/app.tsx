/** Decides what is on the screen: sign-in, the first steps, or a page of the console. */
import type { ReactNode } from 'react';
import { Component, lazy, Suspense, useState } from 'react';
import { useMay, useSessionOrNull, useSessions } from './api/context.tsx';
import type { PageName } from './hooks/use-route.ts';
import { hrefOf, usePlace } from './hooks/use-route.ts';
import { DraftProvider } from './live/draft-context.tsx';
import { FirstVisit, needsFirstSteps } from './pages/sign-in/first-visit.tsx';
import { SignInPage } from './pages/sign-in/sign-in.tsx';
import { NAV } from './shell/nav.ts';
import { Shell } from './shell/shell.tsx';
import { t } from './shell/texts.ts';
import { Button, ButtonLink } from './ui/button.tsx';
import { Empty, SkeletonRows } from './ui/states.tsx';
import { ToastProvider } from './ui/toast.tsx';

/** Loaded one by one: whoever only looks at the overview does not wait for the festival editor. */
const PAGES: Record<PageName, ReturnType<typeof lazy>> = {
  overview: lazy(() => import('./pages/overview/overview.tsx')),
  players: lazy(() => import('./pages/players/players.tsx')),
  grants: lazy(() => import('./pages/grants/grants.tsx')),
  risk: lazy(() => import('./pages/risk/risk.tsx')),
  orders: lazy(() => import('./pages/orders/orders.tsx')),
  live: lazy(() => import('./pages/live/live.tsx')),
  content: lazy(() => import('./pages/content/content.tsx')),
  assets: lazy(() => import('./pages/assets/assets.tsx')),
  audit: lazy(() => import('./pages/audit/audit.tsx')),
  staff: lazy(() => import('./pages/staff/staff.tsx')),
  account: lazy(() => import('./pages/account/account.tsx')),
};

export function App() {
  const session = useSessionOrNull();
  const sessions = useSessions();
  const [password, setPassword] = useState<string>();
  if (!session) {
    return (
      <SignInPage
        onSession={(started, typed) => {
          // Kept only for the next step of the first visit, never stored.
          setPassword(needsFirstSteps(started) ? typed : undefined);
          sessions.start(started);
        }}
      />
    );
  }
  if (needsFirstSteps(session)) return <FirstVisit password={password} onDone={() => setPassword(undefined)} />;
  return (
    <ToastProvider>
      <DraftProvider key={session.email}>
        <Shell>
          <CurrentPage />
        </Shell>
      </DraftProvider>
    </ToastProvider>
  );
}

function CurrentPage() {
  const { page } = usePlace();
  const may = useMay();
  const home = <ButtonLink href={hrefOf('overview')}>{t.toOverview}</ButtonLink>;
  if (!Object.hasOwn(PAGES, page)) {
    return (
      <Empty icon="search" title={t.notFoundTitle} action={home}>
        {t.notFoundText}
      </Empty>
    );
  }
  const needs = NAV.flatMap((g) => g.pages).find((p) => p.page === page)?.needs;
  if (needs && !may(needs)) {
    return (
      <Empty icon="lock" title={t.notAllowedTitle} action={home}>
        {t.notAllowedText}
      </Empty>
    );
  }
  const Page = PAGES[page as PageName];
  return (
    <PageGuard key={page}>
      <Suspense fallback={<SkeletonRows />}>
        <Page />
      </Suspense>
    </PageGuard>
  );
}

/** A mistake on one page must not take the whole console away. */
class PageGuard extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }
  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <Empty
        icon="warning"
        tone="bad"
        title={t.brokenTitle}
        action={
          <Button icon="refresh" onClick={() => window.location.reload()}>
            {t.reload}
          </Button>
        }
      >
        {t.brokenText(error.message)}
      </Empty>
    );
  }
}
