/**
 * The shader pieces of the stage. The engine glues them into its own programs ("shader modifiers"): each piece is a list
 * of uniforms and a body, there is no place for helper functions, every number in a fragment piece needs its precision.
 *
 * Uniforms (all vec4):
 *   stage_fog        rgb = light of the fog, a = strongest amount
 *   stage_fog_shape  x = begins at (m), y = strongest at (m), z = how high the lower colour of the sky reaches (1 = far up), w = time (s)
 *   stage_mist       x = amount, y = height of the feet (m), z = height of the creature (m), w = how far the colours are back, -0.2 to 1.3
 *   stage_glow       rgb = light, a = how much of the surface it covers
 *   stage_rim        rgb = light on the outline, a = prismatic 0-1
 *   stage_ribbon     x = height of the feet (m), y = height of the band (m), z = where the light has arrived, w = where it ends, 0 to 1.3
 *   stage_hole       see holeSurface
 *   stage_lamp       x = brightness (0.4 looks like the colour itself, 1 glows), y = flicker
 */
export interface ShaderPiece {
  uniforms: string;
  body: string;
}
export interface ShaderPieces {
  surface?: ShaderPiece;
  fragment?: ShaderPiece;
}

const lines = (...text: string[]): string => text.join('\n');
const vec4 = (...names: string[]): string => lines(...names.map((name) => `uniform highp vec4 ${name};`));

/** Both pieces end up in one program: each uniform may be declared only once. */
export function joinPieces({ surface, fragment }: ShaderPieces): ShaderPieces {
  if (!surface || !fragment) return { ...(surface ? { surface } : {}), ...(fragment ? { fragment } : {}) };
  const known = new Set(surface.uniforms.split('\n'));
  return {
    surface,
    fragment: { ...fragment, uniforms: lines(...fragment.uniforms.split('\n').filter((line) => !known.has(line))) },
  };
}

const fogBody = lines(
  'highp float stage_far = clamp((distance(camera_position, _surface.position) - stage_fog_shape.x) / (stage_fog_shape.y - stage_fog_shape.x), 0.0, 1.0);',
  'stage_far = stage_far * stage_far * (3.0 - 2.0 * stage_far) * stage_fog.a;',
  '_output_color.rgb = mix(_output_color.rgb, stage_fog.rgb, stage_far);',
);
/**
 * Houses between the camera and the keeper get a round window with a soft, dotted edge: whoever walks behind a house is
 * always seen. stage_hole: xyz = the keeper, w = radius of the window in metres, 0 = none.
 */
export const holeSurface: ShaderPiece = {
  uniforms: vec4('stage_hole'),
  body: lines(
    'if (stage_hole.w > 0.0) {',
    '  highp vec3 stage_line = stage_hole.xyz - camera_position;',
    '  highp float stage_long = length(stage_line);',
    '  stage_line /= stage_long;',
    '  highp vec3 stage_from = _surface.position - camera_position;',
    '  highp float stage_along = dot(stage_from, stage_line);',
    '  highp float stage_off = length(stage_from - stage_line * stage_along) / (stage_hole.w * (0.35 + 0.65 * clamp(stage_along / stage_long, 0.0, 1.0)));',
    '  highp float stage_before = 1.0 - smoothstep(stage_long - 3.2, stage_long - 1.6, stage_along);',
    '  highp float stage_open = stage_before * (1.0 - smoothstep(0.55, 1.0, stage_off));',
    '  highp float stage_grain = fract(52.9829189 * fract(0.06711056 * floor(gl_FragCoord.x) + 0.00583715 * floor(gl_FragCoord.y)));',
    '  if (stage_open > stage_grain) discard;',
    '}',
  ),
};

