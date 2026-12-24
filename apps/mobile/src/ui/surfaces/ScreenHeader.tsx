import { StyleSheet, View } from 'react-native';
import { IconButton } from '../controls/IconButton.tsx';
import type { IconName } from '../icons/names.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { useTheme } from '../theme/theme.tsx';
import { SPACE, TOUCH } from '../theme/tokens.ts';
import { RibbonTitle } from './RibbonTitle.tsx';
import { useRoom } from './room.ts';

export interface ScreenHeaderProps {
  title: string;
  icon?: IconName;
  /** Shows the way back. Leave it out on the five big places. */
  onBack?: (() => void) | undefined;
  /** close = sheet or guest screen, back = previous page. */
  backSign?: 'back' | 'close';
  /** One small action on the other side. */
  action?: React.ReactNode;
}

/** Way back, name of the place, one action. */
export function ScreenHeader({ title, icon, onBack, backSign = 'back', action }: ScreenHeaderProps) {
  const { grownUp } = useTheme();
  const { heading } = useRoom();
  const t = useText();
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {onBack ? <IconButton icon={backSign === 'back' ? 'sign-back' : 'sign-close'} label={t(backSign === 'back' ? 'common.button.back' : 'common.button.close')} onPress={onBack} feeling="back" testID="back" /> : null}
      </View>
      {grownUp ? (
        <Words ref={heading} kind="title" lines={1} align="center" style={styles.plain}>
          {title}
        </Words>
      ) : (
        <RibbonTitle ref={heading} title={title} {...(icon ? { icon } : {})} />
      )}
      <View style={[styles.side, styles.right]}>{action}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.tiny, minHeight: TOUCH + 8 },
  side: { width: TOUCH, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  plain: { flexShrink: 1 },
});
