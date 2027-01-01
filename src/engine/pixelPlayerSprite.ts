/**
 * Crisp 16-bit Pixel-Art Football Player Sprite System (28×28 RGBA DataTextures)
 *
 * Replaces flat blocky 3D boxes with authentic retro pixel-art football sprites
 * (Sensible Soccer / Retro Bowl / Kairosoft vibe):
 * - Rounded head & shaded hair crown (zero square cubes)
 * - Athletic sloping shoulders, collar, sleeves, shorts, knees, cuffed socks & boots
 * - Automatic 1px dark-navy pixel outline around every silhouette
 * - Real kit pattern support (solid, stripes, hoops, sash, half-and-half)
 * - Directional views (front / back / side, mirrored for left/right)
 * - Live poses (idle, run1, run2, kick, celebrate, dive)
 * - Role sprites (outfield, gk, referee, linesman, coach, fourth_official, sub)
 * - Pure Uint8Array RGBA output so Node unit tests verify every pixel without a DOM
 */

import * as THREE from 'three';

export const PIXEL_SPRITE_SIZE = 28;
/** Texture output resolution (2× integer upscale for crisp pixel interiors + soft anti-aliased edges) */
export const PIXEL_SPRITE_TEX_SIZE = PIXEL_SPRITE_SIZE * 2;

export type PixelSpriteView = 'front' | 'back' | 'side';
export type PixelSpritePose = 'idle' | 'run1' | 'run2' | 'kick' | 'celebrate' | 'dive';
export type PixelSpriteRole =
  | 'outfield'
  | 'gk'
  | 'referee'
  | 'linesman'
  | 'coach'
  | 'fourth_official'
  | 'sub'
  | 'steward'
  | 'camera_op'
  | 'photographer'
  | 'presenter'
  | 'ball_kid';

export type PixelKitPattern =
  | 'solid'
  | 'stripes'
  | 'hoops'
  | 'sash'
  | 'halves'
  | string;

export interface PixelPlayerPalette {
  role: PixelSpriteRole;
  jerseyHex: string;
  jerseySecondaryHex?: string;
  kitPattern?: PixelKitPattern;
  shortsHex: string;
  sockHex: string;
  skinHex: string;
  hairHex: string;
  /** Optional accent (trim / tie / bib override) */
  trimHex?: string;
  /** Referee card color ('yellow' | 'red') when raised */
  cardColor?: 'yellow' | 'red' | null;
  /** GK glove color or prop accent */
  gloveHex?: string;
  /** Whether a linesman flag or 4th official board is raised */
  propRaised?: boolean;
  /** Warmup bib color for substitutes */
  bibHex?: string;
}

export interface PixelSpriteSelection {
  view: PixelSpriteView;
  flipX: boolean;
  pose: PixelSpritePose;
}

// ---------------------------------------------------------------------------
// 28×28 hand-crafted pixel templates (1 char per pixel, strictly 28×28)
// Legend:
//   .  transparent
//   h  hair highlight      H  hair base
//   S  skin base           s  skin shadow / neck / jaw
//   E  eye                 c  cheek highlight
//   L  jersey highlight    J  jersey base       j  jersey shadow
//   T  jersey trim/collar/cuff
//   P  shorts base         p  shorts shadow
//   W  sock base           w  sock shadow       C  sock cuff
//   B  boot leather        b  boot sole/stud highlight
//   G  glove / bright prop (GK gloves, clipboard sheet, ref card, LED screen)
//   K  dark prop (flag pole, tie, clipboard frame, board frame, whistle)
// ---------------------------------------------------------------------------

// Utility: pad/assert templates are strictly 28×28 in tests
const FRONT_IDLE: readonly string[] = [
  '............................',
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHSSSSSSSSHH........',
  '........HSSESSSSESsH........',
  '........HSScSSSScSsH........',
  '.........SSSSSSSSsS.........',
  '..........ssSSSSss..........',
  '...........sTTTss...........',
  '........LLJJJJJJJJLL........',
  '.......LLJJJJJJJJJJLL.......',
  '......TSsJJJJJJJJJJsST......',
  '......SS.jJJJJJJJJj.SS......',
  '......SS.jJJJJJJJJj.SS......',
  '......Gs.TTTTTTTTTT.sG......',
  '.........PPPPPPPPPP.........',
  '.........PPPPppPPPP.........',
  '.........PPPp..pPPP.........',
  '.........SSs....sSS.........',
  '.........CCW....WCC.........',
  '.........WWw....wWW.........',
  '.........WWw....wWW.........',
  '........BBBB....BBBB........',
  '........bbbb....bbbb........',
  '............................',
];

const FRONT_RUN1: readonly string[] = [
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHSSSSSSSSHH........',
  '........HSSESSSSESsH........',
  '........HSScSSSScSsH........',
  '.........SSSSSSSSsS.........',
  '..........ssSSSSss..........',
  '...........sTTTss...........',
  '........LLJJJJJJJJLL........',
  '.......TLJJJJJJJJJJLT.......',
  '......SS.JJJJJJJJJJ.ST......',
  '......Gs.JJJJJJJJJJ.SS......',
  '.........jJJJJJJJJj.sG......',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '........PPPPp..pPPPP........',
  '........PPPp....pPPP........',
  '.......SSs........sSS.......',
  '.......CCW........WCC.......',
  '.......WWw........wWW.......',
  '.......BBw........wWW.......',
  '......BBBB........BBBB......',
  '......bbbb........bbbb......',
  '............................',
  '............................',
];