export const fogFragment: ShaderPiece = { uniforms: vec4('stage_fog', 'stage_fog_shape'), body: fogBody };
/** Land under the open sky: the haze lies low, far hills rise out of it. */
export const landFragment: ShaderPiece = {
  uniforms: vec4('stage_fog', 'stage_fog_shape'),
  body: lines(
    'highp float stage_range = distance(camera_position, _surface.position);',
    'highp float stage_far = clamp((stage_range - stage_fog_shape.x) / (stage_fog_shape.y - stage_fog_shape.x), 0.0, 1.0);',
    'stage_far = stage_far * stage_far * (3.0 - 2.0 * stage_far) * stage_fog.a;',
    'stage_far *= 1.0 - 0.5 * smoothstep(6.0, 58.0, _surface.position.y) * smoothstep(stage_fog_shape.y * 1.1, stage_fog_shape.y * 1.8, stage_range);',
    '_output_color.rgb = mix(_output_color.rgb, stage_fog.rgb, stage_far);',
  ),
};

/** A soft swirl without a texture: layered waves that bend each other. Writes stage_swirl, 0 to 1. */
const swirl = (point: string, speed: string): string =>
  lines(
    `highp vec3 stage_p = ${point};`,
    `highp float stage_t = ${speed};`,
    'stage_p += 0.55 * sin(stage_p.yzx * 1.7 + vec3(stage_t, stage_t * 0.7, -stage_t * 0.8));',
    'stage_p += 0.38 * sin(stage_p.zxy * 2.9 + vec3(-stage_t * 0.9, stage_t * 0.6, stage_t * 1.1));',
    'highp float stage_swirl = 0.5 + 0.25 * (sin(stage_p.x * 1.9 + stage_p.y) + sin(stage_p.z * 2.1 - stage_p.y * 1.3));',
  );

const facing = 'highp float stage_facing = clamp(dot(_surface.normal, _surface.view), 0.0, 1.0);';

/** Prismatic friends: every colour turned around the wheel, with a skin like mother-of-pearl. */
const pearl = lines(
  'highp float stage_turn = 2.1 + 0.5 * sin(_surface.position.y * 4.0 + stage_fog_shape.w * 0.6);',
  'highp vec3 stage_axis = vec3(0.57735);',
  'highp vec3 stage_hue = _surface.diffuse_color.rgb;',
  'stage_hue = stage_hue * cos(stage_turn) + cross(stage_axis, stage_hue) * sin(stage_turn) + stage_axis * dot(stage_axis, stage_hue) * (1.0 - cos(stage_turn));',
  'highp vec3 stage_pearl = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + stage_facing * 1.3 + _surface.position.y * 0.8 + stage_fog_shape.w * 0.08));',
  'highp float stage_lively = clamp(3.0 * (max(stage_hue.r, max(stage_hue.g, stage_hue.b)) - min(stage_hue.r, min(stage_hue.g, stage_hue.b))), 0.25, 1.0);',
  'stage_hue = mix(clamp(stage_hue, 0.0, 1.0), stage_pearl, stage_lively * (0.12 + 0.45 * pow(1.0 - stage_facing, 2.0)));',
  '_surface.diffuse_color.rgb = mix(_surface.diffuse_color.rgb, stage_hue, stage_rim.a);',
  '_surface.roughness = mix(_surface.roughness, 0.16, stage_rim.a);',
);
const glitter = lines(
  'highp vec3 stage_cell = floor(_surface.position * 46.0);',
  'highp float stage_star = fract(sin(dot(stage_cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);',
  'highp float stage_blink = pow(0.5 + 0.5 * sin(stage_fog_shape.w * 2.4 + stage_star * 6.2832), 12.0);',
  '_output_color.rgb += vec3(1.0, 0.97, 0.88) * step(0.965, stage_star) * stage_blink * 1.6 * stage_rim.a;',
);
const outline = lines(
  'highp float stage_outline = pow(1.0 - clamp(dot(_surface.normal, _surface.view), 0.0, 1.0), 3.0);',
  '_output_color.rgb += stage_rim.rgb * stage_outline;',
);

