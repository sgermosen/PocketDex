/** What every component needs to know: the colour of the globe, calm motion, left hand, grown-up place. */
import { createContext, useContext, useMemo } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import type { RealmColours, Vinyl } from './colours.ts';
import { colours, HOME_REALM, vinyl } from './colours.ts';

export interface Theme {
  realm: RealmColours;
  /** The one strong colour of the moment, as a toy surface. */
  accent: Vinyl;
  /** Fewer particles, no shaking, no overshoot. From the settings or from the phone. */
  calm: boolean;
  leftHanded: boolean;
  /** Buttons instead of gestures. */
  bigButtons: boolean;
  /** Grown-up places: calm paper, plain words, no toys. */
  grownUp: boolean;
  /** Language of the texts, for example 'es-MX'. */
  language: string;
  /** Story lines are read out by themselves. */
  readAloud: boolean;
}

const plain: Theme = {
  realm: HOME_REALM,
  accent: vinyl(HOME_REALM.accent),
  calm: false,
  leftHanded: false,
  bigButtons: false,
  grownUp: false,
  language: 'en',
  readAloud: false,
};
const ThemeContext = createContext<Theme>(plain);

export interface ThemeProviderProps {
  realm?: RealmColours | undefined;
  calmMotion?: boolean | undefined;
  leftHanded?: boolean | undefined;
  bigButtons?: boolean | undefined;
  grownUp?: boolean | undefined;
  language?: string | undefined;
  readAloud?: boolean | undefined;
  children: React.ReactNode;
}

/** Values that are left out are taken from the provider around it. */
export function ThemeProvider({
  realm,
  calmMotion,
  leftHanded,
  bigButtons,
  grownUp,
  language,
  readAloud,
  children,
}: ThemeProviderProps) {
  const outer = useContext(ThemeContext);
  const reduced = useReducedMotion();
  const theme = useMemo((): Theme => {
    const quiet = grownUp ?? outer.grownUp;
    const colour = realm ?? outer.realm;
    return {
      realm: colour,
      accent: vinyl(quiet ? colours.navy : colour.accent),
      calm: calmMotion === undefined ? outer.calm || reduced : calmMotion || reduced,
      leftHanded: leftHanded ?? outer.leftHanded,
      bigButtons: bigButtons ?? outer.bigButtons,
      grownUp: quiet,
      language: language ?? outer.language,
      readAloud: readAloud ?? outer.readAloud,
    };
  }, [outer, realm, calmMotion, reduced, leftHanded, bigButtons, grownUp, language, readAloud]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = (): Theme => useContext(ThemeContext);

/** Colour of text and one-colour signs on the surface around them. Buttons and bubbles set it. */
const InkContext = createContext<string>(colours.ink);
export const Ink = InkContext.Provider;
export const useInk = (): string => useContext(InkContext);
