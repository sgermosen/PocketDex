import { beforeEach, expect, it, vi } from 'vitest';
import { doubleTap } from '../../src/ui/double-tap.ts';

const phone = vi.hoisted(() => ({ OS: 'ios' }));
vi.mock('react-native', () => ({ Platform: phone }));

const act = vi.fn();
beforeEach(() => act.mockClear());

it('is a tap on the iPhone, without an English word in its menu of actions', () => {
  phone.OS = 'ios';
  const { onAccessibilityTap, ...rest } = doubleTap(act, 'Let it draw itself');
  expect(rest).toEqual({ accessibilityHint: 'Let it draw itself' });
  onAccessibilityTap!();
  expect(act).toHaveBeenCalledOnce();
});

it('is an action on Android, which says the same', () => {
  phone.OS = 'android';
  const { onAccessibilityAction, ...rest } = doubleTap(act, 'Let it draw itself');
  expect(rest).toEqual({ accessibilityActions: [{ name: 'activate', label: 'Let it draw itself' }] });
  onAccessibilityAction!({ nativeEvent: { actionName: 'activate' } } as never);
  // nobody gets the event by accident
  expect(act.mock.calls).toEqual([[]]);
});