export const creatureFragment: ShaderPiece = {
  uniforms: vec4('stage_fog', 'stage_fog_shape', 'stage_rim'),
  body: lines(outline, fogBody),
};
export const prismaticSurface: ShaderPiece = {
  uniforms: vec4('stage_rim', 'stage_fog_shape'),
  body: lines(facing, pearl),
};
export const prismaticFragment: ShaderPiece = {
  uniforms: vec4('stage_fog', 'stage_fog_shape', 'stage_rim'),
  body: lines(outline, glitter, fogBody),
};

/** Somebody in the Mist, seen on the map: a silver-blue figure that drifts. */
export const veiledSurface: ShaderPiece = {
  uniforms: vec4('stage_fog_shape'),
  body: lines(
    'highp float stage_grey = dot(_surface.diffuse_color.rgb, vec3(0.30, 0.55, 0.15));',
    '_surface.diffuse_color.rgb = vec3(0.50, 0.61, 0.82) * (0.45 + 0.70 * stage_grey);',
    '_surface.roughness = 0.75;',
  ),
};
export const veiledFragment: ShaderPiece = {
  uniforms: vec4('stage_fog', 'stage_fog_shape', 'stage_rim'),
  body: lines(
    swirl('_surface.position * 1.1', 'stage_fog_shape.w * 0.7'),
    '_output_color.rgb = mix(_output_color.rgb, vec3(0.62, 0.74, 0.98), 0.15 + 0.4 * stage_swirl);',
    outline,
    fogBody,
  ),
};

/** Hero of a scene: the Mist drains its colours, they come back in a wave from the feet up, and it can be wrapped in light. */
export const heroSurface: ShaderPiece = {
  uniforms: vec4('stage_mist', 'stage_rim', 'stage_fog_shape'),
  body: lines(
    facing,
    'if (stage_rim.a > 0.001) {',
    pearl,
    '}',
    'highp float stage_height = (_surface.position.y - stage_mist.y) / max(stage_mist.z, 0.01);',
    'highp float stage_edge = stage_height + 0.05 * sin(_surface.position.x * 9.0 / max(stage_mist.z, 0.01) + stage_fog_shape.w * 3.0) + 0.04 * sin(_surface.position.z * 11.0 / max(stage_mist.z, 0.01) - stage_fog_shape.w * 2.3);',
    'highp float stage_cover = stage_mist.x * smoothstep(stage_mist.w - 0.10, stage_mist.w + 0.10, stage_edge);',
    'highp float stage_grey = dot(_surface.diffuse_color.rgb, vec3(0.30, 0.55, 0.15));',
    '_surface.diffuse_color.rgb = mix(_surface.diffuse_color.rgb, vec3(0.44, 0.55, 0.76) * (0.28 + 0.80 * stage_grey), stage_cover * 0.94);',
    '_surface.roughness = mix(_surface.roughness, 0.85, stage_cover);',
  ),
};
export const heroFragment: ShaderPiece = {
  uniforms: vec4('stage_fog', 'stage_fog_shape', 'stage_mist', 'stage_rim', 'stage_glow'),
  body: lines(
    outline,
    'if (stage_rim.a > 0.001) {',
    glitter,
    '}',
    swirl('_surface.position * 3.4 / max(stage_mist.z, 0.2)', 'stage_fog_shape.w * 0.7'),
    'highp float stage_wisp = stage_cover * smoothstep(0.35, 0.95, stage_swirl) * 0.5;',
    '_output_color.rgb = mix(_output_color.rgb, vec3(0.62, 0.74, 0.96), stage_wisp);',
    // the bright seam between grey and colour, only while the wave is on its way
    'highp float stage_seam = (1.0 - smoothstep(0.0, 0.09, abs(stage_edge - stage_mist.w))) * step(0.005, stage_mist.x) * step(-0.15, stage_mist.w) * step(stage_mist.w, 1.25);',
    '_output_color.rgb += vec3(2.6, 2.1, 1.2) * stage_seam;',
    '_output_color.rgb = mix(_output_color.rgb, stage_glow.rgb * (0.78 + 0.5 * stage_outline), stage_glow.a);',
    fogBody,
  ),
};

