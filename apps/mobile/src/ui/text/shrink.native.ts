import type { Ref } from 'react';

/** Phones shrink one-line texts by themselves, see adjustsFontSizeToFit in Words.tsx. */
export const useShrink = <T>(ref: Ref<T> | undefined, _size: number, _least: number | null): Ref<T> | undefined => ref;
