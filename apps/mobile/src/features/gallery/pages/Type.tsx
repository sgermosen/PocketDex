import { View } from 'react-native';
import { Card, colours, Words } from '../../../ui/index.ts';
import { TYPE } from '../../../ui/theme/type.ts';
import { Block } from './Block.tsx';

const LETTERS = 'Aa Ññ 123';

export const Type = () => (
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