/** A shell of drifting Mist: thick where the eye looks through its middle, nothing at its edge. */
export const mistFragment: ShaderPiece = {
  uniforms: vec4('stage_mist', 'stage_fog_shape'),
  body: lines(
    swirl(
      '_surface.position * 2.2 / max(stage_mist.z, 0.2) + vec3(0.0, -stage_fog_shape.w * 0.10, 0.0)',
      'stage_fog_shape.w * 0.45',
    ),
    'highp float stage_middle = clamp(abs(dot(normalize(_surface.normal), _surface.view)), 0.0, 1.0);',
    'stage_middle = stage_middle * stage_middle * stage_middle;',
    'highp float stage_thick = 0.25 * stage_mist.x + 0.75 * smoothstep(0.60 - 0.60 * stage_mist.x, 1.10 - 0.52 * stage_mist.x, stage_swirl + 0.18 * stage_mist.x);',
    '_output_color.rgb = mix(vec3(0.27, 0.38, 0.70), vec3(0.98, 1.04, 1.18), smoothstep(0.12, 0.88, stage_swirl));',
    '_output_color.a = stage_middle * stage_thick * clamp(stage_mist.x * 1.4, 0.0, 1.0) * 0.78;',
  ),
};

/** A low cloud of Mist on a flat sign that always looks at us. Drawn by numbers, because a picture would stand still. */
export const cloudFragment: ShaderPiece = {
  uniforms: vec4('stage_fog_shape'),
  body: lines(
    'highp vec2 stage_q = _surface.diffuse_texcoord * 2.0 - 1.0;',
    swirl('vec3(stage_q * 1.5, 0.0) + _surface.position * 0.7', 'stage_fog_shape.w * 0.5'),
    '_output_color.rgb = mix(vec3(0.34, 0.45, 0.76), vec3(0.98, 1.03, 1.16), smoothstep(0.15, 0.85, stage_swirl));',
    '_output_color.a = smoothstep(1.0, 0.05, length(stage_q) + 0.45 * (0.6 - stage_swirl)) * 0.72;',
  ),
};

/**
 * Ribbon of light that runs up around somebody: a white tip and a long tail. It is a surface piece because the engine measures
 * how much something blooms before the fragment pieces run. What cannot be seen is thrown away: the engine makes black light
 * of an opaque model visible as a pale veil.
 */
export const ribbonSurface: ShaderPiece = {
  uniforms: vec4('stage_ribbon', 'stage_glow'),
  body: lines(
    'highp float stage_way = (_surface.position.y - stage_ribbon.x) / max(stage_ribbon.y, 0.01);',
    'highp float stage_seen = (1.0 - smoothstep(stage_ribbon.z - 0.03, stage_ribbon.z, stage_way)) * smoothstep(stage_ribbon.w, stage_ribbon.w + 0.45, stage_way);',
    'highp float stage_tip = smoothstep(stage_ribbon.z - 0.22, stage_ribbon.z, stage_way);',
    'if (stage_seen < 0.01) discard;',
    '_surface.diffuse_color = vec4(mix(stage_glow.rgb * 1.6, vec3(3.2, 3.0, 2.6), stage_tip), 1.0);',
    '_surface.alpha = stage_seen;',
  ),
};

/** Things that shine by themselves: the vertex colour is the colour of the light. */
export const lampSurface: ShaderPiece = {
  uniforms: vec4('stage_lamp', 'stage_fog_shape', 'stage_hole'),
  body: lines(
    holeSurface.body,
    'highp float stage_flicker = 1.0 + stage_lamp.y * (0.6 * sin(stage_fog_shape.w * 9.0 + _surface.position.x * 3.0) + 0.4 * sin(stage_fog_shape.w * 15.7 + _surface.position.y * 5.0));',
    '_surface.diffuse_color.rgb *= stage_lamp.x * stage_flicker;',
  ),
};

/**
 * Thin glass: nearly invisible in the middle, a bright line at the edge, one soft window reflected in it. stage_lamp: x = light of this window,
 * stage_mist: x = how much of it lies in the mist.
 */
