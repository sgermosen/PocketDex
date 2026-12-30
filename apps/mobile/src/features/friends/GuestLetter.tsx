import { nav } from '../../nav/index.ts';
import { EmptyState, useText } from '../../ui/index.ts';

/** Friends live on the server. A guest finds one envelope for the grown-up here, and nothing that asks again. */
export function GuestLetter() {
  const t = useText();
  return (
    <EmptyState
      large
      icon="envelope"
      title={t('home.side.letter')}
      text={t('friends.guest')}
      {...(nav.has('account')
        ? {
            action: {
              label: t('common.button.askGrownUp'),
              icon: 'parents' as const,
              onPress: () => nav.push('account', { step: 'register' }),
              testID: 'guest-letter',
            },
          }
        : {})}
    />
  );
}
