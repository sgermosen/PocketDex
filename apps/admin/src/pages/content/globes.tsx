import { SkyPicture } from '../../parts/sky-picture.tsx';
import type { BrowserProps } from './content.tsx';
import { t } from './texts.ts';

export function Globes({ raw, linkTo }: BrowserProps) {
  return (
    <ul className="globes">
      {raw.realms.map((globe) => (
        <li key={globe.id}>
          <a className="card globe-card" href={linkTo(['globes', globe.id])}>
            <SkyPicture sky={globe.theme.sky} particles={globe.theme.particles} ground={globe.theme.ground} />
            <span className="globe-words">
              <span className="muted small">{t.globe(globe.order)}</span>
              <span className="globe-name">{globe.name}</span>
              <span>{globe.tagline}</span>
              <span className="muted small">
                {t.globeCounts(raw.species.filter((s) => s.realm === globe.id).length, globe.stages.length)}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
