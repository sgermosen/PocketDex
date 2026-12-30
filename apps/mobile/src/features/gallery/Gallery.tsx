/** Every component and effect in all states. Development only: it is not part of a store build. */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import { IconButton, Page, SPACE } from '../../ui/index.ts';
import { Code } from './pages/Code.tsx';
import { Controls } from './pages/Controls.tsx';
import { Cosmetics } from './pages/Cosmetics.tsx';
import { Effects } from './pages/Effects.tsx';
import { Form } from './pages/Form.tsx';
import { Frame } from './pages/Frame.tsx';
import { Games } from './pages/Games.tsx';
import { Icons } from './pages/Icons.tsx';
import { Pieces } from './pages/Pieces.tsx';
import { Posters } from './pages/Posters.tsx';
import { Room } from './pages/Room.tsx';
import { Sheets } from './pages/Sheets.tsx';
import { Shell } from './pages/Shell.tsx';
import { Speed } from './pages/Speed.tsx';
import { Story } from './pages/Story.tsx';
import { Surfaces } from './pages/Surfaces.tsx';
import { Type } from './pages/Type.tsx';

interface GalleryPage {
  title: string;
  icon: IconName;
  component: React.ComponentType<{ first?: string | undefined }>;
  /** Uses the whole screen instead of a scrolling page. */
  whole?: boolean;
}
export const PAGES = {
  controls: { title: 'Controls', icon: 'settings', component: Controls },
  surfaces: { title: 'Surfaces', icon: 'tab-album', component: Surfaces },
  pieces: { title: 'Pieces', icon: 'tab-garden', component: Pieces },
  cosmetics: { title: 'To wear', icon: 'slot-outfit', component: Cosmetics },
  sheets: { title: 'Sheets', icon: 'tab-album', component: Sheets, whole: true },
  form: { title: 'Typing', icon: 'sign-mail', component: Form, whole: true },
  frame: { title: 'Over the picture', icon: 'photo', component: Frame, whole: true },
  room: { title: 'The real room', icon: 'room', component: Room, whole: true },
  story: { title: 'Story', icon: 'story', component: Story, whole: true },
  effects: { title: 'Effects', icon: 'mist', component: Effects, whole: true },
  games: { title: 'Soothing games', icon: 'heart', component: Games, whole: true },
  posters: { title: 'Festivals', icon: 'ribbon-star', component: Posters, whole: true },
  code: { title: 'The place as a code', icon: 'sign-code', component: Code, whole: true },
  shell: { title: 'Shell', icon: 'tab-globe', component: Shell, whole: true },
  speed: { title: 'Speed', icon: 'walk', component: Speed, whole: true },
  icons: { title: 'Icons', icon: 'spark', component: Icons },
  type: { title: 'Letters', icon: 'sign-text-size', component: Type },
} as const satisfies Record<string, GalleryPage>;
export type GalleryPageId = keyof typeof PAGES;
const isPage = (id: string | undefined): id is GalleryPageId => id !== undefined && Object.hasOwn(PAGES, id);

/** page: 'pieces', or 'effects/mist' for one thing on a page. What comes behind the first slash belongs to the page. */
export function Gallery({ page, onBack }: { page?: string | undefined; onBack?: () => void }) {
  const [wanted, ...rest] = (page ?? '').split('/');
  const detail = rest.join('/') || undefined;
  const [id, setId] = useState<GalleryPageId>(isPage(wanted) ? wanted : 'controls');
  const insets = useSafeAreaInsets();
  const { title, icon, component: Content, whole }: GalleryPage = PAGES[id];
  if (whole) return <Content first={detail} />;
  return (
    <Page title={title} icon={icon} ground="paper" onBack={onBack} testID={`gallery-${id}`}>
      <View style={[styles.pages, { marginTop: insets.top ? 0 : SPACE.tiny }]}>
        {(Object.keys(PAGES) as GalleryPageId[]).map((one) => (
          <IconButton
            key={one}
            icon={PAGES[one].icon}
            label={PAGES[one].title}
            held={one === id}
            onPress={() => setId(one)}
            size={48}
          />
        ))}
      </View>
      <Content first={detail} />
    </Page>
  );
}

const styles = StyleSheet.create({
  pages: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small, justifyContent: 'center' },
});

export function GalleryScreen({ params }: { params: Screens['gallery'] }) {
  return <Gallery page={params?.page} onBack={nav.back} />;
}