const FRONT_RUN2: readonly string[] = [
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHSSSSSSSSHH........',
  '........HSSESSSSESsH........',
  '........HSScSSSScSsH........',
  '.........SSSSSSSSsS.........',
  '..........ssSSSSss..........',
  '...........sTTTss...........',
  '........LLJJJJJJJJLL........',
  '.......TLJJJJJJJJJJLT.......',
  '......TS.JJJJJJJJJJ.SS......',
  '......SS.JJJJJJJJJJ.sG......',
  '......Gs.jJJJJJJJJj.........',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '........PPPPp..pPPPP........',
  '........PPPp....pPPP........',
  '........SSs......sSS........',
  '........CCW......WCC........',
  '........WWw......wWW........',
  '........WWw......wBB........',
  '.......BBBB......BBBB.......',
  '.......bbbb......bbbb.......',
  '............................',
  '............................',
];

const FRONT_KICK: readonly string[] = [
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHSSSSSSSSHH........',
  '........HSSESSSSESsH........',
  '........HSScSSSScSsH........',
  '.........SSSSSSSSsS.........',
  '..........ssSSSSss..........',
  '...........sTTTss...........',
  '.......LLLJJJJJJJJLL........',
  '......TSsJJJJJJJJJJLT.......',
  '.....SS..JJJJJJJJJJ.SS......',
  '.....Gs..jJJJJJJJJj..SS.....',
  '.........jJJJJJJJJj..sG.....',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '.........PPPPppPPPPPP.......',
  '.........PPPp...pPPPP.......',
  '.........SSs.....sSSs.......',
  '.........CCW......WCC.......',
  '.........WWw......WWw.......',
  '.........WWw......BBBBb.....',
  '........BBBB......bbbbb.....',
  '........bbbb................',
  '............................',
  '............................',
];

const FRONT_CELEBRATE: readonly string[] = [
  '............................',
  '.....Gs..............sG.....',
  '.....SS..hhHHHHHHHh..SS.....',
  '.....TS.hHHHHHHHHHHh.ST.....',
  '......LLHHHHHHHHHHHHLL......',
  '......LLHHSSSSSSSSHHLL......',
  '.......LHSSESSSSESsHL.......',
  '.......JJSScSSSScSsJJ.......',
  '........JSSSSSSSSsSJ........',
  '.........JssSSSSssJ.........',
  '.........JJsTTTssJJ.........',
  '.........JJJJJJJJJJ.........',
  '.........JJJJJJJJJJ.........',
  '.........JJJJJJJJJJ.........',
  '.........jJJJJJJJJj.........',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '.........PPPPppPPPP.........',
  '.........PPPp..pPPP.........',
  '.........SSs....sSS.........',
  '.........CCW....WCC.........',
  '.........WWw....wWW.........',
  '.........WWw....wWW.........',
  '........BBBB....BBBB........',
  '........bbbb....bbbb........',
  '............................',
  '............................',
  '............................',
];

const BACK_IDLE: readonly string[] = [
  '............................',
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '.........HHhhhhhhHH.........',
  '..........sHHHHHHs..........',
  '...........sTTTss...........',
  '........LLJJJJJJJJLL........',
  '.......LLJJJJTTJJJJLL.......',
  '......TSsJJJJTTJJJJsST......',
  '......SS.jJJJTTJJJj.SS......',
  '......SS.jJJJJJJJJj.SS......',
  '......Gs.TTTTTTTTTT.sG......',
  '.........PPPPPPPPPP.........',
  '.........PPPPppPPPP.........',
  '.........PPPp..pPPP.........',
  '.........SSs....sSS.........',
  '.........CCW....WCC.........',
  '.........WWw....wWW.........',
  '.........WWw....wWW.........',
  '........BBBB....BBBB........',
  '........bbbb....bbbb........',
  '............................',
];

const BACK_RUN1: readonly string[] = [
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '.........HHhhhhhhHH.........',
  '..........sHHHHHHs..........',
  '...........sTTTss...........',
  '........LLJJJJJJJJLL........',
  '.......TLJJJJTTJJJJLT.......',
  '......SS.JJJJTTJJJJ.ST......',
  '......Gs.JJJJTTJJJJ.SS......',
  '.........jJJJJJJJJj.sG......',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '........PPPPp..pPPPP........',
  '........PPPp....pPPP........',
  '.......SSs........sSS.......',
  '.......CCW........WCC.......',
  '.......WWw........wWW.......',
  '.......BBw........wWW.......',
  '......BBBB........BBBB......',
  '......bbbb........bbbb......',
  '............................',
  '............................',
];

const BACK_RUN2: readonly string[] = [
  '............................',
  '...........hhhhhh...........',
  '.........hhHHHHHHHh.........',
  '........hHHHHHHHHHHh........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '........HHHHHHHHHHHH........',
  '.........HHhhhhhhHH.........',
  '..........sHHHHHHs..........',
  '...........sTTTss...........',
  '........LLJJJJJJJJLL........',
  '.......TLJJJJTTJJJJLT.......',
  '......TS.JJJJTTJJJJ.SS......',
  '......SS.JJJJTTJJJJ.sG......',
  '......Gs.jJJJJJJJJj.........',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '........PPPPp..pPPPP........',
  '........PPPp....pPPP........',
  '........SSs......sSS........',
  '........CCW......WCC........',
  '........WWw......wWW........',
  '........WWw......wBB........',
  '.......BBBB......BBBB.......',
  '.......bbbb......bbbb.......',
  '............................',
  '............................',
];

const BACK_CELEBRATE: readonly string[] = [
  '............................',
  '.....Gs..............sG.....',
  '.....SS..hhHHHHHHHh..SS.....',
  '.....TS.hHHHHHHHHHHh.ST.....',
  '......LLHHHHHHHHHHHHLL......',
  '......LLHHHHHHHHHHHHLL......',
  '.......LHHHHHHHHHHHHL.......',
  '.......JJHHHHHHHHHHJJ.......',
  '........JHHhhhhhhHHJ........',
  '.........JsHHHHHHsJ.........',
  '.........JJsTTTssJJ.........',
  '.........JJJJTTJJJJ.........',
  '.........JJJJTTJJJJ.........',
  '.........JJJJTTJJJJ.........',
  '.........jJJJJJJJJj.........',
  '.........TTTTTTTTTT.........',
  '.........PPPPPPPPPP.........',
  '.........PPPPppPPPP.........',
  '.........PPPp..pPPP.........',
  '.........SSs....sSS.........',
  '.........CCW....WCC.........',
  '.........WWw....wWW.........',
  '.........WWw....wWW.........',
  '........BBBB....BBBB........',
  '........bbbb....bbbb........',
  '............................',
  '............................',
  '............................',
];