export const glassFragment: ShaderPiece = {
  uniforms: vec4('stage_glass', 'stage_lamp', 'stage_mist'),
  body: lines(
    'highp vec3 stage_out = normalize(_surface.normal);',
    'highp float stage_edge = pow(1.0 - clamp(abs(dot(stage_out, _surface.view)), 0.0, 1.0), 2.6);',
    'highp vec3 stage_mirror = reflect(-_surface.view, stage_out);',
    'highp vec3 stage_window_at = normalize(vec3(-0.55, 0.62, 0.56));',
    // a tall window with round corners and a cross in it, soft like everything here
    'highp vec3 stage_lamp_side = normalize(cross(vec3(0.0, 1.0, 0.0), stage_window_at));',
    'highp vec3 stage_lamp_up = cross(stage_window_at, stage_lamp_side);',
    'highp vec2 stage_pane = vec2(dot(stage_mirror, stage_lamp_side), dot(stage_mirror, stage_lamp_up));',
    'highp vec2 stage_frame = abs(stage_pane) / vec2(0.30, 0.42);',
    'highp float stage_window = (1.0 - smoothstep(0.72, 1.12, pow(pow(stage_frame.x, 5.0) + pow(stage_frame.y, 5.0), 0.2))) * step(0.0, dot(stage_mirror, stage_window_at));',
    'stage_window *= smoothstep(0.012, 0.045, abs(stage_pane.x)) * smoothstep(0.012, 0.045, abs(stage_pane.y - 0.04)) * (0.65 + 0.35 * smoothstep(-0.4, 0.4, stage_pane.y));',
    '_output_color.rgb = stage_glass.rgb * (0.7 + 0.8 * stage_edge) + vec3(0.9) * stage_window;',
    // coloured glass is denser, but the window in it stays a reflection: it must not cover the streets
    '_output_color.a = clamp((0.05 + 0.66 * stage_edge) * stage_glass.a + stage_lamp.x * stage_window * min(stage_glass.a, 1.4), 0.0, 1.0) * (1.0 - stage_mist.x);',
  ),
};

/**
 * Mist before our own eyes, in the colour of the haze. stage_mist: x = how much of the picture it hides.
 * The engine keeps what glows in a picture of its own, and only what glows itself covers anything there. So the veil glows, too, but in black.
 */
export const veilSurface: ShaderPiece = {
  uniforms: vec4('stage_mist'),
  body: '_surface.diffuse_color = vec4(vec3(0.004), stage_mist.x);',
};
export const veilFragment: ShaderPiece = { uniforms: vec4('stage_fog'), body: '_output_color.rgb = stage_fog.rgb;' };

/** Edge of our own globe: only the part near the player can be seen. stage_dome: xyz = player, w = how far it shines (m). */
export const domeFragment: ShaderPiece = {
  uniforms: vec4('stage_dome', 'stage_glass', 'stage_fog_shape'),
  body: lines(
    'highp float stage_away = distance(_surface.position, stage_dome.xyz);',
    'highp float stage_near = 1.0 - smoothstep(stage_dome.w * 0.25, stage_dome.w, stage_away);',
    'highp float stage_wave = 0.5 + 0.5 * sin(stage_away * 0.55 - stage_fog_shape.w * 1.6);',
    'highp float stage_foot = exp(-max(_surface.position.y, 0.0) * 0.22);',
    'highp float stage_sparkle = pow(0.5 + 0.5 * sin(_surface.position.x * 1.7 + stage_fog_shape.w) * sin(_surface.position.y * 2.3 - stage_fog_shape.w * 0.7) * sin(_surface.position.z * 1.9), 14.0);',
    '_output_color.rgb = stage_glass.rgb * (0.8 + 0.5 * stage_wave + 0.9 * stage_foot);',
    '_output_color.a = stage_near * (0.12 + 0.10 * stage_wave + 0.40 * stage_foot + 0.6 * stage_sparkle) * stage_glass.a;',
  ),
};

