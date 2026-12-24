/**
 * The pictures outside the app: icon, splash, notification sign. Wick, the lantern flame, inside a small snow globe.
 * Moulded vinyl, light from the upper left, few big shapes: it has to be Wick at 48 pixels, too.
 * `node apps/mobile/assets/draw/render.mjs` writes the PNG files.
 */

/** Night in Nana's attic. The same colour as the curtain of the title scene, so that the splash fades into it. */
export const NIGHT = '#171a3a';
export const AFTERNOON = ['#ffe3a6', '#ffbe6b', '#f28a56'];

const FLAME =
  'M494 92C512 178 676 262 676 420C676 536 602 612 500 612S324 536 324 420C324 332 386 302 404 224C434 240 448 260 454 286C482 234 496 170 494 92Z';
const CORE =
  'M500 262C522 320 622 362 622 458C622 532 570 576 500 576S378 532 378 458C378 406 418 386 434 340C454 352 462 364 468 380C486 346 498 308 500 262Z';

const defs = `
<radialGradient id="night" cx=".5" cy=".6" r=".64"><stop offset="0" stop-color="#4d86b8"/><stop offset=".5" stop-color="#2c5590"/><stop offset="1" stop-color="#18285f"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffdc8c"/><stop offset=".38" stop-color="#ffa63f" stop-opacity=".72"/><stop offset=".7" stop-color="#ff8a2e" stop-opacity=".22"/><stop offset="1" stop-color="#ff8a2e" stop-opacity="0"/></radialGradient>
<linearGradient id="flame" x1=".3" y1="0" x2=".62" y2="1"><stop offset="0" stop-color="#ffc24a"/><stop offset=".5" stop-color="#ff932f"/><stop offset="1" stop-color="#ee6420"/></linearGradient>
<linearGradient id="core" x1=".4" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".6" stop-color="#ffe071"/><stop offset="1" stop-color="#ffc13d"/></linearGradient>
<linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4dc"/><stop offset=".45" stop-color="#e3edfb"/><stop offset="1" stop-color="#9dbbe4"/></linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#f3b73e"/><stop offset="1" stop-color="#bb7415"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cf8a52"/><stop offset=".3" stop-color="#a7663a"/><stop offset="1" stop-color="#6e3d1f"/></linearGradient>
<linearGradient id="rim" x1=".15" y1=".1" x2=".85" y2=".95"><stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#cfe4fa" stop-opacity=".85"/><stop offset="1" stop-color="#8fb4df"/></linearGradient>
<linearGradient id="shine" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#ffffff" stop-opacity=".12"/></linearGradient>
<filter id="soft14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="soft24" x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="24"/></filter>
<filter id="soft6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<clipPath id="glass"><circle cx="500" cy="420" r="352"/></clipPath>
<clipPath id="flameClip"><path d="${FLAME}"/></clipPath>`;

const spark = (x, y, r, opacity = 1) =>
  `<path d="M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z" fill="#fff6d6" opacity="${opacity}"/>`;

const eye = (x) =>
  `<ellipse cx="${x}" cy="452" rx="33" ry="43" fill="#2b2540"/><circle cx="${x - 10}" cy="434" r="13" fill="#fff"/><circle cx="${x + 11}" cy="468" r="6" fill="#fff" opacity=".85"/>`;

/** The flame with its face. */
const wick = `
<path d="${FLAME}" fill="#a83a08"/>
<path d="${FLAME}" fill="url(#flame)" transform="translate(500 380) scale(.955) translate(-500 -380)"/>
<g clip-path="url(#flameClip)"><path d="M660 330C700 520 620 640 470 610C590 590 640 500 640 400Z" fill="#c8480f" opacity=".5" filter="url(#soft14)"/></g>
<path d="${CORE}" fill="url(#core)"/>
<path d="M352 430C350 380 372 344 396 322C388 356 384 392 392 430C396 452 360 460 352 430Z" fill="#fff" opacity=".72" filter="url(#soft6)"/>
<ellipse cx="412" cy="516" rx="31" ry="20" fill="#ff7d4d" opacity=".75"/><ellipse cx="588" cy="516" rx="31" ry="20" fill="#ff7d4d" opacity=".75"/>
${eye(438)}${eye(562)}
<path d="M460 508Q500 552 540 508" fill="none" stroke="#2b2540" stroke-width="17" stroke-linecap="round"/>`;