// Side view always faces RIGHT (+X); flipped horizontally via scale.x when facing LEFT (-X)
const SIDE_IDLE: readonly string[] = [
  '............................',
  '............................',
  '...........hhhhh............',
  '.........hhHHHHHHh..........',
  '........hHHHHHHHHHh.........',
  '........HHHHHHHHHSS.........',
  '........HHHHHHHHSSES........',
  '........HHHHHHHSSScS........',
  '.........HHHHHSSSSs.........',
  '..........HHHSSSSs..........',
  '...........ssSSSss..........',
  '...........ssTTTss..........',
  '..........LLJJJJLL..........',
  '.........LLJJJJJLL..........',
  '.........JJJTTSSJ...........',
  '.........JJJSSsS............',
  '.........jJJGsjJ............',
  '.........TTTTTTT............',
  '.........PPPPPPP............',
  '.........PPPpPPP............',
  '.........PPP.pPP............',
  '.........SSs.sSS............',
  '.........CCW.WCC............',
  '.........WWw.wWW............',
  '.........WWw.wWW............',
  '.........BBBBBBBb...........',
  '.........bbbbbbbb...........',
  '............................',
];

const SIDE_RUN1: readonly string[] = [
  '............................',
  '............hhhhh...........',
  '..........hhHHHHHHh.........',
  '.........hHHHHHHHHHh........',
  '.........HHHHHHHHHSS........',
  '.........HHHHHHHHSSES.......',
  '.........HHHHHHHSSScS.......',
  '..........HHHHHSSSSs........',
  '...........HHHSSSSs.........',
  '...........ssSSSss..........',
  '...........ssTTTss..........',
  '..........LLJJJJLL..........',
  '........TTJJJJJJJT..........',
  '.......SS.JJJJJJ.SS.........',
  '.......Gs.JJJJJJ.sG.........',
  '..........jJJJJj............',
  '.........TTTTTTTT...........',
  '.........PPPPPPPP...........',
  '........PPPP..PPPP..........',
  '.......PPPp....pPPP.........',
  '......SSs........sSS........',
  '......CCW........WCC........',
  '.....WWw..........wWW.......',
  '.....BBw..........WWw.......',
  '....BBBB..........BBBBb.....',
  '....bbbb..........bbbbb.....',
  '............................',
  '............................',
];

const SIDE_RUN2: readonly string[] = [
  '............................',
  '............hhhhh...........',
  '..........hhHHHHHHh.........',
  '.........hHHHHHHHHHh........',
  '.........HHHHHHHHHSS........',
  '.........HHHHHHHHSSES.......',
  '.........HHHHHHHSSScS.......',
  '..........HHHHHSSSSs........',
  '...........HHHSSSSs.........',
  '...........ssSSSss..........',
  '...........ssTTTss..........',
  '..........LLJJJJLL..........',
  '.........LLJJJJJLL..........',
  '..........JJJJTTJJ..........',
  '..........JJJSSsJ...........',
  '..........jJJGsjj...........',
  '..........TTTTTTT...........',
  '.........PPPPPPPP...........',
  '.........PPPppPPP...........',
  '........PPPp..pPPP..........',
  '........SSs....sSS..........',
  '........CCW....WCC..........',
  '........WWw....wWW..........',
  '........BBw....WWw..........',
  '.......BBBB....BBBBb........',
  '.......bbbb....bbbbb........',
  '............................',
  '............................',
];

const SIDE_KICK: readonly string[] = [
  '............................',
  '...........hhhhh............',
  '.........hhHHHHHHh..........',
  '........hHHHHHHHHHh.........',
  '........HHHHHHHHHSS.........',
  '........HHHHHHHHSSES........',
  '........HHHHHHHSSScS........',
  '.........HHHHHSSSSs.........',
  '..........HHHSSSSs..........',
  '..........ssSSSss...........',
  '..........ssTTTss...........',
  '.........LLJJJJLL...........',
  '.......TTJJJJJJJLT..........',
  '......SS.JJJJJJ..SS.........',
  '......Gs.jJJJJj..sG.........',
  '.........jJJJJj.............',
  '.........TTTTTTT............',
  '.........PPPPPPPPPP.........',
  '........PPPp...pPPPP........',
  '........PPP.....sSSs........',
  '........SSs......WCCW.......',
  '........CCW.......WWw.......',
  '........WWw.......BBBBb.....',
  '........WWw.......bbbbb.....',
  '.......BBBB.................',
  '.......bbbb.................',
  '............................',
  '............................',
];

const SIDE_DIVE: readonly string[] = [
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
  '....................hhHH....',
  '...................hHHHHh...',
  '...................HHSSES...',
  '.....GGGGs...TTTTLLHSSSSs...',
  '....GGGGGSSLLJJJJJJJssTTT...',
  '....GGGGGSSLLJJJJJJJJJJPP...',
  '.....GGGGssjJJJJJJJJJPPPP...',
  '............TTT..PPPPPPss...',
  '..................PPssCCW...',
  '.................CCWWWWWW...',
  '.................WWwwWWBB...',
  '.................BBBBbbBb...',
  '.................bbbb..bb...',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
];

