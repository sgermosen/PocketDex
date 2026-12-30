import type { ComponentProps } from 'react';
import type { TextStyle } from 'react-native';
import { Platform } from 'react-native';
import { Words } from '../../ui/index.ts';
import { tied } from './tied.ts';

/** Android, iPhone and browsers each call it something else. */
const EVEN = { textBreakStrategy: 'balanced', lineBreakStrategyIOS: 'push-out' } as const;
const BALANCED = Platform.OS === 'web' ? ({ textWrap: 'balance' } as TextStyle) : undefined;

export interface PrintedProps extends Omit<ComponentProps<typeof Words>, 'children'> {
  children: string;
}
/** Words as a printer sets them: lines of about the same length, and no small word alone at the end of one. */
export function Printed({ children, style, ...rest }: PrintedProps) {
  return (
    <Words {...EVEN} {...rest} style={[BALANCED, ...(Array.isArray(style) ? style : [style])]}>
      {tied(children)}
    </Words>
  );
}