/** The whole snow globe, about 720 wide and 860 high, middle at x = 500. */
export const globe = `
<path d="M262 800H738Q764 800 770 826L790 896Q798 930 762 930H238Q202 930 210 896L230 826Q236 800 262 800Z" fill="#4f2911"/>
<path d="M268 796H732Q754 796 760 818L778 880Q786 908 754 908H246Q214 908 222 880L240 818Q246 796 268 796Z" fill="url(#wood)"/>
<path d="M264 812H736" stroke="#efbf85" stroke-width="9" stroke-linecap="round" opacity=".8"/>
<circle cx="500" cy="858" r="37" fill="#c79d5c"/><circle cx="500" cy="853" r="36" fill="#fff3d9"/><circle cx="500" cy="854" r="26" fill="#f3dfb4"/>
<g fill="#8a5c2a"><circle cx="490" cy="844" r="5.4"/><circle cx="510" cy="844" r="5.4"/><circle cx="490" cy="864" r="5.4"/><circle cx="510" cy="864" r="5.4"/></g>
<rect x="250" y="744" width="500" height="58" rx="28" fill="#8f560f"/><rect x="254" y="744" width="492" height="50" rx="25" fill="url(#brass)"/>
<circle cx="500" cy="420" r="366" fill="#101b45"/>
<circle cx="500" cy="420" r="352" fill="url(#night)"/>
<g clip-path="url(#glass)">
  <circle cx="500" cy="440" r="400" fill="url(#glow)" style="mix-blend-mode:screen"/>
  ${spark(262, 330, 26, 0.95)}${spark(742, 262, 22, 0.9)}${spark(716, 520, 16, 0.8)}${spark(306, 196, 14, 0.75)}${spark(640, 150, 13, 0.7)}${spark(230, 478, 13, 0.7)}
  <path d="M120 690C230 612 350 596 500 596S770 612 880 690V820H120Z" fill="url(#snow)"/>
  <ellipse cx="500" cy="622" rx="190" ry="26" fill="#ffb350" opacity=".6" filter="url(#soft14)"/>
</g>
${wick}
<g clip-path="url(#glass)"><path d="M500 772A352 352 0 0 1 200 604C300 730 700 730 800 604A352 352 0 0 1 500 772Z" fill="#ffffff" opacity=".18"/></g>
<circle cx="500" cy="420" r="350" fill="none" stroke="url(#rim)" stroke-width="22" opacity=".9"/>
<path d="M206 330C232 226 316 146 422 124C342 172 284 246 262 344C254 378 198 366 206 330Z" fill="url(#shine)"/>
<ellipse cx="246" cy="430" rx="19" ry="30" fill="#fff" opacity=".75" transform="rotate(-6 246 430)"/>
<path d="M786 520C770 590 730 650 676 692" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".45"/>`;

/** @param {number} size @param {string} inner */
const svg = (size, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs>${defs}</defs>${inner}</svg>`;
/** Puts the globe into the 1024 square: share = its height. */
const placed = (share, dy = 0) => {
  const k = (1024 * share) / 876;
  return `<g transform="translate(${512 - 500 * k} ${512 - 492 * k + dy}) scale(${k})">${globe}</g>`;
};

const light = `
<defs><radialGradient id="day" cx=".36" cy=".26" r=".95"><stop offset="0" stop-color="${AFTERNOON[0]}"/><stop offset=".48" stop-color="${AFTERNOON[1]}"/><stop offset="1" stop-color="${AFTERNOON[2]}"/></radialGradient></defs>
<rect width="1024" height="1024" fill="url(#day)"/>
<path d="M0 800Q512 740 1024 800V1024H0Z" fill="#b85a30" opacity=".26"/>`;
const dark = `
<defs><radialGradient id="dark" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#2c3470"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient></defs>
<rect width="1024" height="1024" fill="url(#dark)"/>`;
const ground = (y, width, colour, opacity) =>
  `<ellipse cx="520" cy="${y}" rx="${width}" ry="34" fill="${colour}" opacity="${opacity}" filter="url(#soft24)"/>`;

/** One colour on nothing: Android's themed icons and the sign in the status bar. */
const outline = `
<path fill-rule="evenodd" d="M500 54A366 366 0 0 1 744 693H750Q778 693 778 722V744Q778 772 750 772H740L784 890Q796 930 756 930H244Q204 930 216 890L260 772H250Q222 772 222 744V722Q222 693 250 693H256A366 366 0 0 1 500 54ZM500 112A308 308 0 1 0 500 728A308 308 0 1 0 500 112Z" fill="#fff"/>
<path d="${FLAME}" fill="#fff" transform="translate(500 420) scale(.94) translate(-500 -396)"/>
<g fill="#000" style="mix-blend-mode:destination-out"><ellipse cx="444" cy="478" rx="32" ry="42"/><ellipse cx="556" cy="478" rx="32" ry="42"/></g>`;

const k = (1024 * 0.6) / 876;
export const PICTURES = {
  // App Store and home screen of iPhones: no transparency, the system cuts the corners
  'icon.png': {
    size: 1024,
    opaque: true,
    svg: svg(1024, `${light}${ground(940, 330, '#8a3512', 0.55)}${placed(0.84, 6)}`),
  },
  'icon-dark.png': { size: 1024, svg: svg(1024, `${dark}${ground(940, 330, '#05060f', 0.6)}${placed(0.84, 6)}`) },
  'icon-tinted.png': {
    size: 1024,
    opaque: true,
    svg: svg(
      1024,
      `<rect width="1024" height="1024" fill="#000"/><g style="filter:grayscale(1) contrast(1.12) brightness(1.12)">${placed(0.84, 6)}</g>`,
    ),
  },
  // Android cuts any shape out of the inner two thirds
  'adaptive-foreground.png': { size: 1024, svg: svg(1024, `${ground(772, 190, '#8a3512', 0.5)}${placed(0.55, 0)}`) },
  'adaptive-background.png': { size: 1024, opaque: true, svg: svg(1024, light) },
  'adaptive-monochrome.png': {
    size: 1024,
    stencil: true,
    svg: svg(1024, `<g transform="translate(${512 - 500 * k} ${512 - 492 * k}) scale(${k})">${outline}</g>`),
  },
  'splash.png': { size: 768, svg: svg(768, placed(0.9, 0)) },
  'notification.png': {
    size: 96,
    stencil: true,
    svg: svg(96, `<g transform="translate(-40 -26) scale(1.1)">${outline}</g>`),
  },
};
