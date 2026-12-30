/** Pages that wait and pages with nothing on them yet. */
import { StyleSheet, View } from 'react-native';
import type { ButtonProps } from '../controls/Button.tsx';
import { Button } from '../controls/Button.tsx';
import { ProgressRibbon } from '../game/ProgressRibbon.tsx';
import { Wick } from '../game/Wick.tsx';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Live } from '../text/Live.tsx';
import { toSay } from '../text/sentences.ts';
import { useSaid } from '../text/useSaid.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { ROUND, SPACE } from '../theme/tokens.ts';
import { useFreeWindow } from './free-window.ts';

export interface LoadingProps {
  /** Default: "One moment...". */
  text?: string;
  /** 0-1 when it is known, for example while a pack is loading. */
  share?: number;
  size?: number;
}

/** Wick flickers while something is on its way. */
export function Loading({ text, share, size = 96 }: LoadingProps) {
  const t = useText();
  const words = text ?? t('common.network.loading');
  return (
    <Live style={styles.middle} says={words} accessible accessibilityRole="progressbar" accessibilityLabel={words}>
      <Wick size={size} />
      <Words kind="strong" align="center">
        {words}
      </Words>
      {share === undefined ? null : (
        <View style={styles.ribbon}>
          <ProgressRibbon value={share} label={words} />
        </View>
      )}
    </Live>
  );
}

export interface EmptyStateProps {
  icon?: IconName;
  /** Own picture instead of the icon. */
  picture?: React.ReactNode;
  /** There is nothing else on this page: the picture takes the room that is left, much on a tablet, little on a small phone, and whoever cannot read hears it. */
  large?: boolean;
  title: string;
  text?: string;
  /** The way out: what to do so that something is here. */
  action?: ButtonProps;
}

/** Nothing here yet: says why, kindly, and what to do. */
export function EmptyState({ icon = 'spark', picture, large = false, title, text, action }: EmptyStateProps) {
  const { realm } = useTheme();
  useSaid(large ? toSay(title, text) : null);
  const { width, height, fontScale } = useFreeWindow();
  // with large letters every phone is a small one, and the way out has to be seen
  const room = height / Math.min(1.5, Math.max(1, fontScale));
  const tight = large && room < 480;
  const size = !large ? 132 : tight ? 72 : room < 640 ? 108 : width > 700 ? 232 : 176;
  return (
    // it comes when the page has looked for somebody and found nobody, and then the reader of the phone is past the title already
    <Live style={[styles.middle, tight && styles.tight]} says={toSay(title, text)} silent={!large}>
      {picture ?? (
        <View
          style={[
            styles.patch,
            {
              width: size,
              height: size,
              backgroundColor: mix(realm.accent, colours.paperLight, 0.8),
              borderColor: mix(realm.accent, colours.paper, 0.4),
            },
          ]}
        >
          <Icon name={icon} size={Math.round(size * 0.64)} />
        </View>
      )}
      <Words kind="heading" align="center">
        {title}
      </Words>
      {text ? (
        <Words kind="body" align="center" color="soft" style={styles.text}>
          {text}
        </Words>
      ) : null}
      {action ? <Button {...action} /> : null}
    </Live>
  );
}

const styles = StyleSheet.create({
  // in the middle of a page that has nothing else on it
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.medium, padding: SPACE.large },
  tight: { paddingVertical: SPACE.small },
  ribbon: { width: 220 },
  patch: {
    borderRadius: ROUND.full,
    borderWidth: 3,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { maxWidth: 340 },
});
