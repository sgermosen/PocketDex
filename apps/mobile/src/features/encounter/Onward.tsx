import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useText } from '../../ui/index.ts';

/** The whole picture is a button for whoever cannot wait. `after` = from then on. A touch before that was meant for what was there before. */
export function Onward({ after, onPress }: { after: number; onPress: () => void }) {
  const t = useText();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), after);
    return () => clearTimeout(timer);
  }, [after]);
  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      disabled={!open}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('common.button.next')}
      testID="encounter-on"
    />
  );
}
