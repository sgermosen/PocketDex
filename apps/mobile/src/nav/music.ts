import { services } from '../services/index.ts';
import { createJukebox } from './jukebox.ts';

/** The one music player of the app. Screens use the hook useMusic. */
export const jukebox = createJukebox((id, wonder) => services.audio.music(id, wonder > 0 ? { wonder } : undefined));
