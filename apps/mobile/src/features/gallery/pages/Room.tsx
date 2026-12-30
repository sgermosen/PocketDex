/** The real room by itself: one friend in the Mist, three for a photo ('room/photo'), or the globe on the table ('room/tabletop'). */
import type { ElementId } from '@game/core';
import { useState } from 'react';
import type { ArMode, StageCreature, StageScene } from '../../../contracts/stage.ts';
import { nav } from '../../../nav/index.ts';
import { OnStage, RoomSigns, useRealRoom, useStageApi } from '../../../stage/index.ts';
import { Button, IconButton, useText, Words } from '../../../ui/index.ts';
import { friends } from './samples.ts';

const guests: StageCreature[] = [friends[2]!, friends[0]!, friends[1]!].map(({ id }) => ({ key: id, speciesId: id }));
const guest = guests[0]!;
const CHARMS: Array<ElementId | undefined> = [undefined, 'cozy', 'bloom'];

const CANNOT = 'This phone has no real room.';

export function Room({ first }: { first?: string | undefined }) {
  const t = useText();
  const stage = useStageApi();
  const [photo, setPhoto] = useState(first === 'photo');
  const [mist, setMist] = useState(1);
  const [charm, setCharm] = useState(0);
  const [many, setMany] = useState(3);
  const ribbon = CHARMS[charm];
  const tabletop = first === 'tabletop';

  const scene: StageScene = tabletop
    ? { kind: 'globe', view: 'overview' }
    : photo
      ? { kind: 'showcase', subject: { creature: guest } }
      : { kind: 'encounter', creature: guest, mist, realm: 'cozy-hollow', ...(ribbon ? { charm: ribbon } : {}) };
  const mode: ArMode = tabletop
    ? { mode: 'tabletop' }
    : photo
      ? { mode: 'photo', creatures: guests.slice(0, many) }
      : { mode: 'encounter', creature: guest, mist, ...(ribbon ? { charm: ribbon } : {}) };
  const room = useRealRoom(mode);

  return (
    <OnStage
      testID="room"
      scene={scene}
      title={tabletop ? 'Our globe' : photo ? 'Three friends' : friends[2]!.name}
      icon="room"
      onBack={nav.back}
      under={<RoomSigns room={room} />}
      side={
        tabletop ? null : (
          <>
            <IconButton
              icon="friends"
              label="Encounter or photo"
              held={photo}
              onPress={() => setPhoto(!photo)}
              testID="room-photo"
            />
            {photo ? (
              <IconButton
                icon="team"
                label="One more or fewer"
                onPress={() => setMany((many % 3) + 1)}
                testID="room-many"
              />
            ) : (
              <>
                <IconButton
                  icon="mist"
                  label="Less Mist"
                  onPress={() => setMist(mist <= 0 ? 1 : Math.max(0, Math.round((mist - 0.25) * 100) / 100))}
                  testID="room-mist"
                />
                <IconButton
                  icon="ribbon-heart"
                  label="Another ribbon"
                  onPress={() => setCharm((charm + 1) % CHARMS.length)}
                  testID="room-charm"
                />
              </>
            )}
            <IconButton
              icon="spark"
              label="A trick"
              onPress={() => stage.cue({ cue: 'trick', key: guest.key, trick: 'spin' })}
              testID="room-trick"
            />
            <IconButton
              icon="medal"
              label="Confetti"
              onPress={() => stage.cue({ cue: 'confetti' })}
              testID="room-confetti"
            />
          </>
        )
      }
      footer={
        room.open ? null : room.can ? (
          <Button
            label={t(tabletop ? 'ar.button.table' : photo ? 'ar.button.room' : 'ar.button.enter')}
            icon={tabletop ? 'table' : 'room'}
            size="big"
            wide
            onPress={() => void room.enter()}
            testID="room-enter"
          />
        ) : (
          <Words color="soft" align="center" testID="room-cannot">
            {CANNOT}
          </Words>
        )
      }
    />
  );
}
