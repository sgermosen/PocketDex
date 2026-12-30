import { StyleSheet } from 'react-native';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Live } from '../text/Live.tsx';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { SPACE } from '../theme/tokens.ts';
import { TYPE } from '../theme/type.ts';
import { useFreeWindow } from './free-window.ts';

export interface NoteProps {
  text: string;
  /** Default: the postman, for everything that the server has answered. */
  icon?: IconName;
  testID?: string;
}

/** On a very small phone the largest letters would fill the page with one sentence, and nothing would be left of what it speaks about. */
const GROWS_ON_LOW = 1.25;

/** One sentence on a page: why something did not work, or what is different now. It needs no touch and goes with the next step. */
export function Note({ text, icon = 'postman', testID = 'note' }: NoteProps) {
  const low = useFreeWindow().height < 640;
  return (
    <Live style={styles.note} says={text} testID={testID}>
      <Icon name={icon} size={40} />
      <Words kind="strong" maxFontSizeMultiplier={low ? GROWS_ON_LOW : TYPE.strong.grow} style={styles.words}>
        {text}
      </Words>
    </Live>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: mix(colours.sky, colours.paper, 0.45),
    backgroundColor: mix(colours.sky, colours.paperLight, 0.8),
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
