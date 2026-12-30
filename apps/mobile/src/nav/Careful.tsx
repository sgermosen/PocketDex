import { Component, Fragment } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { services } from '../services/index.ts';
import { Button, Page, SPACE, useText, Wick, Words } from '../ui/index.ts';
import { setUpAgain, usePhoneTrouble } from './phone-trouble.ts';
import { codeOf, remember } from './stumbles.ts';

/** Below this height the flame is smaller, so that both ways out and the words are there without scrolling. */
const ROOMY = 640;

interface CarefulProps {
  /** Name of the screen, for the note on this phone. */
  where: string;
  /** Another way out than trying again. */
  onHome?: (() => void) | undefined;
  children: React.ReactNode;
}
interface CarefulState {
  code: string | null;
  round: number;
}

/** Catches a mistake of ours, so that one broken page never takes the game away. */
export class Careful extends Component<CarefulProps, CarefulState> {
  override state: CarefulState = { code: null, round: 0 };

  static getDerivedStateFromError(error: unknown): Partial<CarefulState> {
    return { code: codeOf(error) };
  }
  override componentDidCatch(error: unknown): void {
    void remember(services.local, error, { where: this.props.where, version: services.device.version, at: Date.now() });
  }
  /** A new round builds the page from scratch instead of going on with broken pieces. */
  again = (): void => this.setState(({ round }) => ({ code: null, round: round + 1 }));

  override render(): React.ReactNode {
    const { code, round } = this.state;
    if (code === null) return <Fragment key={round}>{this.props.children}</Fragment>;
    return <Tripped code={code} onAgain={this.again} onHome={this.props.onHome} />;
  }
}

/** "I tripped. Again?" */
export function Tripped({
  code,
  unsure = false,
  onAgain,
  onHome,
}: {
  code: string;
  /** The phone could not even be read. Then we must not promise that everything is safe. */
  unsure?: boolean;
  onAgain: () => void;
  onHome?: (() => void) | undefined;
}) {
  const t = useText();
  const { height } = useWindowDimensions();
  const trouble = usePhoneTrouble(unsure);
  return (
    <Page
      ground="paper"
      testID="tripped"
      footer={
        <>
          <Button
            label={t('common.button.tryAgain')}
            icon="sign-again"
            size="big"
            wide
            onPress={onAgain}
            testID="tripped-again"
          />
          {onHome ? (
            <Button
              label={t('common.button.home')}
              icon="home"
              kind="quiet"
              wide
              onPress={onHome}
              testID="tripped-home"
            />
          ) : null}
          {trouble === 'shut' ? (
            <Button
              label={t('common.phone.setUp')}
              icon="phone"
              kind="quiet"
              wide
              onPress={() => void setUpAgain(t('common.phone.setUp'))}
              testID="tripped-set-up"
            />
          ) : null}
        </>
      }
    >
      <View style={styles.middle}>
        <Wick size={height < ROOMY ? 140 : 190} hurt />
        <Words kind="title" align="center">
          {t('shell.tripped.title')}
        </Words>
        {unsure ? null : <Words align="center">{t('shell.tripped.text')}</Words>}
        {trouble ? <Words align="center">{t(`common.phone.${trouble}`)}</Words> : null}
        {trouble === 'shut' ? <Words align="center">{t('common.phone.setUpWhy')}</Words> : null}
        <Words kind="label" color="soft" align="center" selectable testID="tripped-code">
          {t('shell.tripped.code', { code })}
        </Words>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  // the glow of the flame is wider than the flame
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.medium, paddingTop: SPACE.large },
});
