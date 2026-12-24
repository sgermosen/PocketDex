import { useState } from 'react';
import { Button, colours, IconButton, Segmented, Slider, Stepper, TextField, Toggle } from '../../../ui/index.ts';
import { Block } from './Block.tsx';

export function Controls() {
  const [on, setOn] = useState(true);
  const [music, setMusic] = useState(0.6);
  const [walk, setWalk] = useState<'steps' | 'gps' | 'stroll'>('steps');
  const [count, setCount] = useState(3);
  const [mail, setMail] = useState('');
  return (
    <>
      <Block title="The one next step">
        <Button label="Let’s go!" icon="tab-globe" size="big" wide />
        <Button label="Light the camp fire" icon="campfire" size="big" wide disabled />
      </Block>
      <Block title="Primary, secondary, quiet, danger" row>
        <Button label="Feed" icon="treats" />
        <Button label="Photo" icon="camera" kind="secondary" />
        <Button label="Not now" kind="quiet" />
        <Button label="Remove" icon="sign-trash" kind="danger" />
        <Button label="Saving" busy />
      </Block>
      <Block title="With a price" row>
        <Button label="Take it" price={{ text: '120', icon: 'buttons' }} />
        <Button label="Sew" kind="secondary" icon="tab-garden" price={{ text: '8', icon: 'thread' }} />
      </Block>
      <Block title="Charms" row>
        <Button label="Cozy" icon="badge-cozy" colour="#d9683f" />
        <Button label="Zap" icon="badge-zap" colour="#ffcb2e" />
        <Button label="Dream" icon="badge-dream" colour="#4d56a8" />
      </Block>
      <Block title="Round toys" row>
        <IconButton icon="bag" label="Bag" caption badge={3} />
        <IconButton icon="quests" label="Quests" caption badge />
        <IconButton icon="sign-close" label="Close" />
        <IconButton icon="sign-back" label="Back" kind="primary" />
        <IconButton icon="wind-chime" label="Wind chime" size={76} colour={colours.honey} caption />
        <IconButton icon="settings" label="Resting" disabled caption />
      </Block>
      <Block title="Switches and sliders">
        <Toggle label="Vibration" value={on} onChange={setOn} />
        <Toggle label="Read stories aloud" value={!on} onChange={(next) => setOn(!next)} />
        <Slider label="Music" value={music} onChange={setMusic} />
        <Segmented
          label="How we walk"
          value={walk}
          onChange={setWalk}
          choices={[
            { id: 'steps', label: 'Steps', icon: 'steps' },
            { id: 'gps', label: 'Live map', icon: 'live-map' },
            { id: 'stroll', label: 'Sofa', icon: 'sofa' },
          ]}
        />
        <Stepper label="Minutes" value={count} onChange={setCount} min={1} max={9} lessLabel="Less" moreLabel="More" />
      </Block>
      <Block title="Grown-ups only">
        <TextField
          label="E-mail"
          value={mail}
          onChangeText={setMail}
          icon="sign-mail"
          hint="We only write when it matters."
        />
        <TextField
          label="Password"
          value="short"
          onChangeText={() => undefined}
          icon="sign-lock"
          problem="At least 12 characters."
        />
      </Block>
    </>
  );
}
