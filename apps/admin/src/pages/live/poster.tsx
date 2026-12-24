/** How the festival introduces itself in the app: its sky, its dates and its words. */

import { content } from '@game/content';
import type { EventDef } from '@game/core';
import { windowText } from '../../live/diff.ts';
import { SkyPicture } from '../../parts/sky-picture.tsx';
import { t } from './texts.ts';

export function FestivalPoster({ festival }: { festival: EventDef }) {
  const { theme } = festival;
  const usual = content.realms[0]?.theme;
  const accent = theme.accent ?? usual?.accent ?? '#ffb648';
  return (
    <div className="poster">
      <SkyPicture
        sky={theme.sky ?? usual?.sky ?? ['#4a5a9a', '#ffd0a0']}
        particles={theme.particles ?? usual?.particles}
      />
      <div className="poster-words">
        <p className="poster-when" style={{ borderColor: accent }}>
          {windowText(festival.window)}
        </p>
        <h3>{festival.name || t.name}</h3>
        <p className="strong">{festival.tagline || t.tagline}</p>
        <p className="muted">{festival.description || t.description}</p>
      </div>
    </div>
  );
}
