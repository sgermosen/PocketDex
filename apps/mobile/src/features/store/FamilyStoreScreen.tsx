import type { OfferId } from '@game/core';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import { EmptyState, Loading, Page, problemText, useText } from '../../ui/index.ts';
import { Below } from './Below.tsx';
import { Closed, Off } from './Doors.tsx';
import { Open } from './Open.tsx';
import { door } from './store.ts';
import { useTill } from './use-till.ts';

/**
 * The family store: seven quiet things with a real price. It explains more than it sells. No badge and no news leads here, and nothing in it is
 * larger, newer or better than the rest.
 */
export function FamilyStoreScreen({ params }: { params: Screens['familyStore'] }) {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.role);
  const emailVerified = useSession((s) => s.emailVerified);
  // whoever cannot buy here asks nobody for orders and prices
  const outside = door({ status, role, emailVerified, purchases: 'off' });
  if (outside === 'account' || outside === 'child' || outside === 'letter') return <Closed door={outside} />;
  return <Inside wanted={params?.offer} />;
}

function Inside({ wanted }: { wanted: OfferId | undefined }) {
  const t = useText();
  const till = useTill();
  const { books, problem, again } = till;
  if (!books)
    return (
      <Page title={t('familyStore.title')} ground="paper" onBack={nav.back} testID="store-waits">
        {problem ? (
          <EmptyState
            icon="postman"
            title={problemText(t, problem)}
            action={{ label: t('common.button.tryAgain'), icon: 'sign-again', onPress: again }}
          />
        ) : (
          <Loading />
        )}
      </Page>
    );
  if (books.purchases === 'off')
    return (
      <Off capCents={books.capCents}>
        <Below books={books} till={till} />
      </Off>
    );
  return <Open books={books} till={till} wanted={wanted} />;
}
