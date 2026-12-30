import { StyleSheet, View } from 'react-native';
import { IconButton } from '../controls/IconButton.tsx';
import type { IconName } from '../icons/names.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { useTheme } from '../theme/theme.tsx';
import { SPACE, TOUCH } from '../theme/tokens.ts';
import { RibbonTitle } from './RibbonTitle.tsx';
import { useHeading, useRoom } from './room.ts';
import { titleLook } from './title-look.ts';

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
  const { inFront } = useRoom();
  const heading = useHeading(title);
  const t = useText();
  const look = titleLook(title);
  // empty corners keep a short title in the middle. They give way when it needs their room
  const corners = look.lines === 1;
  return (
    <View style={[styles.row, !corners && styles.apart]}>
      {onBack || corners ? (
        <View style={[styles.side, !onBack && styles.empty]}>
          {onBack ? (
            <IconButton
              icon={backSign === 'back' ? 'sign-back' : 'sign-close'}
              label={t(backSign === 'back' ? 'common.button.back' : 'common.button.close')}
              onPress={() => {
                if (inFront?.() ?? true) onBack();
              }}
              feeling="back"
              testID="back"
            />
          ) : null}
        </View>
      ) : null}
      <View style={styles.name}>
        {grownUp ? (
          <Words ref={heading} kind={look.kind} lines={look.lines} align="center">
            {title}
          </Words>
        ) : (
          <RibbonTitle ref={heading} title={title} {...(icon ? { icon } : {})} />
        )}
      </View>
      {action || corners ? <View style={[styles.side, styles.right, !action && styles.empty]}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    minHeight: TOUCH + 8,
  },
  // a title with several lines fills all the room it gets, and the tail of its ribbon would touch the round button
  apart: { gap: SPACE.medium },
  side: { width: TOUCH, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  // so much more than the name that the name keeps its last fraction of a point: without it a word would end in three dots
  empty: { flexShrink: 1e6 },
  name: { flexGrow: 1, flexShrink: 1, alignItems: 'center' },
});
