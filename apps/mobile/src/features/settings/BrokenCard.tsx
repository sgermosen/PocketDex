import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import brand from '../../../../../brand.json';
import type { Stumble } from '../../nav/index.ts';
import { openOutside, STUMBLES } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { Button, Row, Rows, SPACE, useText, Words } from '../../ui/index.ts';
import { Drawing } from './Line.tsx';
import { dayText, mishapsOf } from './mishaps.ts';

/** What went wrong lately. The list is a help and no must: a phone that cannot read it shows the button alone. */
function useStumbles(): readonly Stumble[] {
  const [stumbles, setStumbles] = useState<readonly Stumble[]>([]);
  useEffect(() => {
    let here = true;
    services.local.get<Stumble[]>(STUMBLES).then(
      (known) => here && Array.isArray(known) && setStumbles(known),
      () => undefined,
    );
    return () => {
      here = false;
    };
  }, []);
  return stumbles;
}

/** Nothing is sent by itself: somebody reads the code out to us, if they want to. */
export function BrokenCard() {
  const t = useText();
  const stumbles = useStumbles();
  const clock = { now: services.clock.now(), tz: services.clock.tz() };
  const mishaps = useMemo(() => mishapsOf(stumbles, clock.tz), [stumbles, clock.tz]);
  return (
    <Rows>
      <Row
        picture={<Drawing name="wick-hurt" />}
        title={t('settings.broken.title')}
        text={t(mishaps.length > 0 ? 'settings.broken.codes' : 'settings.broken.text')}
      />
      {mishaps.length > 0 ? (
        <View style={styles.codes}>
          {mishaps.map(({ code, day }) => {
            const when = dayText(t, day, clock);
            return (
              <View
                key={code}
                style={styles.code}
                accessible
                // letter by letter: nobody could write down the word that a voice makes of it
                accessibilityLabel={`${[...code].join(' ')}, ${when}`}
                testID="mishap"
              >
                <Words kind="number">{code}</Words>
                <Words kind="label" color="soft">
                  {when}
                </Words>
              </View>
            );
          })}
        </View>
      ) : null}
      <View style={styles.write}>
        <Button
          label={t('settings.broken.write')}
          icon="sign-mail"
          kind="secondary"
          onPress={() => void openOutside(`mailto:${brand.supportEmail}`)}
          testID="write-to-us"
        />
      </View>
    </Rows>
  );
}

const styles = StyleSheet.create({
  codes: { paddingVertical: SPACE.small, paddingHorizontal: SPACE.normal, gap: SPACE.tiny },
  code: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: SPACE.medium,
  },
  write: { paddingVertical: SPACE.small, paddingHorizontal: SPACE.medium },
});