const TEMPLATES: Record<PixelSpriteView, Record<PixelSpritePose, readonly string[]>> = {
  front: {
    idle: FRONT_IDLE,
    run1: FRONT_RUN1,
    run2: FRONT_RUN2,
    kick: FRONT_KICK,
    celebrate: FRONT_CELEBRATE,
    dive: SIDE_DIVE,
  },
  back: {
    idle: BACK_IDLE,
    run1: BACK_RUN1,
    run2: BACK_RUN2,
    kick: BACK_RUN1,
    celebrate: BACK_CELEBRATE,
    dive: SIDE_DIVE,
  },
  side: {
    idle: SIDE_IDLE,
    run1: SIDE_RUN1,
    run2: SIDE_RUN2,
    kick: SIDE_KICK,
    celebrate: FRONT_CELEBRATE,
    dive: SIDE_DIVE,
  },
};

export function getPixelTemplate(view: PixelSpriteView, pose: PixelSpritePose): readonly string[] {
  return TEMPLATES[view][pose];
}

// ---------------------------------------------------------------------------
// Color utilities (pure RGB hex math — zero DOM required)
// ---------------------------------------------------------------------------
type Rgb = [number, number, number];

// Soft warm slate-umber shadow neutral (matches stadium turf & USM98 architecture)
const SHADOW_NEUTRAL_RGB: Rgb = [52, 62, 56];
// Soft warm stone-ivory tint for subtle color harmonization (never harsh neon #FFFFFF)
const HARMONIZE_WARM_RGB: Rgb = [232, 227, 214];

function hexToRgb(hex: string | undefined, fallback: Rgb): Rgb {
  if (!hex) return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
    return fallback;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  return fallback;
}

function shadeRgb(rgb: Rgb, factor: number): Rgb {
  return [
    Math.max(0, Math.min(255, Math.round(rgb[0] * factor))),
    Math.max(0, Math.min(255, Math.round(rgb[1] * factor))),
    Math.max(0, Math.min(255, Math.round(rgb[2] * factor))),
  ];
}

function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/**
 * Harmonizes bright digital kit/skin/accent colors with the stadium's warm, matte
 * architectural palette by gently relaxing saturation and softening pure whites/blacks.
 */
function harmonizeWithStadiumPalette(rgb: Rgb, desatAmount = 0.22): Rgb {
  const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  const warmGray: Rgb = [
    Math.min(234, Math.round(lum * 0.94 + HARMONIZE_WARM_RGB[0] * 0.06)),
    Math.min(230, Math.round(lum * 0.94 + HARMONIZE_WARM_RGB[1] * 0.06)),
    Math.min(220, Math.round(lum * 0.92 + HARMONIZE_WARM_RGB[2] * 0.08)),
  ];
  const muted = lerpRgb(rgb, warmGray, desatAmount);
  // Soften harsh pure-white glare & pure-black crush so sprites sit inside the sunlit stadium
  return [
    Math.max(28, Math.min(232, muted[0])),
    Math.max(30, Math.min(228, muted[1])),
    Math.max(34, Math.min(219, muted[2])),
  ];
}

/**
 * Returns a subtle lighting-matched tint hex so pixel sprites automatically adapt
 * to sunlit day, golden dusk, floodlit night, overcast rain, or winter snow.
 */
export function resolvePixelSpriteAmbientTint(
  mode: 'day' | 'dusk' | 'night',
  weather: string = 'clear'
): string {
  const w = weather.toLowerCase();
  if (mode === 'night') {
    if (w === 'rain') return '#B4C4D8';
    if (w === 'snow') return '#C8D6E6';
    return '#C6D2E2';
  }
  if (mode === 'dusk') {
    if (w === 'rain') return '#CEBEAF';
    return '#EBC9AD';
  }
  if (w === 'rain') return '#CFD7DC';
  if (w === 'snow') return '#E2E9F0';
  if (w === 'heatwave') return '#F6E8CF';
  if (w === 'fog' || w === 'haze') return '#DEE3E2';
  return '#F4EFE4'; // Warm sunlit cream matching stadium concrete & sage-emerald turf
}

function resolveKitJerseyPixel(
  token: 'J' | 'j' | 'L' | 'T',
  x: number,
  y: number,
  jerseyBase: Rgb,
  jerseySec: Rgb | null,
  trimRgb: Rgb,
  pattern: string | undefined,
  role: PixelSpriteRole
): Rgb {
  if (token === 'T') return trimRgb;
  const isOutfield = role === 'outfield';
  let base = jerseyBase;
  if (isOutfield && jerseySec && pattern) {
    const p = pattern.toLowerCase();
    if (p.includes('stripe')) {
      if ((x + 1) % 3 === 0) base = jerseySec;
    } else if (p.includes('hoop')) {
      if (y % 3 === 0) base = jerseySec;
    } else if (p.includes('sash')) {
      if (Math.abs(x - y + 2) <= 1) base = jerseySec;
    } else if (p.includes('halve') || p.includes('split')) {
      if (x >= PIXEL_SPRITE_SIZE / 2) base = jerseySec;
    }
  }
  if (token === 'L') return shadeRgb(base, 1.18);
  if (token === 'j') return shadeRgb(base, 0.78);
  return base;
}

/**
 * Pure RGBA rasterizer. Writes rows bottom-to-top (`outY = size - 1 - y`) so
 * Three.js DataTexture (`flipY = false`) displays hair at the top and boots at
 * the bottom consistently across all WebGL drivers & software rasterizers.
 */
