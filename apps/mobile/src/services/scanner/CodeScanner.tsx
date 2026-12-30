import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { pretendCodes } from '../harness/codes.ts';
import { onceUntilGone } from './repeats.ts';
import type { CodeScannerProps } from './types.ts';

/** The scanner of the browser harness: a dark picture, and tests hold codes in front of it with __game.scan(text). */
export function CodeScanner({ onCode, paused = false, style }: CodeScannerProps) {
  const latest = useRef(onCode);
  latest.current = onCode;
  const found = useMemo(() => onceUntilGone((text) => latest.current(text)), []);
  useEffect(() => {
    if (paused) return;
    found.goOn();
    return pretendCodes.add(found.see);
  }, [paused, found]);
  return <View testID="code-scanner" style={[styles.picture, style]} />;
}

const styles = StyleSheet.create({ picture: { backgroundColor: '#20242e' } });
