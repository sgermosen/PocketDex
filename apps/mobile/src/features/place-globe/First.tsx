/** The first page: what a globe is, what we get to know about it, and the ways to the own streets. */
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { Button, Card, colours, Icon, SPACE, tell, useText, Words } from '../../ui/index.ts';
import { OverTheStreets } from './OverTheStreets.tsx';
import { Leaf, useRoomFor } from './parts.tsx';

export interface FirstProps {
  onHere(): void;
  onTown(): void;
  onCopy(): void;
}

export function First({ onHere, onTown, onCopy }: FirstProps) {
  const t = useText();
  const { width, low, high } = useRoomFor();
  const explain = (): void =>
    void tell({
      icon: 'sign-lock',
      title: t('placeGlobe.leaves.title'),
      text: t('placeGlobe.leaves.text'),
      grownUp: true,
      ...(nav.has('legal')
        ? {
            link: {
              label: t('placeGlobe.leaves.more'),
              onPress: () => nav.push('legal', { text: 'privacy-notice' }),
            },
          }
        : {}),
    });
  return (
    <Leaf
      title={t('placeGlobe.title')}
      {...(low
        ? {}
        : {
            picture: (
              <View style={styles.picture}>
                <OverTheStreets width={high ? 480 : Math.min(width, 320)} />
              </View>
            ),
            heading: t('placeGlobe.first.title'),
            text: t('placeGlobe.first.text'),
          })}
      middle
      footer={
        <>
          {services.location.supported ? (
            <Button
              label={t('placeGlobe.first.here')}
              icon="sign-compass"
              size={low ? 'normal' : 'big'}
              wide
              onPress={onHere}
              testID="place-here"
            />
          ) : null}
          <Button
            label={t('placeGlobe.first.town')}
            icon="sign-search"
            kind={services.location.supported ? 'secondary' : 'primary'}
            size={low ? 'normal' : 'big'}
            wide
            onPress={onTown}
            testID="place-town"
          />
        </>
      }
      testID="place-first"
    >
      {low ? (
        <View style={styles.what}>
          <View style={styles.beside}>
            <OverTheStreets width={100} />
            <Words kind="heading" style={styles.grow}>
              {t('placeGlobe.first.title')}
            </Words>
          </View>
          <Words color="soft">{t('placeGlobe.first.text')}</Words>
        </View>
      ) : null}
      <Card look="felt" colour={colours.navy} style={styles.promise}>
        <View style={styles.said}>
          <Icon name="sign-lock" size={26} color={colours.navy} />
          <Words kind="strong" style={styles.grow}>
            {t('placeGlobe.first.promise')}
          </Words>
        </View>
        <Button
          label={t('placeGlobe.leaves.open')}
          kind="quiet"
          onPress={explain}
          style={low && styles.close}
          testID="place-leaves"
        />
      </Card>
      <Button
        label={t('placeGlobe.first.copy')}
        icon="phone-pair"
        kind="quiet"
        lines={low ? 1 : 2}
        onPress={onCopy}
        style={low && styles.close}
        testID="place-copy"
      />
    </Leaf>
  );
}

const styles = StyleSheet.create({
  picture: { alignItems: 'center' },
  what: { gap: SPACE.tiny },
  beside: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  promise: { gap: 0, paddingBottom: SPACE.tiny },
  said: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  grow: { flex: 1 },
  /** So that the last way, to copy a globe, is not hidden behind the next step. A small old phone is just the one that needs it. */
  close: { marginVertical: -SPACE.small },
});
