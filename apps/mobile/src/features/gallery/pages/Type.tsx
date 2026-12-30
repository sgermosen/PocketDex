import { languageOf } from '@game/i18n';
import { useState } from 'react';
import { View } from 'react-native';
import type { LegalId } from '../../../contracts/legal.ts';
import { LEGAL } from '../../../generated/legal.ts';
import { openOutside } from '../../../nav/index.ts';
import { Card, colours, LegalText, useText, useTheme, Words } from '../../../ui/index.ts';
import { TYPE } from '../../../ui/theme/type.ts';
import { Block } from './Block.tsx';

const LETTERS = 'Aa Ññ 123';
const isLegal = (id: string | undefined): id is LegalId => id !== undefined && Object.hasOwn(LEGAL.en, id);

/** first: 'refunds' shows only this one of the legal texts. */
export function Type({ first }: { first?: string | undefined }) {
  if (isLegal(first)) return <Legal first={first} />;
  return (
    <>
      <Letters />
      <Block title="The consent, and from there every other legal text">
        <Legal first="parental-consent" />
      </Block>
    </>
  );
}

function Legal({ first }: { first: LegalId }) {
  const t = useText();
  const language = languageOf(useTheme().language);
  const [id, setId] = useState(first);
  const [ticked, setTicked] = useState<readonly boolean[]>([]);
  return (
    <LegalText
      key={id}
      blocks={LEGAL[language][id].blocks}
      values={{ nickname: t.nickname('Brave Lantern') }}
      ticked={ticked}
      onTick={(index, on) => setTicked((old) => Object.assign([...old], { [index]: on }))}
      onDocument={setId}
      onLink={openOutside}
    />
  );
}

const Letters = () => (
  <>
    <Block title="Letters">
      <Card>
        {(Object.keys(TYPE) as Array<keyof typeof TYPE>).map((kind) => (
          <Words key={kind} kind={kind}>
            {`${kind} `.concat(LETTERS)}
          </Words>
        ))}
      </Card>
    </Block>
    <Block title="Colours" row>
      {Object.entries(colours).map(([name, colour]) => (
        <View key={name} style={{ alignItems: 'center', width: 76 }}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              backgroundColor: colour,
              borderWidth: 1,
              borderColor: colours.paperEdge,
            }}
          />
          <Words kind="label" lines={1}>
            {name}
          </Words>
        </View>
      ))}
    </Block>
  </>
);