export function rasterizePixelPlayerRGBA(
  view: PixelSpriteView,
  pose: PixelSpritePose,
  palette: PixelPlayerPalette
): Uint8Array {
  const size = PIXEL_SPRITE_SIZE;
  const baseTpl = TEMPLATES[view][pose];

  // Work on a mutable char grid so role props (card, flag, board, tie) overlay cleanly
  const grid: string[][] = baseTpl.map((row) => row.split(''));

  const setPx = (x: number, y: number, ch: string) => {
    if (x >= 0 && x < size && y >= 0 && y < size) {
      grid[y][x] = ch;
    }
  };

  // Role-specific crisp pixel props & silhouettes
  if (palette.role === 'referee' && palette.cardColor) {
    // Raised yellow or red card next to right hand
    for (let cy = 6; cy <= 10; cy++) {
      for (let cx = 20; cx <= 23; cx++) {
        setPx(cx, cy, 'G');
      }
    }
    setPx(20, 11, 'S');
    setPx(21, 11, 'S');
  } else if (palette.role === 'linesman') {
    // Checkered orange/yellow offside flag on stick held by right hand
    const flagY0 = palette.propRaised ? 2 : 12;
    for (let fy = flagY0; fy <= flagY0 + 8; fy++) setPx(22, fy, 'K');
    for (let fy = flagY0; fy <= flagY0 + 3; fy++) {
      for (let fx = 23; fx <= 26; fx++) {
        setPx(fx, fy, (fx + fy) % 2 === 0 ? 'G' : 'T');
      }
    }
  } else if (palette.role === 'coach') {
    // Crisp shirt V + club-colored tie down chest + tailored lapels + tactical clipboard
    if (view === 'front') {
      setPx(12, 12, 'T');
      setPx(15, 12, 'T');
      setPx(13, 12, 'G');
      setPx(14, 12, 'G');
      setPx(13, 13, 'K');
      setPx(14, 13, 'K');
      setPx(13, 14, 'K');
      setPx(14, 14, 'K');
      setPx(13, 15, 'K');
      setPx(14, 15, 'K');
    }
    // Small clipboard at left hip/hand
    for (let by = 14; by <= 18; by++) {
      for (let bx = 3; bx <= 6; bx++) {
        setPx(bx, by, bx === 3 || bx === 6 || by === 14 || by === 18 ? 'K' : 'G');
      }
    }
  } else if (palette.role === 'fourth_official') {
    // Glowing LED substitution board held in front or raised high
    const by0 = palette.propRaised ? 5 : 13;
    for (let by = by0; by <= by0 + 4; by++) {
      for (let bx = 9; bx <= 18; bx++) {
        const isBorder = by === by0 || by === by0 + 4 || bx === 9 || bx === 18;
        if (isBorder) setPx(bx, by, 'K');
        else if (by === by0 + 2 && (bx === 11 || bx === 16)) setPx(bx, by, 'K');
        else setPx(bx, by, bx <= 13 ? 'T' : 'G');
      }
    }
  } else if (palette.role === 'sub') {
    // Training bib worn over club jersey: crisp club sleeves & waist hem peeking below bib
    for (let x = 9; x <= 18; x++) {
      if (grid[17][x] === 'T' || grid[17][x] === 'J' || grid[17][x] === 'j') {
        setPx(x, 17, 'K');
      }
    }
    if (view === 'front' || view === 'back') {
      // Subtle bib side-strap contrast so it reads clearly as a mesh pinnie
      setPx(9, 13, 'K');
      setPx(18, 13, 'K');
      setPx(9, 15, 'K');
      setPx(18, 15, 'K');
    }
  } else if (palette.role === 'steward') {
    // Peaked security cap brim + dual horizontal reflective bands across hi-vis vest + chest radio
    for (let cx = 8; cx <= 19; cx++) setPx(cx, 5, 'K');
    if (view === 'front') {
      for (let cx = 9; cx <= 19; cx++) setPx(cx, 6, 'K');
      // Subtle shoulder radio badge
      setPx(10, 12, 'K');
      setPx(10, 13, 'K');
    } else if (view === 'side') {
      for (let cx = 14; cx <= 20; cx++) setPx(cx, 6, 'K');
    }
    // Reflective safety stripes across vest chest & waist
    for (let x = 9; x <= 18; x++) {
      if (grid[13][x] === 'J' || grid[13][x] === 'L' || grid[13][x] === 'j') setPx(x, 13, 'G');
      if (grid[16][x] === 'J' || grid[16][x] === 'L' || grid[16][x] === 'j') setPx(x, 16, 'G');
    }
  } else if (palette.role === 'camera_op') {
    // Broadcast headset band & ear cups + reflective vest band across torso
    for (let cx = 7; cx <= 20; cx++) {
      if (cx <= 9 || cx >= 18) {
        setPx(cx, 6, 'K');
        setPx(cx, 7, 'K');
        setPx(cx, 8, 'K');
      }
    }
    if (view === 'front' || view === 'back') {
      for (let cx = 9; cx <= 18; cx++) setPx(cx, 2, 'K');
    }
    // Single mid reflective broadcast vest stripe
    for (let x = 9; x <= 18; x++) {
      if (grid[15][x] === 'J' || grid[15][x] === 'L' || grid[15][x] === 'j') setPx(x, 15, 'G');
    }
  } else if (palette.role === 'photographer') {
    // Dark press cap + reflective vest strip + compact DSLR camera held at chest/eye
    for (let cx = 8; cx <= 19; cx++) setPx(cx, 5, 'K');
    for (let x = 9; x <= 18; x++) {
      if (grid[15][x] === 'J' || grid[15][x] === 'L' || grid[15][x] === 'j') setPx(x, 15, 'G');
    }
    if (view === 'front') {
      for (let cy = 11; cy <= 13; cy++) {
        for (let cx = 12; cx <= 16; cx++) setPx(cx, cy, cx === 14 && cy === 12 ? 'G' : 'K');
      }
    } else if (view === 'side') {
      for (let cy = 10; cy <= 12; cy++) {
        for (let cx = 16; cx <= 20; cx++) setPx(cx, cy, cx === 20 ? 'G' : 'K');
      }
    }
  } else if (palette.role === 'presenter') {
    // Tailored studio jacket with crisp shirt V + subtle lapel microphone
    if (view === 'front') {
      setPx(12, 12, 'G');
      setPx(13, 12, 'G');
      setPx(14, 12, 'G');
      setPx(15, 12, 'G');
      setPx(13, 13, 'G');
      setPx(14, 13, 'G');
      setPx(13, 14, 'K');
      setPx(14, 14, 'K');
      // Subtle headset mic pixel
      setPx(16, 9, 'K');
      setPx(15, 9, 'K');
    }
  } else if (palette.role === 'ball_kid') {
    // Compact ball kid in training bib with tiny spare football beside boots
    for (let x = 9; x <= 18; x++) {
      if (grid[17][x] === 'T' || grid[17][x] === 'J' || grid[17][x] === 'j') {
        setPx(x, 17, 'K');
      }
    }
    // Small spare match ball resting beside right boot
    setPx(20, 24, 'G');
    setPx(21, 24, 'G');
    setPx(20, 25, 'G');
    setPx(21, 25, 'K');
  }

  // Build resolved RGB lookup
  const role = palette.role;
  const hairBase = hexToRgb(palette.hairHex, [36, 40, 56]);
  const skinBase = hexToRgb(palette.skinHex, [242, 198, 160]);
  const jerseyBase =
    role === 'sub'
      ? hexToRgb(palette.bibHex || '#98C456', [152, 196, 86])
      : role === 'ball_kid'
      ? hexToRgb(palette.bibHex || '#92BD5A', [146, 189, 90])
      : role === 'steward'
      ? hexToRgb(palette.jerseyHex || '#D47F42', [212, 127, 66])
      : role === 'camera_op'
      ? hexToRgb(palette.jerseyHex || '#D68649', [214, 134, 73])
      : role === 'photographer'
      ? hexToRgb(palette.jerseyHex || '#D1B34F', [209, 179, 79])
      : role === 'presenter'
      ? hexToRgb(palette.jerseyHex || '#2E466C', [46, 70, 108])
      : role === 'referee' || role === 'linesman'
      ? hexToRgb(palette.jerseyHex || '#E5BE46', [229, 190, 70])
      : role === 'fourth_official'
      ? hexToRgb('#253142', [37, 49, 66])
      : role === 'coach'
      ? hexToRgb('#354152', [53, 65, 82])
      : hexToRgb(palette.jerseyHex, [54, 108, 196]);
  const jerseySec = palette.jerseySecondaryHex
    ? hexToRgb(palette.jerseySecondaryHex, jerseyBase)
    : null;
  const shortsBase = hexToRgb(palette.shortsHex, [232, 234, 232]);
  const sockBase = hexToRgb(palette.sockHex, [232, 234, 232]);
  const trimRgb =
    role === 'coach'
      ? hexToRgb(palette.trimHex || '#E8E6DE', [232, 230, 222])
      : role === 'fourth_official'
      ? hexToRgb('#DFB948', [223, 185, 72])
      : role === 'steward' || role === 'camera_op' || role === 'photographer'
      ? hexToRgb(palette.trimHex || '#2D3746', [45, 55, 70])
      : role === 'presenter'
      ? hexToRgb(palette.trimHex || '#E4E2DA', [228, 226, 218])
      : hexToRgb(palette.trimHex || palette.jerseySecondaryHex || '#E8E6DE', [232, 230, 222]);
  const gloveRgb =
    role === 'referee' && palette.cardColor === 'red'
      ? ([218, 84, 80] as Rgb)
      : role === 'referee' && palette.cardColor === 'yellow'
      ? ([226, 190, 68] as Rgb)
      : role === 'linesman'
      ? ([224, 128, 56] as Rgb)
      : role === 'coach' || role === 'presenter'
      ? ([230, 228, 220] as Rgb)
      : role === 'fourth_official'
      ? ([82, 182, 114] as Rgb)
      : role === 'steward' || role === 'camera_op' || role === 'photographer'
      ? ([222, 224, 218] as Rgb)
      : role === 'ball_kid'
      ? ([232, 230, 222] as Rgb)
      : role === 'gk'
      ? hexToRgb(palette.gloveHex || '#E8E6DE', [232, 230, 222])
      : skinBase;
  const propDarkRgb: Rgb =
    role === 'coach' || role === 'sub' || role === 'ball_kid'
      ? hexToRgb(palette.jerseyHex || '#355D9A', [53, 93, 154])
      : role === 'steward' || role === 'camera_op' || role === 'photographer'
      ? ([34, 42, 54] as Rgb)
      : role === 'fourth_official'
      ? ([26, 34, 46] as Rgb)
      : ([38, 48, 64] as Rgb);

  const bootBase: Rgb = [42, 52, 70];
  const bootSole: Rgb = [214, 216, 210];
  const eyeRgb: Rgb = [36, 42, 54];
  const cheekRgb: Rgb = [
    Math.min(232, skinBase[0] + 12),
    Math.max(30, skinBase[1] - 12),
    Math.max(34, skinBase[2] - 10),
  ];

  // Pass 1: Resolve harmonized interior pixels with gentle vertical sky/turf ambient shading
  const opaqueMask = new Uint8Array(size * size);
  const interiorRgb = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    // Subtle sky-top warmth -> grounded grass-bounce shade near boots
    const vNorm = y / (size - 1);
    const vertShade = 1.04 - vNorm * 0.14;
    for (let x = 0; x < size; x++) {
      const ch = grid[y][x];
      if (ch === '.') continue;
      opaqueMask[y * size + x] = 1;

      let rgb: Rgb;
      let desat = 0.22;
      switch (ch) {
        case 'h':
          rgb = shadeRgb(hairBase, 1.24);
          desat = 0.18;
          break;
        case 'H':
          rgb = hairBase;
          desat = 0.18;
          break;
        case 'S':
          rgb = skinBase;
          desat = 0.12;
          break;
        case 's':
          rgb = shadeRgb(skinBase, 0.87);
          desat = 0.14;
          break;
        case 'E':
          rgb = eyeRgb;
          desat = 0.15;
          break;
        case 'c':
          rgb = cheekRgb;
          desat = 0.16;
          break;
        case 'L':
        case 'J':
        case 'j':
        case 'T':
          rgb = resolveKitJerseyPixel(
            ch,
            x,
            y,
            jerseyBase,
            jerseySec,
            trimRgb,
            palette.kitPattern,
            role
          );
          // Slightly soften bright warmup bibs/hi-vis vests/ref yellows so they blend with grass & concrete
          desat =
            role === 'sub' ||
            role === 'ball_kid' ||
            role === 'referee' ||
            role === 'linesman' ||
            role === 'steward' ||
            role === 'camera_op' ||
            role === 'photographer'
              ? 0.28
              : 0.22;
          break;
        case 'P':
          rgb = shortsBase;
          break;
        case 'p':
          rgb = shadeRgb(shortsBase, 0.82);
          break;
        case 'W':
          rgb = sockBase;
          break;
        case 'w':
          rgb = shadeRgb(sockBase, 0.84);
          break;
        case 'C':
          rgb = trimRgb;
          break;
        case 'B':
          rgb = bootBase;
          desat = 0.18;
          break;
        case 'b':
          rgb = bootSole;
          desat = 0.22;
          break;
        case 'G':
          rgb = gloveRgb;
          desat = role === 'gk' ? 0.22 : 0.16;
          break;
        case 'K':
          rgb = propDarkRgb;
          desat = 0.20;
          break;
        default:
          rgb = jerseyBase;
      }

      const blended = harmonizeWithStadiumPalette(shadeRgb(rgb, vertShade), desat);
      const pIdx = (y * size + x) * 3;
      interiorRgb[pIdx] = blended[0];
      interiorRgb[pIdx + 1] = blended[1];
      interiorRgb[pIdx + 2] = blended[2];
    }
  }

  // Pass 2: Compose RGBA with soft colored "sel-out" outline (derived from neighboring
  // interior pixels darkened toward warm slate-umber) + subtle diagonal corner feathering.
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const outY = size - 1 - y; // Bottom-to-top for flipY=false DataTexture safety
    for (let x = 0; x < size; x++) {
      const idx = (outY * size + x) * 4;
      const maskIdx = y * size + x;

      if (opaqueMask[maskIdx] === 1) {
        const pIdx = maskIdx * 3;
        rgba[idx] = interiorRgb[pIdx];
        rgba[idx + 1] = interiorRgb[pIdx + 1];
        rgba[idx + 2] = interiorRgb[pIdx + 2];
        rgba[idx + 3] = 255;
        continue;
      }

      // 4-neighbor average for colored sel-out outline
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let orthoCount = 0;
      const sampleNeighbor = (nx: number, ny: number) => {
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) return;
        const nIdx = ny * size + nx;
        if (opaqueMask[nIdx] === 1) {
          rSum += interiorRgb[nIdx * 3];
          gSum += interiorRgb[nIdx * 3 + 1];
          bSum += interiorRgb[nIdx * 3 + 2];
          orthoCount++;
        }
      };
      sampleNeighbor(x - 1, y);
      sampleNeighbor(x + 1, y);
      sampleNeighbor(x, y - 1);
      sampleNeighbor(x, y + 1);

      if (orthoCount > 0) {
        const avg: Rgb = [rSum / orthoCount, gSum / orthoCount, bSum / orthoCount];
        const selOut = lerpRgb(shadeRgb(avg, 0.56), SHADOW_NEUTRAL_RGB, 0.34);
        rgba[idx] = selOut[0];
        rgba[idx + 1] = selOut[1];
        rgba[idx + 2] = selOut[2];
        // Soft semi-transparent outline melts naturally into turf & shadows
        rgba[idx + 3] = orthoCount >= 2 ? 196 : 162;
        continue;
      }

      // Subtle diagonal feather pixel at inner bends so edges look softly integrated
      let diagCount = 0;
      const sampleDiag = (nx: number, ny: number) => {
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) return;
        const nIdx = ny * size + nx;
        if (opaqueMask[nIdx] === 1) {
          rSum += interiorRgb[nIdx * 3];
          gSum += interiorRgb[nIdx * 3 + 1];
          bSum += interiorRgb[nIdx * 3 + 2];
          diagCount++;
        }
      };
      sampleDiag(x - 1, y - 1);
      sampleDiag(x + 1, y - 1);
      sampleDiag(x - 1, y + 1);
      sampleDiag(x + 1, y + 1);

      if (diagCount >= 2) {
        const avg: Rgb = [rSum / diagCount, gSum / diagCount, bSum / diagCount];
        const feather = lerpRgb(shadeRgb(avg, 0.62), SHADOW_NEUTRAL_RGB, 0.42);
        rgba[idx] = feather[0];
        rgba[idx + 1] = feather[1];
        rgba[idx + 2] = feather[2];
        rgba[idx + 3] = 56;
      }
    }
  }

  return rgba;
}