/**
 * Sky dome. stage_sky_top: a = stars, stage_sky_low: a = reflections of our glass, stage_sun: direction and strength of the
 * glow, stage_sun_color: rgb.
 */
export const skyFragment: ShaderPiece = {
  uniforms: vec4('stage_sky_top', 'stage_sky_low', 'stage_fog', 'stage_fog_shape', 'stage_sun', 'stage_sun_color'),
  body: lines(
    'highp vec3 stage_dir = -normalize(_surface.view);',
    'highp float stage_up = stage_dir.y;',
    'highp vec3 stage_air = mix(stage_fog.rgb, stage_sky_low.rgb, smoothstep(-0.02, 0.24 * stage_fog_shape.z, stage_up));',
    'stage_air = mix(stage_air, stage_sky_top.rgb, smoothstep(0.10 * stage_fog_shape.z, 0.80 * stage_fog_shape.z, stage_up));',
    'highp float stage_sunny = max(dot(stage_dir, stage_sun.xyz), 0.0);',
    'stage_air += stage_sun_color.rgb * stage_sun.w * (0.22 * pow(stage_sunny, 5.0) + 0.45 * pow(stage_sunny, 40.0) + 2.2 * smoothstep(0.9975, 0.9990, stage_sunny));',
    // a few long soft clouds
    'highp float stage_band = stage_dir.x * 2.6 + 1.7 * sin(stage_dir.z * 2.1 + stage_fog_shape.w * 0.012) + stage_fog_shape.w * 0.01;',
    'highp float stage_cloud = sin(stage_band) * 0.5 + 0.3 * sin(stage_band * 2.3 + stage_up * 9.0) + 0.2 * sin(stage_band * 4.7 - stage_up * 17.0);',
    'stage_cloud = smoothstep(0.15, 0.85, stage_cloud) * smoothstep(0.05, 0.20, stage_up) * smoothstep(0.62, 0.30, stage_up);',
    'stage_air = mix(stage_air, stage_air * 1.12 + stage_sun_color.rgb * 0.10, stage_cloud * 0.55 * (1.0 - stage_sky_top.a));',
    'if (stage_sky_top.a > 0.01) {',
    '  highp vec2 stage_grid = vec2(atan(stage_dir.z, stage_dir.x) * 13.0, stage_up * 26.0);',
    '  highp vec2 stage_home = floor(stage_grid);',
    '  highp float stage_dice = fract(sin(dot(stage_home, vec2(127.1, 311.7))) * 43758.5453);',
    '  highp vec2 stage_place = vec2(0.2) + 0.6 * vec2(fract(stage_dice * 17.0), fract(stage_dice * 41.0));',
    '  highp float stage_spot = 1.0 - smoothstep(0.02, 0.09 + 0.07 * fract(stage_dice * 7.0), distance(fract(stage_grid), stage_place));',
    '  highp float stage_twinkle = 0.6 + 0.4 * sin(stage_fog_shape.w * (0.8 + stage_dice * 2.0) + stage_dice * 40.0);',
    '  stage_air += vec3(1.0, 0.96, 0.86) * stage_spot * step(0.62, stage_dice) * stage_twinkle * stage_sky_top.a * smoothstep(0.03, 0.25, stage_up) * 0.9;',
    '}',
    // two bowed windows, mirrored in the glass above us
    'highp float stage_round = length(vec2(stage_dir.x + 0.42, stage_up - 0.34) * vec2(1.0, 1.25));',
    'highp float stage_bow = smoothstep(0.36, 0.40, stage_round) * smoothstep(0.52, 0.47, stage_round) * smoothstep(0.10, 0.30, stage_up) * smoothstep(-0.05, -0.30, stage_dir.x) * step(stage_dir.z, 0.0);',
    'stage_air += vec3(0.10, 0.11, 0.12) * stage_bow * stage_sky_low.a;',
    '_output_color.rgb = stage_air;',
  ),
};
