import { useRef } from 'react';

/** The largest value so far. Another screen, for example a phone that was turned, begins anew. */
export function useMost(value: number, screen: string): number {
  const most = useRef({ screen, value: 0 });
  if (most.current.screen !== screen) most.current = { screen, value: 0 };
  most.current.value = Math.max(most.current.value, value);
  return most.current.value;
}