/**
 * Gently upscales a 28×28 RGBA pixel sprite to 56×56 with crisp 2×2 interior cores
 * and softly eased outer alpha edges for smooth LinearFilter blending in 3D space.
 */
export function upscaleSoftPixelSpriteRGBA(src: Uint8Array): Uint8Array {
  const s = PIXEL_SPRITE_SIZE;
  const d = PIXEL_SPRITE_TEX_SIZE;
  const out = new Uint8Array(d * d * 4);

  // Fill exact 2×2 pixel blocks first
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const si = (y * s + x) * 4;
      const r = src[si];
      const g = src[si + 1];
      const b = src[si + 2];
      const a = src[si + 3];
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const di = ((y * 2 + dy) * d + (x * 2 + dx)) * 4;
          out[di] = r;
          out[di + 1] = g;
          out[di + 2] = b;
          out[di + 3] = a;
        }
      }
    }
  }

  // Gentle 1px edge pass on boundary pixels only (keeps interior pixel-art crisp!)
  const copy = new Uint8Array(out);
  for (let y = 1; y < d - 1; y++) {
    for (let x = 1; x < d - 1; x++) {
      const ci = (y * d + x) * 4;
      const ca = copy[ci + 3];
      // Skip solid interior pixels that aren't touching transparency
      const aL = copy[(y * d + (x - 1)) * 4 + 3];
      const aR = copy[(y * d + (x + 1)) * 4 + 3];
      const aU = copy[((y - 1) * d + x) * 4 + 3];
      const aD = copy[((y + 1) * d + x) * 4 + 3];
      if (ca === 255 && aL === 255 && aR === 255 && aU === 255 && aD === 255) continue;
      if (ca === 0 && aL === 0 && aR === 0 && aU === 0 && aD === 0) continue;

      let rSum = copy[ci] * 2;
      let gSum = copy[ci + 1] * 2;
      let bSum = copy[ci + 2] * 2;
      let wColor = ca > 0 ? 2 : 0;
      if (ca === 0) {
        rSum = 0;
        gSum = 0;
        bSum = 0;
      }
      let aSum = ca * 2;
      const addN = (ni: number) => {
        const na = copy[ni + 3];
        aSum += na;
        if (na > 0) {
          rSum += copy[ni];
          gSum += copy[ni + 1];
          bSum += copy[ni + 2];
          wColor++;
        }
      };
      addN((y * d + (x - 1)) * 4);
      addN((y * d + (x + 1)) * 4);
      addN(((y - 1) * d + x) * 4);
      addN(((y + 1) * d + x) * 4);

      if (wColor > 0) {
        out[ci] = Math.round(rSum / wColor);
        out[ci + 1] = Math.round(gSum / wColor);
        out[ci + 2] = Math.round(bSum / wColor);
      }
      out[ci + 3] = Math.round(aSum / 6);
    }
  }

  return out;
}

