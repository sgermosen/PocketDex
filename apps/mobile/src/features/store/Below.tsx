import { useState } from 'react';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { Button, feel, problemText, Row, Rows, toast, useText } from '../../ui/index.ts';
import { Orders } from './Orders.tsx';
import { latest } from './store.ts';
import type { Books, Till } from './use-till.ts';
import { changeRules } from './use-till.ts';

/** Below everything, also while purchases are off: what was bought, how the money comes back, and the way out. */
export function Below({ books, till, resting = false }: { books: Books; till: Till; resting?: boolean }) {
  const t = useText();
  const people = useSession((s) => s.family?.members) ?? [];
  const bought = latest(books.orders, services.clock.now());
  const [busy, setBusy] = useState(false);

  async function switchOff(): Promise<void> {
    setBusy(true);
    try {
      await changeRules({ purchases: 'off' });
      feel.off();
    } catch (error) {
      feel.softNo();
      toast({ text: problemText(t, error), key: 'refused' });
    }
    setBusy(false);
  }

  return (
    <>
      {bought.length > 0 ? <Orders orders={bought} people={people} look={till.look} /> : null}
      <Rows>
        <Row
          icon="purse"
          title={t('familyStore.refunds')}
          onPress={() => nav.push('legal', { text: 'refunds' })}
          testID="store-refunds"
        />
        <Row
          icon="approvals"
          title={t('familyStore.terms')}
          onPress={() => nav.push('legal', { text: 'terms-of-use' })}
          testID="store-terms"
        />
      </Rows>
      {books.purchases === 'on' ? (
        <Button
          label={t('familyStore.switchOff')}
          kind="quiet"
          busy={busy}
          disabled={resting}
          onPress={() => void switchOff()}
          testID="store-switch-off"
        />
      ) : null}
    </>
  );
}