/**
 * Selects the optimal pixel sprite direction (`front` / `back` / `side` + horizontal flip)
 * and animation frame from camera look vectors and live player kinematics.
 */
export function selectPixelSpriteState(params: {
  facingRad: number;
  camDirX: number;
  camDirZ: number;
  speed: number;
  stridePhase: number;
  kickTimer: number;
  diveBlend: number;
  armsUp: number;
  role?: PixelSpriteRole;
}): PixelSpriteSelection {
  const fx = Math.sin(params.facingRad);
  const fz = Math.cos(params.facingRad);

  // Camera forward lies along (camDirX, camDirZ); vector toward camera is (-camDirX, -camDirZ)
  const len = Math.hypot(params.camDirX, params.camDirZ) || 1;
  const toCamX = -params.camDirX / len;
  const toCamZ = -params.camDirZ / len;
  // Camera right vector = cross(forward, up(0,1,0)) = (-camDirZ, camDirX)
  const rightX = -params.camDirZ / len;
  const rightZ = params.camDirX / len;

  const frontDot = fx * toCamX + fz * toCamZ;
  const sideDot = fx * rightX + fz * rightZ;

  let view: PixelSpriteView;
  let flipX = false;
  if (Math.abs(frontDot) >= 0.48) {
    view = frontDot > 0 ? 'front' : 'back';
  } else {
    view = 'side';
    flipX = sideDot < 0;
  }

  let pose: PixelSpritePose;
  if (params.diveBlend > 0.25) {
    pose = 'dive';
    view = 'side';
    flipX = sideDot < 0;
  } else if (params.armsUp > 0.28) {
    pose = 'celebrate';
  } else if (params.kickTimer > 0.08) {
    pose = 'kick';
  } else if (params.speed > 0.55) {
    pose = Math.sin(params.stridePhase) >= 0 ? 'run1' : 'run2';
  } else {
    pose = 'idle';
  }

  return { view, flipX, pose };
}

/**
 * Bounded DataTexture cache shared per StadiumWebGLSceneRig so kit color updates,
 * animation frames, and camera turns reuse crisp NearestFilter textures instantly.
 */
export class PixelPlayerTextureCache {
  private readonly cache = new Map<string, THREE.DataTexture>();
  private readonly maxEntries: number;
  private readonly trackTex: <T extends THREE.Texture>(t: T) => T;

  constructor(trackTex: <T extends THREE.Texture>(t: T) => T, maxEntries = 480) {
    this.trackTex = trackTex;
    this.maxEntries = maxEntries;
  }

  getTexture(
    view: PixelSpriteView,
    pose: PixelSpritePose,
    palette: PixelPlayerPalette
  ): THREE.DataTexture {
    const key = [
      palette.role,
      view,
      pose,
      palette.jerseyHex,
      palette.jerseySecondaryHex || '',
      palette.kitPattern || '',
      palette.shortsHex,
      palette.sockHex,
      palette.skinHex,
      palette.hairHex,
      palette.trimHex || '',
      palette.cardColor || '',
      palette.gloveHex || '',
      palette.propRaised ? '1' : '0',
      palette.bibHex || '',
    ].join('|');

    const hit = this.cache.get(key);
    if (hit) return hit;

    const baseRgba = rasterizePixelPlayerRGBA(view, pose, palette);
    const softRgba = upscaleSoftPixelSpriteRGBA(baseRgba);
    const tex = new THREE.DataTexture(
      softRgba,
      PIXEL_SPRITE_TEX_SIZE,
      PIXEL_SPRITE_TEX_SIZE,
      THREE.RGBAFormat
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;

    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.get(oldestKey)?.dispose();
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, tex);
    return this.trackTex(tex);
  }
}
