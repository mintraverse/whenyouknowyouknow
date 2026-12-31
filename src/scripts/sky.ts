/**
 * The sky. Its colours follow the visitor's real clock (plus any offset picked on the slider).
 * Day: clouds drift. Sunset: the clouds catch the light. Night: stars and the odd shooting star.
 *
 * Exposes onSky(cb) so the page can follow the hour (phase lines, ink colour, wonders).
 */

import { breeze, drift, gusts, kept, mountBreeze, PAD, push, reach, settle, type Drift } from './breeze';
import { createConstellations } from './constellations';
import { createAurora, letThrough } from './aurora-lay';
import { isFirstDay, paletteOf, thaiDay, visitorDay, type PaletteId } from './daily';
import { createFirstLight, pearls } from './nacreous';
import { rooms } from './pearlveil';
import { forceEvening, isFullMoonNight, isGiftDay, isMissionDay, isSpecialNight, pretendDay } from './nights';
import { moonSky } from './moonlight';
import { lightOf } from './season';
import { along, bowAt, sunAt, way } from './sunway';
import { blueHour } from './bluehour';
import { createWeatherLight } from './weatherlight';
import { createVenus } from './venus';
import { createAfterglow } from './afterglow';
import { createFirstKiss } from './firstkiss';
import { LEAST, leastOf, makeStar, nextGap as meteorGap, pairNow, pickShower, review, tonightAt, type Look } from './meteors';
import { recolour } from './palettes';
import { createQuiet, type Quiet, type QuietEnv } from './quiet';
import { createDaylight, type DayEnv } from './daylight';
import { createFormations, type FormCloud, type Formations } from './formations';
import { boxOf, lay, reachOf, roomFor, sheetFor } from './sheet';
import { skyTime } from './timeline';
import { drawDeep, makeDeepSky, quietDepth, type DeepSky } from './deep';

// ───────── palette by hour ─────────
// top / mid / horizon of the sky; cloud top / cloud underside / cloud opacity; star opacity; ink (0 dark text, 1 light text)
// optional, for the colourful hours: s1 / s2 = two extra bands in the seam between mid and horizon, sA = how much of them
// (0 = the plain mid→horizon blend); rim = warm gold where the clouds face the sun; shade = a blue-lavender shadow under each cloud
type Key = {
  h: number; top: string; mid: string; hor: string; cTop: string; cBot: string; cA: number; stars: number; ink: number;
  s1?: string; s2?: string; sA?: number; rim?: number; shade?: number;
};

const KEYS: Key[] = [
  { h: 0,    top: '#060A17', mid: '#0C142C', hor: '#18223F', cTop: '#2A3555', cBot: '#232D4A', cA: 0.1,  stars: 1,    ink: 1 },
  { h: 4.5,  top: '#0A1128', mid: '#16234A', hor: '#2E3F66', cTop: '#2E3B60', cBot: '#36456C', cA: 0.18, stars: 0.85, ink: 1 },
  // First Light: the most pastel hour of the day. A sleepy lavender haze in the seam, a peach-apricot horizon,
  // and a little pale gold where the clouds catch the first sun
  { h: 5.6,  top: '#22335E', mid: '#6A7FA8', hor: '#F0B795', cTop: '#A3A2C6', cBot: '#F1C29C', cA: 0.55, stars: 0.2,  ink: 1,
    s1: '#A99CCB', s2: '#E5B0AE', sA: 0.55, rim: 0.3 },
  { h: 6.4,  top: '#4A78B4', mid: '#A3BEDD', hor: '#F8CDAD', cTop: '#F4F1F0', cBot: '#F3C9B0', cA: 0.8,  stars: 0,    ink: 0,
    s1: '#CDC3E6', s2: '#F4C6BC', sA: 0.5, rim: 0.32 },
  // 07:35 pinned exactly as it was (Mintra and พี่เมฆ love it: bright sky, a little sunrise peach left at the bottom)
  { h: 7.58, top: '#417BBE', mid: '#91BBE3', hor: '#F4D9C7', cTop: '#FDFDFC', cBot: '#EFDACC', cA: 0.883, stars: 0, ink: 0 },
  { h: 8,    top: '#3F7CC0', mid: '#8DBAE4', hor: '#F4DCCB', cTop: '#FFFFFF', cBot: '#EEDDD2', cA: 0.9,  stars: 0,    ink: 0 },
  // Daylight: clear after-rain sky. The middle leans ~6% towards aqua; a thin blue-lavender shadow under the clouds
  { h: 9.5,  top: '#3D7AC0', mid: '#7DB4E0', hor: '#CFE3F2', cTop: '#FFFFFF', cBot: '#D6DEF2', cA: 0.92, stars: 0,    ink: 0, shade: 0.3 },
  { h: 12,   top: '#2F6DB7', mid: '#6CAADE', hor: '#BCDAF0', cTop: '#FFFFFF', cBot: '#D2DBF1', cA: 0.92, stars: 0,    ink: 0, shade: 0.32 },
  // Afternoon: the low yellow becomes champagne / warm ivory, and a soft lilac-grey seam stops blue + yellow turning green
  { h: 15.5, top: '#2E66A9', mid: '#74A2CF', hor: '#EEDAB6', cTop: '#FFFBF0', cBot: '#EBD7B2', cA: 0.9,  stars: 0,    ink: 0,
    s1: '#B4BCD8', s2: '#E6D3C2', sA: 0.5, shade: 0.18 },
  // Golden Hour: muted blue → lavender → peach-pink → apricot → warm gold at the horizon
  { h: 17.2, top: '#2D5590', mid: '#7B90BC', hor: '#F2BF74', cTop: '#F4E2C0', cBot: '#EDAA5C', cA: 0.88, stars: 0,    ink: 0,
    s1: '#AA9CC9', s2: '#EDAFA2', sA: 0.6, rim: 0.28 },
  { h: 18,   top: '#24406F', mid: '#5E6C9A', hor: '#F0A24A', cTop: '#A9A3C2', cBot: '#F09A48', cA: 0.86, stars: 0,    ink: 1,
    s1: '#9483B6', s2: '#E1978F', sA: 0.65, rim: 0.3 },
  { h: 18.6, top: '#172A52', mid: '#344770', hor: '#D9703A', cTop: '#56618A', cBot: '#D4743C', cA: 0.75, stars: 0.1,  ink: 1,
    s1: '#6C5F94', s2: '#C47A72', sA: 0.5, rim: 0.15 },
  // 18:50 pinned exactly as it was (the lonely, lovely one)
  { h: 18.83, top: '#15264C', mid: '#2F426B', hor: '#AB6A53', cTop: '#4D5982', cBot: '#A76A50', cA: 0.668, stars: 0.182, ink: 1 },
  { h: 19.2, top: '#111E40', mid: '#243762', hor: '#4E5D86', cTop: '#3C4A72', cBot: '#4A5578', cA: 0.5,  stars: 0.35, ink: 1 },
  { h: 20,   top: '#0B1430', mid: '#172447', hor: '#283A64', cTop: '#26335A', cBot: '#2B3962', cA: 0.25, stars: 0.8,  ink: 1 },
  { h: 22,   top: '#070C1D', mid: '#0F1834', hor: '#1C2848', cTop: '#252F50', cBot: '#232C4A', cA: 0.12, stars: 1,    ink: 1 },
];

export type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const PAL = KEYS.map((k) => {
  const rMid = hex(k.mid), rHor = hex(k.hor);
  return {
    ...k, rTop: hex(k.top), rMid, rHor, rCT: hex(k.cTop), rCB: hex(k.cBot),
    // with no seam colours the extra bands sit exactly on the plain blend, so those hours look as before
    rS1: k.s1 ? hex(k.s1) : null, rS2: k.s2 ? hex(k.s2) : null,
    sA: k.sA ?? 0, rim: k.rim ?? 0, shade: k.shade ?? 0,
  };
});
export const SEAM1 = 0.74, SEAM2 = 0.88; // where the extra bands sit (0 top … 1 horizon); mid stays at 0.58

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface SkyState {
  /** the hour the sky was painted for (season.ts): the light goes by it. The time on the clock is clock.hour() */
  hour: number;
  top: RGB; mid: RGB; hor: RGB;
  cTop: RGB; cBot: RGB; cA: number;
  s1: RGB; s2: RGB; rim: number; shade: number;
  stars: number;
  ink: number;
}

type Pal = (typeof PAL)[number];
/** a seam band's colour for one key: the plain mid→horizon blend at that height, pulled towards its own colour by sA */
function seamOf(k: Pal, pos: number, col: RGB | null): RGB {
  const plain = mix(k.rMid, k.rHor, (pos - 0.58) / 0.42);
  return col ? mix(plain, col, k.sA) : plain;
}

// the five bands of the sky itself, key by key. The day's palette (daily.ts, palettes.ts) leans them towards other hues
// before they are blended from hour to hour; everything else in KEYS stays as it is
export type Band = 'top' | 'mid' | 's1' | 's2' | 'hor';
export type Recolour = (hour: number, band: Band, c: RGB) => RGB;
type Bands = Record<Band, RGB>;
const eachBand = (f: (b: Band) => RGB): Bands => ({ top: f('top'), mid: f('mid'), s1: f('s1'), s2: f('s2'), hor: f('hor') });
const ORIGINAL = PAL.map((k): Bands => ({
  top: k.rTop, mid: k.rMid, s1: seamOf(k, SEAM1, k.rS1), s2: seamOf(k, SEAM2, k.rS2), hor: k.rHor,
}));
const bandsFor = (id: PaletteId) => {
  const f = recolour(id);
  return f ? ORIGINAL.map((o, i) => eachBand((b) => f(PAL[i].h, b, o[b]))) : ORIGINAL;
};
let skyBands = ORIGINAL;

// Midnight in Thailand brings the next day's palette. The night looks the same in all of them, so nothing shows there;
// where it's day at that moment (abroad), the old colours melt into the new ones, far too slowly to notice. A page that
// comes back from the background is already right in its first frame.
const PALETTE_MELT = 90000; // ms
let skyDay = NaN;
let bandsFrom = ORIGINAL, bandsTo = ORIGINAL;
let melt = 1; // 0 → 1
let held: PaletteId | null = null; // local preview only
let palette: PaletteId = 'original'; // the day's
function followDay(dt: number, away: boolean) {
  const day = thaiDay();
  if (day !== skyDay) {
    const first = Number.isNaN(skyDay);
    skyDay = day;
    bandsFrom = skyBands;
    palette = import.meta.env.DEV && held ? held : paletteOf(day);
    bandsTo = bandsFor(palette);
    melt = first ? 1 : 0;
  } else if (melt === 1) return;
  melt = away ? 1 : Math.min(1, melt + dt / PALETTE_MELT);
  const t = smooth(melt);
  skyBands = melt === 1 ? bandsTo : bandsTo.map((to, i) => eachBand((b) => mix(bandsFrom[i][b], to[b], t)));
}
/** local preview only: hold one palette (null = the day's own again) */
export function holdPalette(id: PaletteId | null) {
  held = id;
  skyDay = NaN; // look again, at once
}

export function skyAt(hour: number, bands = skyBands): SkyState {
  const h = ((hour % 24) + 24) % 24;
  let i = PAL.length - 1;
  for (let k = 0; k < PAL.length; k++) if (PAL[k].h <= h) i = k;
  const a = PAL[i];
  const b = PAL[(i + 1) % PAL.length];
  const A = bands[i], B = bands[(i + 1) % PAL.length];
  const span = (b.h <= a.h ? b.h + 24 : b.h) - a.h;
  const t = smooth(Math.min(1, Math.max(0, (h - a.h) / span)));
  return {
    hour: h,
    top: mix(A.top, B.top, t), mid: mix(A.mid, B.mid, t), hor: mix(A.hor, B.hor, t),
    cTop: mix(a.rCT, b.rCT, t), cBot: mix(a.rCB, b.rCB, t), cA: lerp(a.cA, b.cA, t),
    s1: mix(A.s1, B.s1, t), s2: mix(A.s2, B.s2, t),
    rim: lerp(a.rim, b.rim, t), shade: lerp(a.shade, b.shade, t),
    stars: lerp(a.stars, b.stars, t),
    ink: lerp(a.ink, b.ink, t),
  };
}

// Blue Hour (bluehour.ts): a softer way between the last peach and the night, and before the first pastel of the day
const AT = (h: number) => KEYS.findIndex((k) => k.h === h), EVE = AT(18), MORN = AT(6.4);
const blueDay = (morning: boolean) => { const i = morning ? MORN : EVE; return { its: skyBands[i], usual: ORIGINAL[i] }; };
/** how much of it each weather lets through */
const BLUE_IN: Record<CloudWeather, number> = { clear: 1, partly: 0.92, cloudy: 0.58, rain: 0.32 };

/** how much of the day it is: 1 all day long, 0 once it's night. The weather and the timeline of the clouds belong to the
 *  day; the night has its own usual clouds, and the two hand over to each other in between */
export const dayOf = (s: SkyState) => smooth(Math.min(1, Math.max(0, (s.cA - 0.45) / 0.25)));

// ───────── clock: real time + the slider's offset ─────────
let offsetMin = 0;
let homeMin = 0; // where "now" is: 0, except in the local preview (?at=…), which treats that time as now
export const clock = {
  /** hour of day, decimal, in the visitor's own time zone */
  hour(d = new Date()): number {
    if (import.meta.env.DEV && skyTime.light) return skyTime.hour(); // (a dusk or a dawn going by quickly)
    const m = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + offsetMin;
    return (((m % 1440) + 1440) % 1440) / 60;
  },
  /** the same moment as the light has it: the hour the sky was painted for, in the seasons of Chiang Mai (season.ts) */
  light() { return lightOf(this.hour()); },
  /** jump to a minute of the day; time keeps moving from there */
  setMinute(min: number) {
    if (import.meta.env.DEV) skyTime.light = false;
    const d = new Date();
    const now = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    offsetMin = min - now;
  },
  reset() { offsetMin = homeMin; },
  get isNow() { return Math.abs(offsetMin - homeMin) < 0.5; },
  /** local preview only: make this minute of the day count as "now" (↺ now comes back here) */
  pretendNow(min: number) {
    this.setMinute(min);
    homeMin = offsetMin;
  },
};

/** the constellations (one at a time, at night); the page can ask them to hold while it speaks */
export const constellations = createConstellations();

const listeners: ((s: SkyState) => void)[] = [];
export const onSky = (cb: (s: SkyState) => void) => listeners.push(cb);
/** is there a whole sky on the canvas right now? False until the first frame is finished, whenever the canvas has just been
 *  emptied (a new size), after the page was away, and when a frame broke off half way: true again with the next whole frame */
export const skyDrawn = { whole: false };
/**
 * A soft place where the clouds thin out as they pass (version B: behind the white smile and its words).
 * page.ts sets the centre and size in CSS px and how much to thin (0…1); the sky eases towards it.
 */
/** the full moon (moonlight.ts): small stars near it dim a little */
export { moonSky } from './moonlight';
export const cloudClear = { x: 0, y: 0, rx: 0, ry: 0, target: 0, a: 0, slow: 900 };
/** 31 May: the same behind the birthday words in the bright hours, only while they're there, and only a little */
export const wordsClear = { x: 0, y: 0, rx: 0, ry: 0, target: 0, a: 0, slow: 1800 };

// ───────── the clouds follow the weather in Chiang Mai (prototype, Mintra, 2026-12-22) ─────────
// Same clouds, same drawing, same colours: only how many of them are there. "partly" (and no weather at all) is the
// sky as it always was; "clear" lets a couple of clouds go; "cloudy" and "rain" bring in a few more, thin veils first,
// each a little see-through so they never pile up into a solid lid. Nothing is ever redrawn or moved: every cloud
// keeps drifting on its own way and only its presence (0…1) changes, slowly. After dusk it all eases back to the
// usual night sky, before the stars come out.
export type CloudWeather = 'clear' | 'partly' | 'cloudy' | 'rain';
/** less = how much of the usual clouds goes (share of their number); veil / heap / bank = how present the extra ones are
 *  (thin high streaks, soft heaps, and a wide, very soft layer lower down) */
const CLOUDS: Record<CloudWeather, { less: number; veil: number; heap: number; bank: number }> = {
  clear: { less: 0.25, veil: 0, heap: 0, bank: 0 },
  partly: { less: 0, veil: 0, heap: 0, bank: 0 },
  cloudy: { less: 0, veil: 0.75, heap: 0.5, bank: 0 },
  rain: { less: 0, veil: 0.8, heap: 0.8, bank: 0.7 },
};
const WEATHER_FADE = 45000; // ms, when the weather changes while the page is open
const WEATHER_HELLO = 2500; // ms, for the first one, as the page opens
let weatherWant: CloudWeather = 'partly';
let lightWant: CloudWeather | null = null; // the light goes by it too (weatherlight.ts); no forecast: the light as it always was
let lightMs = 0;
let weatherMs = 0; // how long the change now under way takes
let weatherNew = false;
let weatherKnown = false;
/** the sky for this hour, or null when there is no forecast (= the usual sky) */
export function setCloudWeather(w: CloudWeather | null, ms?: number) {
  const want = w ?? 'partly';
  const hello = !weatherKnown && performance.now() < 6000;
  weatherKnown = true;
  if (w !== lightWant) { lightWant = w; lightMs = ms ?? (hello ? WEATHER_HELLO : WEATHER_FADE); }
  if (want === weatherWant) return;
  weatherWant = want;
  weatherMs = ms ?? (hello ? WEATHER_HELLO : WEATHER_FADE);
  weatherNew = true;
}

/** if a tap at (x, y) caught a shooting star still crossing (or melting): where its head is, and ms until it's gone */
let catchShoot: (x: number, y: number, peek?: boolean) => { x: number; y: number; left: number } | null = () => null;
export const shootingStarAt = (x: number, y: number) => catchShoot(x, y);
/** is there one here? (it isn't caught) */
export const shootingStarNear = (x: number, y: number) => !!catchShoot(x, y, true);

/** the line in the corner: the clouds of 1 January (nacreous.ts) grow a little thinner behind it, so it stays easy to read */
export const cornerLine = { x: 0, y: 0, rx: 0, ry: 0, target: 0, a: 0 };

/** The Quiet Moment (quiet.ts): now and then, by itself, a little sunlight by day or a golden lining at sunset */
export let quiet: Quiet;

/** the other kinds of clouds (formations.ts), and whose turn it is (timeline.ts) */
export let forms: Formations;

// ───────── canvas ─────────
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// ───────── ordinary nights and special nights (nights.ts) ─────────
// An ordinary night has the odd shooting star, a surprise ("oh, a shooting star!"), and the seasons of the real meteor
// showers come and go in between (meteors.ts); a night of our own (nights.ts) has a little magic instead:
// more of them, sometimes two together, in white, champagne and mint. Only one of the two runs at a time.
// ───────── the first shooting star of the night follows the day's words ─────────
// page.ts tells the sky when a phase line comes in, when it starts to fade out, or when something else cut it short.
// The first star of the night waits for that fade, so the eye goes from the words straight on to the star.
let phaseShowing = true; // on every visit a phase line is on its way (after the hello smile)
let onPhase: (state: 'in' | 'out' | 'cancel') => void = () => {};
export const phaseCue = (state: 'in' | 'out' | 'cancel') => {
  phaseShowing = state === 'in';
  onPhase(state);
};
const PHASE_FOLLOW = 1300; // ms into the words' 2 s fade-out: the star arrives as they melt away
const PHASE_WAIT = 25000; // never wait longer than this for the words

/** a shooting star's colours: its tail, the core of its head and the soft ring around it */
type RGB3 = [number, number, number];
interface Tint { tail: RGB3; core: RGB3; mid: RGB3 }
const CREAM: Tint = { tail: [255, 236, 222], core: [255, 244, 234], mid: [255, 226, 206] }; // every ordinary night
const SPECIAL_TINTS: Tint[] = [
  { tail: [242, 245, 255], core: [252, 253, 255], mid: [222, 230, 248] }, // white
  { tail: [255, 232, 196], core: [255, 248, 232], mid: [255, 222, 178] }, // champagne
  { tail: [196, 240, 230], core: [238, 255, 250], mid: [168, 233, 224] }, // soft mint #A8E9E0
];
const MINT = SPECIAL_TINTS[2], CHAMPAGNE = SPECIAL_TINTS[1];
const LAVENDER: Tint = { tail: [214, 204, 246], core: [246, 242, 255], mid: [196, 184, 236] }; // soft lavender #B4A7D6, lifted
// a pair always comes in two set colours (which one leads is random): mint + lavender half the time,
// mint + champagne or lavender + champagne a quarter each.
// 15 Dec is the exception: a pair is always mint + lavender, one colour each for the two of them. It goes by the
// calendar date like the day's greeting (00:00–23:59 on the 15th), not by the evening
const pairTints = (): [Tint, Tint] => {
  const r = isMissionDay() ? 0 : Math.random();
  const two: [Tint, Tint] = r < 0.5 ? [MINT, LAVENDER] : r < 0.75 ? [MINT, CHAMPAGNE] : [LAVENDER, CHAMPAGNE];
  return Math.random() < 0.5 ? two : [two[1], two[0]];
};
const CAUGHT_TAIL: RGB3 = [255, 228, 198]; // caught, every tail warms to champagne with a touch of gold

interface Cloud { sprite: HTMLCanvasElement; shadow: HTMLCanvasElement; x: number; y: number; w: number; h: number; speed: number; wonder?: HTMLElement;
  /** only there when the weather asks for it: a thin wide veil, a soft heap, or a low wide bank */
  extra?: 'veil' | 'heap' | 'bank';
  /** how present it is (0…1): now, and where the weather is taking it (from → to) */
  a: number; from: number; to: number;
  /** the breeze (breeze.ts): its puffs, with a drawing of their own while they're moving */
  puffs: Puff[]; spark: Drift; stirred: boolean; awake?: boolean; live?: { c: HTMLCanvasElement; shade: HTMLCanvasElement };
  /** its turn in the timeline */
  on?: boolean; p?: number; pace?: number; th?: number;
  /** a group of one of the other kinds (formations.ts) */
  form?: FormCloud['form'] }
/** one of the soft blobs a cloud is made of (or a bite out of it): its place in the cloud, and where the wind has it */
interface Puff extends Drift { px: number; py: number; r: number; a: number; sx: number; bite: boolean; calm: number; light: number }
interface Star { x: number; y: number; r: number; tw: number; ph: number; base: number }
interface Shoot {
  x: number; y: number; dx: number; dy: number; life: number; travel: number; melt: number;
  /** caught: real ms since the tap, and how fast its life runs during the wink (< 1 if caught late, so the wink is seen whole) */
  caught?: number; rate?: number;
  tint: Tint;
  /** one of a meteor shower (meteors.ts) */
  look?: Look;
}

export function mountSky(canvas: HTMLCanvasElement, cloudWonders: HTMLElement[]) {
  const ctx = canvas.getContext('2d')!;
  const layer = document.createElement('canvas'); // clouds are drawn white here, then tinted in one go
  const lctx = layer.getContext('2d')!;
  let W = 0, H = 0, dpr = 1;
  let clouds: Cloud[] = [];
  let weatherT = 1; // 0…1 through the change under way
  let stars: Star[] = [];
  const shoots: Shoot[] = [];
  let bow: HTMLCanvasElement | null = null; // the rainbow, drawn once per size
  let bowR = 0;
  let nebula: HTMLCanvasElement | null = null; // a very faint nebula, hidden in one corner at night
  // which upper corner: picked once per visit. Full moon nights: the corner away from the moon (page.ts puts it
  // upper right on wider screens, on the left on phones)
  const nebulaLeft = isFullMoonNight() ? window.innerWidth > 760 : Math.random() < 0.5;
  let deep: DeepSky | null = null; // the Quiet Hours: what you see further out, late at night
  let nextShoot = Infinity; // set when the sky turns properly dark
  let wasDark = false;
  let firstPending = true; // the first star of this dark sky hasn't gone yet
  let lastShoot = -Infinity; // when the last one started
  let least = LEAST; // …and how long the sky stays quiet from there, at the very least
  /** a night of our own: it keeps its own shooting stars, and the showers wait */
  const ours = () => (import.meta.env.DEV && review.old ? review.old() : isSpecialNight());
  const before = () => import.meta.env.DEV && !!review.old;
  onPhase = (state) => {
    if (!firstPending) return;
    const now = performance.now();
    nextShoot = state === 'in' ? now + PHASE_WAIT : state === 'out' ? now + PHASE_FOLLOW : now + firstGap(ours());
  };
  const pending: { at: number; sh: Shoot }[] = []; // the second of a pair, a breath behind the first
  // random gaps, so the sky never feels like it keeps a timetable
  const firstGap = (special: boolean) => (special ? rand(3000, 6000) : rand(8000, 15000));
  const nextGap = (special: boolean) => (special ? rand(6000, 14000) : before() ? rand(25000, 45000) : rand(40000, 90000));
  /** the showers active at this moment (never in the way: if anything goes wrong, it's an ordinary night) */
  const showers = () => {
    try {
      if (import.meta.env.DEV && review.only) return review.only === 'none' ? [] : tonightAt(review.at ?? Date.now(), clock.hour()).filter((t) => t.shower.id === review.only).concat(review.held ?? []).slice(0, 1);
      return tonightAt(import.meta.env.DEV ? review.at ?? Date.now() : Date.now(), clock.hour());
    } catch { return []; }
  };
  const quietFor = (all = showers(), pair = false) => {
    let ms = 0;
    try { ms = meteorGap(all, pair); } catch { /* an ordinary night, then */ }
    if (!(ms >= LEAST)) ms = nextGap(false);
    return import.meta.env.DEV && review.hurry > 1 ? ms / review.hurry : ms;
  };
  const WINK = 900; // the caught star's wink, ms
  // a tap anywhere along a live shooting star (its head or the trail behind it) catches it; generous for fingers
  catchShoot = (px, py, peek = false) => {
    for (const sh of shoots) {
      if (sh.caught !== undefined || sh.life > sh.travel + sh.melt) continue; // each one carries one wish (and a train is only its light)
      const pos = (u: number) => {
        const k = Math.sin((Math.min(1, Math.max(0, u)) * Math.PI) / 2);
        return [sh.x + sh.dx * k, sh.y + sh.dy * k];
      };
      const u = sh.life / sh.travel;
      const [hx, hy] = pos(u);
      const [tx, ty] = pos(Math.min(u, 1) - (sh.look?.length ?? 0.3));
      // distance from the tap to the head–tail segment
      const vx = hx - tx, vy = hy - ty, len2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((px - tx) * vx + (py - ty) * vy) / len2));
      if (Math.hypot(px - (tx + vx * t), py - (ty + vy * t)) < (sh.look?.reach ?? 40)) {
        const rem = sh.travel + sh.melt - sh.life;
        // caught late (it would be gone before the 0.9 s wink ends): slow its life a little during the wink
        const rate = Math.min(1, Math.max(0.25, (rem - 250) / WINK));
        if (!peek) { sh.caught = 0; sh.rate = rate; }
        return { x: hx, y: hy, left: rate < 1 ? WINK + Math.max(0, rem - WINK * rate) : rem };
      }
    }
    return null;
  };

  /** one soft blob; sx stretches it sideways (wisps) */
  function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, sx = 1) {
    g.save();
    g.translate(x, y);
    g.scale(sx, 1);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.45, `rgba(255,255,255,${a * 0.6})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /**
   * Clouds are many small, see-through blobs instead of a few round puffs,
   * then nibbled at the edges so no two outlines are alike.
   */
  function makeSprite(w: number, h: number, wisp: boolean, puffs: Puff[]): HTMLCanvasElement {
    // each blob is noted down first: the picture gets room for all of them (sheet.ts), and a breeze can move them one by
    // one (breeze.ts)
    const put = (x: number, y: number, r: number, a: number, sx: number, bite = false) => {
      const odd = (puffs.length * 0.61803) % 1; // everyone a little different (and no dice: the sky stays the same)
      puffs.push({ ...drift(), px: x, py: y, r, a, sx, bite, calm: 0.88 + odd * 0.36, light: Math.min(1.15, Math.max(0.75, 1.25 - (r / h) * 2.2)) * (0.86 + odd * 0.28) });
    };
    const bell = () => (Math.random() + Math.random() + Math.random()) / 3; // leans to the middle

    if (wisp) {
      // a long, thin streak that bends a little
      const k = rand(0.6, 1.6), ph = rand(0, Math.PI * 2), tilt = rand(-0.12, 0.12);
      const n = 55 + Math.floor(Math.random() * 30);
      for (let i = 0; i < n; i++) {
        const u = Math.random();
        const thick = Math.pow(Math.sin(Math.PI * u), 0.8);
        const x = w * (0.06 + 0.88 * u);
        const y = h * (0.5 + Math.sin(u * Math.PI * k + ph) * 0.16 + (u - 0.5) * tilt) + rand(-0.12, 0.12) * h * thick;
        put(x, y, h * rand(0.1, 0.26) * (0.4 + thick * 0.6), rand(0.07, 0.2), rand(2.2, 4));
      }
    } else {
      // a loose heap: denser and taller in the middle, frayed towards the sides
      const n = 60 + Math.floor(Math.random() * 40);
      const lean = rand(-0.12, 0.12);
      for (let i = 0; i < n; i++) {
        const u = Math.min(1, Math.max(0, bell() + lean * (Math.random() - 0.3)));
        const p = Math.pow(Math.sin(Math.PI * u), 0.75);
        const x = w * (0.06 + 0.88 * u);
        const y = h * 0.74 - Math.pow(Math.random(), 1.4) * h * 0.55 * p + rand(-0.04, 0.04) * h;
        put(x, y, h * rand(0.07, 0.2) * (0.45 + p * 0.65), rand(0.1, 0.28), rand(1, 1.6));
      }
      // stray bits drifting off the edges
      const bits = 14 + Math.floor(Math.random() * 12);
      for (let i = 0; i < bits; i++) {
        const side = Math.random() < 0.5 ? rand(0.02, 0.2) : rand(0.8, 0.98);
        put(w * side, h * rand(0.45, 0.85), h * rand(0.04, 0.1), rand(0.05, 0.14), rand(1.4, 2.8));
      }
    }

    // nibble the outline only (never the middle): soft bites along the top edge and the ends
    const bites = 10 + Math.floor(Math.random() * 10);
    for (let i = 0; i < bites; i++) {
      const u = Math.random();
      const x = w * (0.06 + 0.88 * u);
      let y: number;
      if (wisp) {
        y = h * (Math.random() < 0.5 ? rand(0.08, 0.28) : rand(0.72, 0.92));
      } else {
        const p = Math.pow(Math.sin(Math.PI * u), 0.75);
        y = h * 0.74 - h * 0.55 * p - h * rand(0.02, 0.1); // just above the heap's top
      }
      put(x, y, h * rand(0.05, 0.11), rand(0.18, 0.4), wisp ? rand(2, 3.5) : rand(1, 1.8), true);
    }
    const room = roomFor(puffs.filter((p) => !p.bite).map((p) => ({ x: p.px, y: p.py, rx: p.r * p.sx, ry: p.r })), w, h, dpr);
    const c = sheetFor(Math.ceil(w * dpr), Math.ceil(h * dpr), room), g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, room.l, room.t);
    for (const p of puffs) {
      g.globalCompositeOperation = p.bite ? 'destination-out' : 'source-over';
      blob(g, p.px, p.py, p.r, p.a, p.sx);
    }
    return c;
  }

  /** where the weather wants each cloud to be */
  function aimClouds() {
    const k = CLOUDS[weatherWant];
    const usual = clouds.filter((c) => !c.extra);
    let less = k.less * usual.length;
    // the biggest go first, but never one that carries a sparkle
    const go = usual.filter((c) => !c.wonder).sort((p, q) => q.w * q.h - p.w * p.h);
    for (const c of usual) c.to = 1;
    for (const c of go) {
      const out = Math.min(1, Math.max(0, less));
      c.to = 1 - out;
      less -= out;
    }
    for (const c of clouds) if (c.extra) c.to = k[c.extra];
  }
  function stepClouds(dt: number) {
    if (weatherNew) {
      weatherNew = false;
      for (const c of clouds) c.from = c.a;
      aimClouds();
      weatherT = 0;
    }
    if (weatherT >= 1) return;
    weatherT = weatherMs > 0 ? Math.min(1, weatherT + dt / weatherMs) : 1;
    for (const c of clouds) c.a = lerp(c.from, c.to, smooth(weatherT));
  }

  function build() {
    skyDrawn.whole = false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    layer.width = canvas.width;
    layer.height = canvas.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = Math.min(1.25, Math.max(0.55, W / 1200));
    const n = Math.round(Math.min(10, Math.max(5, W / 170)));
    clouds = [];
    for (let i = 0; i < n; i++) {
      const wisp = Math.random() < 0.4;
      const w = (wisp ? rand(280, 560) : rand(220, 460)) * scale;
      const h = w * (wisp ? rand(0.16, 0.24) : rand(0.36, 0.5));
      const y = rand(0.06, 0.62) * H;
      const puffs: Puff[] = [];
      const sprite = makeSprite(w, h, wisp, puffs);
      clouds.push({ sprite, shadow: makeShadow(sprite), x: rand(-w, W), y, w, h, speed: rand(3.5, 9) * (0.6 + (y / H) * 0.8) * scale, a: 1, from: 1, to: 1, puffs, spark: drift(), stirred: false });
    }
    // a few clouds carry a hidden sparkle
    cloudWonders.forEach((el, i) => {
      // spread over different clouds, never two on one
      const c = clouds[Math.floor(((i + 0.5) * clouds.length) / cloudWonders.length)];
      if (c) c.wonder = el;
    });
    // …and a few more wait unseen for a cloudy or a rainy hour, spread across the sky so they don't bunch up
    // (each one takes the emptiest of a few places, so they fill the sky instead of piling up)
    const more = Math.max(4, Math.round(n * 0.7));
    const kinds = ['heap', 'bank', 'veil'] as const;
    for (let i = 0; i < more; i++) {
      const extra = kinds[i % 3];
      const w = (extra === 'veil' ? rand(480, 760) : extra === 'bank' ? rand(560, 820) : rand(300, 500)) * scale;
      const h = w * (extra === 'veil' ? rand(0.16, 0.22) : extra === 'bank' ? rand(0.2, 0.26) : rand(0.34, 0.44));
      let x = 0, y = 0, best = -1;
      for (let t = 0; t < 12; t++) {
        const px = rand(-w * 0.4, W - w * 0.6);
        const py = (extra === 'veil' ? rand(0.04, 0.4) : extra === 'bank' ? rand(0.46, 0.64) : rand(0.08, 0.56)) * H;
        const room = Math.min(...clouds.map((c) => Math.hypot((c.x + c.w / 2 - px - w / 2) / (c.w + w), (c.y + c.h / 2 - py - h / 2) / (c.h + h))));
        if (room > best) [x, y, best] = [px, py, room];
      }
      const puffs: Puff[] = [];
      const sprite = makeSprite(w, h, extra !== 'heap', puffs);
      clouds.push({ sprite, shadow: makeShadow(sprite), x, y, w, h, speed: rand(3.5, 9) * (0.6 + (y / H) * 0.8) * scale, extra, a: 0, from: 0, to: 0, puffs, spark: drift(), stirred: false });
    }
    // a new size keeps the weather it had
    aimClouds();
    for (const c of clouds) c.a = c.to;
    weatherT = 1;

    const count = Math.round((W * H) / 5200);
    stars = [];
    for (let i = 0; i < count; i++) {
      const big = Math.random() < 0.08;
      stars.push({
        x: Math.random() * W,
        y: Math.pow(Math.random(), 1.35) * H * 0.92, // a few more near the top
        r: big ? rand(1, 1.5) : rand(0.35, 0.9),
        tw: rand(0.4, 1.4),
        ph: rand(0, Math.PI * 2),
        base: big ? rand(0.75, 1) : rand(0.3, 0.75),
      });
    }

    bow = makeRainbow();
    nebula = makeNebula();
    deep = makeDeepSky(W, H, dpr, nebulaLeft);
  }

  /**
   * A faint, lopsided cloud of lavender, violet and a little teal, made of many soft blobs
   * along a tilted band so it reads as gas, not a circle. No pink.
   */
  function makeNebula(): HTMLCanvasElement {
    const size = Math.round(Math.max(W, H) * 0.6);
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(size * Math.min(dpr, 1.5));
    const g = c.getContext('2d')!;
    g.scale(c.width / size, c.height / size);
    g.globalCompositeOperation = 'lighter';
    const hues: [number, number, number][] = [
      [150, 132, 232], // lavender
      [112, 92, 204], // violet
      [84, 112, 214], // soft blue
      [70, 162, 178], // a touch of teal
    ];
    const tilt = rand(-0.5, -0.2);
    for (let i = 0; i < 44; i++) {
      const t = rand(-1, 1); // position along the band
      const along = t * size * 0.32;
      const across = rand(-1, 1) * size * 0.09 * (1 - Math.abs(t) * 0.5);
      const x = size / 2 + along * Math.cos(tilt) - across * Math.sin(tilt);
      const y = size / 2 + along * Math.sin(tilt) + across * Math.cos(tilt);
      const r = rand(0.06, 0.16) * size * (1 - Math.abs(t) * 0.4);
      let [cr, cg, cb] = hues[i % 7 === 6 ? 3 : Math.floor(Math.random() * 3)];
      let a = rand(0.03, 0.08);
      // warmer towards the edges of the haze only (~12%), like the nebula on Mintra's desktop;
      // the alpha is eased down to match, so the cloud warms up without getting brighter
      const edgeK = Math.max(0, (Math.abs(t) - 0.45) / 0.55) * 0.45;
      if (edgeK > 0) {
        const lum0 = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
        cr = cr + (240 - cr) * edgeK;
        cg = cg + (188 - cg) * edgeK;
        cb = cb + (176 - cb) * edgeK;
        a *= lum0 / (0.2126 * cr + 0.7152 * cg + 0.0722 * cb);
      }
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`);
      grad.addColorStop(0.5, `rgba(${cr},${cg},${cb},${a * 0.45})`);
      grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // fade the whole thing out towards its edges so it has no visible border
    g.globalCompositeOperation = 'destination-in';
    const edge = g.createRadialGradient(size / 2, size / 2, size * 0.15, size / 2, size / 2, size / 2);
    edge.addColorStop(0, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = edge;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /** the cloud's own shape, fading in towards its underside: used for a thin blue-lavender shadow by day */
  function makeShadow(sprite: HTMLCanvasElement): HTMLCanvasElement {
    const { w, h, room } = boxOf(sprite), c = sheetFor(w, h, room);
    const g = c.getContext('2d')!;
    g.drawImage(sprite, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const grad = g.createLinearGradient(0, room.t + h * 0.35, 0, room.t + h * 0.85);
    grad.addColorStop(0, 'rgba(150,158,214,0)');
    grad.addColorStop(1, 'rgba(150,158,214,1)');
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // ───────── a little breeze (breeze.ts) ─────────
  /** every cloud there is, with the groups of the other kinds */
  const sky = (): Cloud[] => (forms.clouds.length ? [...clouds, ...(forms.clouds as Cloud[])] : clouds);
  let stamp: HTMLCanvasElement | null = null; // one soft blob, drawn once, for puffs on the move
  /** how far this cloud's puffs may be carried: the near (lower, quicker) clouds a little more, small ones less */
  function room(c: Cloud) {
    return (reach * (0.88 + 0.24 * ((c.y + c.h / 2) / H)) * Math.min(1, Math.max(0.75, c.w / 300))) / 1.05;
  }
  function stirClouds(dt: number, there: (c: Cloud) => number, up: boolean) {
    const R = Math.min(120, Math.max(80, W * 0.09));
    const wind = gusts(dt, R);
    const blows = up && wind.length > 0 && breeze.on;
    for (const c of sky()) {
      const max = room(c);
      if (blows && there(c) > 0.05) {
        for (const g of wind) {
          // how far the hand is from the cloud itself (an ellipse; its edges are only a haze)
          const ex = Math.max(0, Math.abs(g.x - c.x - c.w / 2) - c.w * 0.36), ey = Math.max(0, Math.abs(g.y - c.y - c.h * 0.55) - c.h * 0.26);
          const q = Math.hypot(ex, ey) / R;
          if (q > 1.6) continue;
          c.stirred = true;
          for (const p of c.puffs) {
            const d2 = ((c.x + p.px + p.x - g.x) ** 2 + (c.y + p.py + p.y - g.y) ** 2) / (R * R);
            if (d2 > 2.6) continue;
            const k = Math.exp(-3 * d2) * p.light * 1.35;
            push(p, g.ix * k, g.iy * k * 0.6, max);
          }
          if (c.wonder) {
            const k = Math.exp((-3 * ((c.x + c.w * 0.72 - g.x) ** 2 + (c.y + c.h * 0.28 - g.y) ** 2)) / (R * R));
            push(c.spark, g.ix * k, g.iy * k * 0.6, max);
          }
        }
      }
      if (!c.stirred) continue;
      let moving = settle(c.spark, dt);
      for (const p of c.puffs) if (settle(p, dt, p.calm)) moving = true;
      // (its drawing is kept for the next time: making a new one each time would be a hitch)
      c.awake = moving && up && there(c) >= 0.004;
      if (c.awake) { if (c.form) forms.blow(c as FormCloud, max); else drawLive(c, max); }
      c.stirred = moving;
    }
  }
  /** the same cloud, puff by puff in the same order, each one where the wind has it. At rest it is the sprite again */
  function drawLive(c: Cloud, max: number) {
    if (!stamp) {
      stamp = document.createElement('canvas');
      stamp.width = stamp.height = 256;
      const g = stamp.getContext('2d')!;
      blob(g, 128, 128, 128, 1);
    }
    const pad = Math.round(PAD * dpr), { w, h, room } = boxOf(c.sprite);
    if (!c.live) {
      const make = () => sheetFor(w, h, { l: room.l + pad, t: room.t + pad, r: room.r + pad, b: room.b + pad });
      c.live = { c: make(), shade: make() };
    }
    const g = c.live.c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, c.live.c.width, c.live.c.height);
    g.setTransform(dpr, 0, 0, dpr, room.l + pad, room.t + pad);
    let bite = false;
    for (const p of c.puffs) {
      if (p.bite !== bite) { bite = p.bite; g.globalCompositeOperation = bite ? 'destination-out' : 'source-over'; }
      const k = kept(p, max), dx = p.x * k, dy = p.y * k;
      // it lengthens a little the way it's carried
      const rx = p.r * p.sx * (1 + (0.12 * Math.abs(dx)) / max), ry = p.r * (1 + (0.08 * Math.abs(dy)) / max);
      g.globalAlpha = p.a;
      g.drawImage(stamp, p.px + dx - rx, p.py + dy - ry, rx * 2, ry * 2);
    }
    g.globalAlpha = 1;
  }
  /** its shadow, as makeShadow draws it */
  function shadeLive(c: Cloud): HTMLCanvasElement {
    const { c: from, shade } = c.live!;
    const g = shade.getContext('2d')!;
    g.globalCompositeOperation = 'copy';
    g.drawImage(from, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const { h, room } = boxOf(shade);
    const grad = g.createLinearGradient(0, room.t + h * 0.35, 0, room.t + h * 0.85);
    grad.addColorStop(0, 'rgba(150,158,214,0)');
    grad.addColorStop(1, 'rgba(150,158,214,1)');
    g.fillStyle = grad;
    g.fillRect(0, 0, shade.width, shade.height);
    return shade;
  }
  /** out on the right, with all that reaches out of it: in again on the left */
  function goRound(c: Cloud, still: boolean) {
    const past = reachOf(c.sprite, c.w);
    if (c.x <= W + Math.max(10, past.l)) return;
    c.x = -c.w - Math.max(past.r, rand(0, 120));
    forms.round(c, still);
  }
  /** a cloud (or its shadow) where it is now */
  function drawCloud(c: Cloud, shadow: boolean) {
    if (c.form && !shadow) { forms.draw(lctx, c as FormCloud); return; }
    const live = c.live && c.awake ? c.live.c : null;
    lay(lctx, live ? (shadow ? shadeLive(c) : live) : shadow ? c.shadow : c.sprite, c.x, c.y, c.w, c.h);
  }

  /** a soft rainbow arc; its feet dissolve before they reach the ground */
  function makeRainbow(): HTMLCanvasElement {
    bowR = Math.max(W * 0.55, H * 0.8);
    const band = bowR * 0.1; // a little wider, so each colour has room to be itself (still soft-edged)
    const size = Math.ceil(bowR + band);
    const c = document.createElement('canvas'); // 1x is plenty for something this soft
    c.width = size * 2;
    c.height = size;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(size, size, bowR - band, size, size, bowR + band);
    // ~15% more saturated than before, and each colour holds a little plateau so they separate, still blending softly
    const bands: [number, string][] = [
      [0, 'rgba(132,110,222,0)'],
      [0.1, 'rgba(132,110,222,0.55)'], // violet
      [0.16, 'rgba(132,110,222,0.55)'],
      [0.27, 'rgba(70,156,240,0.6)'], // blue
      [0.32, 'rgba(70,156,240,0.6)'],
      [0.43, 'rgba(104,208,124,0.6)'], // green
      [0.48, 'rgba(104,208,124,0.6)'],
      [0.59, 'rgba(250,222,92,0.66)'], // yellow
      [0.64, 'rgba(250,222,92,0.66)'],
      [0.75, 'rgba(248,158,70,0.6)'], // orange
      [0.8, 'rgba(248,158,70,0.6)'],
      [0.9, 'rgba(238,96,74,0.5)'], // red
      [1, 'rgba(238,96,74,0)'],
    ];
    for (const [o, col] of bands) grad.addColorStop(o, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    const feet = g.createLinearGradient(0, 0, 0, size);
    feet.addColorStop(0, 'rgba(0,0,0,1)');
    feet.addColorStop(0.3, 'rgba(0,0,0,0.7)');
    feet.addColorStop(0.62, 'rgba(0,0,0,0)');
    g.fillStyle = feet;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function rainbow(s: SkyState, much: number) {
    // only in the bright middle of the day, fading in after 8:30 and out before 16:30
    const h = s.hour;
    const a = smooth(Math.min(1, Math.max(0, (h - 8.5) / 1.5))) * smooth(Math.min(1, Math.max(0, (16.5 - h) / 1.5))) * 0.23 * much; // was 0.2
    if (a < 0.005 || !bow) return;
    // stands across the sky from the sun
    const cx = W * bowAt(h);
    const cy = H * 1.1;
    const size = bow.height;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.drawImage(bow, cx - size, cy - size, size * 2, size);
    ctx.restore();
  }

  /** a four-point sparkle with a soft glow */
  /** what a shower's star leaves along its way: a thin train that widens as it fades, or a glint or two */
  function alongTheWay(sh: Shoot, look: Look, at: (u: number) => number[], u: number, m: number, stars: number) {
    const [r, g, b] = sh.tint.tail;
    for (const k of look.glints) { // each one winks once, a moment after the head has gone by
      const e = (u - k) * sh.travel / 700;
      if (e <= 0 || e >= 1) continue;
      const [x, y] = at(k), a = Math.sin(Math.PI * e) ** 2 * stars * look.light * 0.7;
      ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
      ctx.beginPath();
      ctx.arc(x, y + 5 * e, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!look.train || u < 0.4) return;
    const old = Math.min(1, Math.max(0, (sh.life - sh.travel) / (sh.melt + look.train)));
    const a = 0.3 * smooth(Math.min(1, (u - 0.4) / 0.6)) * (1 - smooth(old)) * stars;
    if (a < 0.003) return;
    const [x0, y0] = at(0.36), [x1, y1] = at(Math.min(u, 0.9)), d = Math.hypot(x1 - x0, y1 - y0) || 1;
    const bend = look.sag * old, qx = (x0 + x1) / 2 - ((y1 - y0) / d) * bend * 2, qy = (y0 + y1) / 2 + ((x1 - x0) / d) * bend * 2;
    ctx.lineCap = 'round';
    for (const [w, k] of [[1.1 + 1.4 * old, 1], [3 + 5 * old, 0.28]]) {
      const lg = ctx.createLinearGradient(x0, y0, x1, y1);
      lg.addColorStop(0, `rgba(${r},${g},${b},0)`);
      lg.addColorStop(0.55, `rgba(${r},${g},${b},${a * k})`);
      lg.addColorStop(0.8, `rgba(${r},${g},${b},${a * k * 0.8})`);
      lg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = lg;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(qx, qy, x1, y1);
      ctx.stroke();
    }
  }
  function twinkle(x: number, y: number, r: number, a: number, spin: number) {
    if (r < 0.2 || a < 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.globalAlpha = a;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
    glow.addColorStop(0, 'rgba(255,244,214,0.55)');
    glow.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgb(255,250,238)';
    ctx.beginPath();
    const n = r * 0.16;
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(n, -n, r, 0);
    ctx.quadraticCurveTo(n, n, 0, r);
    ctx.quadraticCurveTo(-n, n, -r, 0);
    ctx.quadraticCurveTo(-n, -n, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  function sun(s: SkyState, much = 1) {
    // a soft glow that rises on the left and sets on the right (sunway.ts)
    const p = along(s.hour);
    if (p < -0.06 || p > 1.06) return;
    const { x, y, q } = sunAt(s.hour, W, H);
    const low = 1 - Math.sin(Math.PI * q); // 1 at the horizon
    const fade = Math.min(1, (0.06 - Math.abs(p - Math.min(1, Math.max(0, p)))) / 0.06);
    const warm: RGB = mix([255, 244, 214], [242, 160, 72], smooth(low));
    const r = Math.max(W, H) * lerp(0.28, 0.55, low);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = lerp(0.28, 0.55, low) * fade * much;
    g.addColorStop(0, css(warm, a));
    g.addColorStop(0.08, css(warm, a * 0.8));
    g.addColorStop(0.4, css(warm, a * 0.25));
    g.addColorStop(1, css(warm, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const firstLight = createFirstLight(), aurora = createAurora();
  const glow = createAfterglow();
  const weatherLight = createWeatherLight();
  if (import.meta.env.DEV) Object.assign(window, { __wl: weatherLight, __skyIn: (h: number) => weatherLight.air(skyAt(h), (u) => skyAt(u, ORIGINAL)) });
  let otherSide: ReturnType<typeof createVenus> | null = createVenus();
  let kissing: ReturnType<typeof createFirstKiss> | null = createFirstKiss();
  let opened = true; // the page has only just opened
  let dayLight: ReturnType<typeof createDaylight> | null = null; // (made on 31 May, and not before)
  let lastFrame = 0;
  let bare = 0; // how far the usual clouds and the rainbow have gone: 1 January's sky is the pearl's alone (nacreous.ts)
  let blueIn = -1; // how much of the Blue Hour the weather lets through now
  function frame(now: number, dt: number) {
    skyDrawn.whole = false; // (until its last stroke)
    const away = now - lastFrame > 3000; // no frames for a while: the page was in the background
    followDay(dt, away);
    lastFrame = now;
    const still = reduced();
    const plain = skyAt(clock.light());
    // 1 January where the visitor is, whatever the weather in Chiang Mai: a clear day's Blue Hour, and no other cloud. When their day
    // turns the usual ones melt away, and a day later come back, as slowly as the palettes change
    const first = isFirstDay(import.meta.env.DEV ? pretendDay() ?? visitorDay(skyTime.now()) : visitorDay()), quick = away || opened || (import.meta.env.DEV && pearls.held !== null);
    const alone = first && !rooms.lost;
    bare = quick ? +alone : Math.min(1, Math.max(0, bare + (alone ? 1 : -1) * (dt / PALETTE_MELT)));
    const usual = 1 - smooth(bare), through = BLUE_IN[first ? 'clear' : weatherWant];
    blueIn = still || away || blueIn < 0 ? through : blueIn + (through - blueIn) * Math.min(1, dt / 8000);
    // (what brings its own light keeps the light it was made in: the Quiet Moment, 1 January, 31 May's sun)
    const rest = first || isGiftDay(skyTime.now());
    weatherLight.step(dt, lightWant, lightMs, away || opened, rest);
    const s = blueHour(weatherLight.air(plain, (h) => skyAt(h, ORIGINAL)), blueIn, blueDay);

    // sky
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, css(s.top));
    g.addColorStop(0.58, css(s.mid));
    g.addColorStop(SEAM1, css(s.s1));
    g.addColorStop(SEAM2, css(s.s2));
    g.addColorStop(1, css(s.hor));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // some evenings, across from the sunset: the Earth's own shadow, and the light resting on it (venus.ts).
    // (should anything ever go wrong with it, the sky goes on without it)
    try {
      otherSide?.(ctx, s, { W, H, dt, weather: weatherWant, palette, quick: still || away, settled: melt === 1, rest },
        [[0, s.top], [0.58, s.mid], [SEAM1, s.s1], [SEAM2, s.s2], [1, s.hor]]);
    } catch { otherSide = null; }

    // the hidden nebula: only on a properly dark sky, very faint, breathing very slowly
    if (nebula && s.stars > 0.3) {
      const dark = Math.min(1, (s.stars - 0.3) / 0.6);
      const breathe = still ? 1 : 0.85 + 0.15 * Math.sin(now / 9000);
      const size = Math.max(W, H) * 0.6;
      const cx = nebulaLeft ? W * 0.16 : W * 0.8;
      const cy = H * 0.14;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.6 * dark * dark * breathe; // very faint: you only see it if you look
      ctx.drawImage(nebula, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
    }

    // the Quiet Hours: the later it gets, the further you can see (0 at 20:00 → 1 at midnight → 0 at 04:00)
    if (deep) drawDeep(ctx, deep, quietDepth(s.hour * 60), now, still, W, H);

    // the first night of the year, and its last hours (aurora.ts)
    aurora(ctx, W, H, clock.hour(), dt, still, first, away);

    // stars
    if (s.stars > 0.01) {
      const ma = moonSky.a, mR = moonSky.d * 6; // the moon washes out the faint stars around it, a little
      for (const st of stars) {
        const tw = still ? 1 : 0.65 + 0.35 * Math.sin(now / 1000 * st.tw + st.ph);
        let dim = 1;
        if (ma > 0) {
          const q = Math.hypot(st.x - moonSky.x, st.y - moonSky.y) / mR;
          if (q < 1) dim = 1 - 0.6 * ma * (1 - q * q * (3 - 2 * q));
        }
        ctx.fillStyle = `rgba(246,240,226,${(st.base * tw * s.stars * dim).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // constellations in passing (brief §05): one group at a time, from 20:30 to 03:30
    constellations.draw(ctx, W, H, s.hour * 60, quietDepth(s.hour * 60), dt, still);

    // shooting stars, only when it's properly dark: quick enough to feel real, slow enough
    // to make a wish (and to tap one). The head crosses in 3.4–3.9 s, then the tail melts away for 0.6–0.8 s.
    const dark = !still && s.stars > 0.7 && !(import.meta.env.DEV && way.noStars);
    if (dark && !wasDark) {
      firstPending = true;
      nextShoot = Math.min(nextShoot, now + (phaseShowing ? PHASE_WAIT : firstGap(ours())));
    }
    if (!dark) { nextShoot = Infinity; pending.length = 0; }
    wasDark = dark;
    if (dark) {
      const special = ours();
      // back after a while away: nothing to catch up on, the waiting simply starts over
      if (away && now > nextShoot && !special && !before()) nextShoot = now + (firstPending ? firstGap(false) : quietFor());
      // don't pull the eye away while a constellation's line is being drawn: wait a moment
      // (only until its line is drawn, then a short breath: a long push kept making the first one late)
      if (now > nextShoot && constellations.drawing) nextShoot = now + rand(300, 900);
      // one at a time: the last one is all gone (its tail and its train too), and a while has passed since it started
      const mayGo = special || before() || (!shoots.length && !pending.length && now - lastShoot >= (import.meta.env.DEV && review.hurry > 1 ? 0 : least));
      if (now > nextShoot && mayGo) {
        const all = special || before() ? [] : showers();
        let star: ReturnType<typeof makeStar> | null = null, twin: typeof star = null;
        try {
          const t = import.meta.env.DEV && review.only ? all[0] ?? null : all.length ? pickShower(all, firstPending) : null;
          if (t) { star = makeStar(t.shower, W, H); if (pairNow(t)) twin = makeStar(t.shower, W, H, star); }
        } catch { star = twin = null; }
        const fromLeft = Math.random() < 0.5;
        const dist = rand(0.24, 0.34) * Math.max(W, 700);
        const ang = rand(0.3, 0.55);
        const pick = () => (special ? SPECIAL_TINTS[Math.floor(Math.random() * SPECIAL_TINTS.length)] : CREAM);
        // a special night, now and then: a second one close by, almost side by side, a breath behind (set colours)
        const pair = special && Math.random() < 0.3 ? pairTints() : null;
        const first: Shoot = star ? { ...star, life: 0 } : {
          x: fromLeft ? rand(0.05, 0.45) * W : rand(0.55, 0.95) * W,
          y: rand(0.05, 0.32) * H,
          dx: (fromLeft ? 1 : -1) * Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist,
          life: 0,
          travel: rand(3400, 3900), // ~23% slower than before (2.6–3 s), so a finger can reach one in time
          melt: rand(600, 800),
          tint: pair ? pair[0] : pick(),
        };
        const comes = !special || letThrough(); // (fewer of them while the aurora is up)
        if (comes) shoots.push(first);
        firstPending = false;
        lastShoot = now;
        least = all.length ? leastOf(all) : LEAST;
        if (twin) pending.push({ at: now + rand(180, 650), sh: { ...twin, life: 0 } });
        if (import.meta.env.DEV) review.log.push({ at: now, id: star?.look.id ?? (special ? 'ours' : '-'), pair: !!(pair || twin), train: !!star?.look.train });
        if (pair && comes) {
          const a2 = ang + rand(-0.04, 0.04);
          const d2 = dist * rand(0.75, 0.95);
          const off = rand(18, 48) * (Math.random() < 0.5 ? 1 : -1); // to one side of the first one's path
          pending.push({
            at: now + rand(180, 650),
            sh: {
              x: first.x - Math.sin(ang) * off * (fromLeft ? 1 : -1),
              y: first.y + Math.cos(ang) * off,
              dx: (fromLeft ? 1 : -1) * Math.cos(a2) * d2,
              dy: Math.sin(a2) * d2,
              life: 0,
              travel: rand(3200, 3700),
              melt: rand(600, 800),
              tint: pair[1],
            },
          });
        }
        nextShoot = now + (special || before() ? nextGap(special) : quietFor(all, !!twin));
      }
      for (let i = pending.length - 1; i >= 0; i--) {
        if (now >= pending[i].at) shoots.push(pending.splice(i, 1)[0].sh);
      }
    }
    if (import.meta.env.DEV) review.most = Math.max(review.most, shoots.length);
    for (let i = shoots.length - 1; i >= 0; i--) {
      const sh = shoots[i], look = sh.look;
      if (sh.caught !== undefined) sh.caught += dt;
      const winking = sh.caught !== undefined && sh.caught < WINK;
      sh.life += dt * (winking ? sh.rate ?? 1 : 1);
      if (sh.life >= sh.travel + sh.melt + (look?.train ?? 0) && !winking) { shoots.splice(i, 1); continue; } // never cut off mid-wink
      // the head glides with a gentle ease-out
      const at = (u: number) => {
        const v = Math.min(1, Math.max(0, u));
        const k = Math.sin((v * Math.PI) / 2);
        return [sh.x + sh.dx * k, sh.y + sh.dy * k];
      };
      const u = sh.life / sh.travel; // > 1 while the tail melts
      const m = Math.min(1, Math.max(0, (sh.life - sh.travel) / sh.melt)); // 0 → 1 during the melt
      const [hx, hy] = at(u);
      // the tail trails ~30% of the path, and catches up to the head as it melts
      // caught (t = real ms since the tap), everything riding along with the head:
      //   0–120 head brightens · 120–280 the ✦ flare opens · 280–450 holds · 450–900 melts back into the head
      //   then the star stays a touch brighter than usual until it's gone
      const t = sh.caught ?? -1;
      const c = t < 0 ? 0 : t < WINK ? smooth(Math.min(1, t / 120)) : 0.35 + 0.65 * (1 - smooth(Math.min(1, (t - WINK) / 300)));
      const flare = t < 120 || t >= WINK ? 0 : t < 280 ? 1 - (1 - (t - 120) / 160) ** 2 : t < 450 ? 1 : 1 - smooth((t - 450) / 450);
      // during the wink it shows whole, even if it was caught while melting
      const winkVis = t < 0 ? 0 : t < WINK ? 1 : 1 - smooth(Math.min(1, (t - WINK) / 300));
      const [tx, ty] = at(Math.min(u, 1) - (look?.length ?? 0.3) * (1 + 0.2 * c) * (1 - m)); // tail ~20% longer when caught
      const fadeIn = Math.min(1, u / 0.12);
      const light = look?.light ?? 1;
      const tailA = Math.min(1, fadeIn * (1 - smooth(m)) * s.stars * (1 + 0.4 * c) * light);
      if (look && s.stars > 0.01) alongTheWay(sh, look, at, u, m, s.stars);
      if (tailA > 0.003 && Math.hypot(hx - tx, hy - ty) > 0.5) {
        const lg = ctx.createLinearGradient(hx, hy, tx, ty);
        // its own colour; caught, it warms to champagne white with a touch of gold
        const [tr, tg, tb] = sh.tint.tail.map((v, k) => Math.round(v + (CAUGHT_TAIL[k] - v) * c));
        if (look) { // white where it leaves the head, then the shower's own colour
          const [wr, wg, wb] = sh.tint.core;
          lg.addColorStop(0, `rgba(${wr},${wg},${wb},${tailA * 0.92})`);
          lg.addColorStop(0.16, `rgba(${tr},${tg},${tb},${tailA * 0.72})`);
          lg.addColorStop(0.5, `rgba(${tr},${tg},${tb},${tailA * 0.3})`);
          lg.addColorStop(1, `rgba(${tr},${tg},${tb},0)`);
        } else {
          lg.addColorStop(0, `rgba(${tr},${tg},${tb},${tailA * 0.9})`);
          lg.addColorStop(0.35, `rgba(${tr},${tg - 6},${tb - 10},${tailA * 0.4})`);
          lg.addColorStop(1, `rgba(${tr},${tg - 6},${tb - 10},0)`);
        }
        ctx.strokeStyle = lg;
        ctx.lineWidth = (look?.width ?? 1.4) + 0.5 * c;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      // a soft, peachy-white head; it lingers a breath longer than the tail
      const headA = Math.max(fadeIn * (1 - smooth(Math.min(1, m * 1.15))), winkVis) * s.stars * Math.min(1, light);
      if (headA > 0.003) {
        if (c > 0) {
          // outer halo: soft pale gold, 22–28 px
          const ro = 22 + 6 * Math.max(flare, c * 0.5);
          const og = ctx.createRadialGradient(hx, hy, 0, hx, hy, ro);
          og.addColorStop(0, `rgba(255,222,160,${headA * (0.1 * c + 0.14 * flare)})`);
          og.addColorStop(1, 'rgba(255,222,160,0)');
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(hx, hy, ro, 0, Math.PI * 2);
          ctx.fill();
          // inner halo: champagne #FFE6B5, up to 2.5× the head
          const ri = 5.5 * (1 + 1.5 * c);
          const ig = ctx.createRadialGradient(hx, hy, 0, hx, hy, ri);
          ig.addColorStop(0, `rgba(255,230,181,${headA * 0.45 * c})`);
          ig.addColorStop(1, 'rgba(255,230,181,0)');
          ctx.fillStyle = ig;
          ctx.beginPath();
          ctx.arc(hx, hy, ri, 0, Math.PI * 2);
          ctx.fill();
        }
        // the head; caught, its core grows to 1.8× in warm white #FFFCF3
        const r = 5.5 * (look?.head ?? 1) * (1 + 0.8 * c);
        const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, r);
        const [cr, cg, cb] = sh.tint.core, [mr, mg, mb] = sh.tint.mid.map((v, k) => Math.round(v + (CREAM.mid[k] - v) * c));
        glow.addColorStop(0, c > 0 ? `rgba(255,252,243,${Math.min(1, headA * (1 + 0.3 * c))})` : `rgba(${cr},${cg},${cb},${headA})`);
        glow.addColorStop(0.3, `rgba(${mr},${mg},${mb},${headA * 0.55})`);
        glow.addColorStop(1, `rgba(${mr},${mg},${mb},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.fill();
        // ✦ a four-point flare grows out of the head for a moment (~18 px across), then melts back in
        if (flare > 0.003) {
          const L = 9 * (0.45 + 0.55 * flare), w = L * 0.13;
          ctx.save();
          ctx.translate(hx, hy);
          ctx.globalAlpha = headA * flare;
          ctx.shadowColor = 'rgba(255,230,181,0.9)';
          ctx.shadowBlur = 6;
          ctx.fillStyle = '#fffcf3';
          ctx.beginPath();
          ctx.moveTo(0, -L);
          ctx.quadraticCurveTo(w, -w, L, 0);
          ctx.quadraticCurveTo(w, w, 0, L);
          ctx.quadraticCurveTo(-w, w, -L, 0);
          ctx.quadraticCurveTo(-w, -w, 0, -L);
          ctx.fill();
          ctx.restore();
        }
      }
      // and a tiny wink where it ends
      if (m > 0) {
        const w = Math.sin(Math.PI * m);
        twinkle(hx, hy, w * 5.5, w * s.stars, m * 0.8);
      }
    }

    rainbow(s, usual);
    weatherLight.veil(ctx, s, W, H, sunAt(s.hour, W, H).x);
    const much = weatherLight.sun(s.hour);
    if (!glow.air(ctx, s, { W, H, dt, weather: weatherWant, palette, quick: still || away, rest, sun: much })) sun(s, much); // (from 18:50 on, the light that stays)
    firstLight(ctx, plain, { W, H, dt, still, clear: cloudClear, line: cornerLine }, first, away); // 1 January, far behind every other cloud

    // clouds: white shapes on their own layer, tinted top → underside, then laid over the sky
    stepClouds(dt);
    // the weather belongs to the day: by the time the stars come out the clouds are the usual ones again
    const day = dayOf(s);
    const drift = import.meta.env.DEV ? (way.hold ? 0 : dt * Math.min(60, skyTime.rate)) : dt;
    forms.step(dt, weatherWant, still, day, weatherMs, clouds);
    // (the timeline belongs to the day too: at night it's the usual sky, all of it)
    const there = (c: Cloud, by = day) => usual * lerp(c.extra || c.form ? 0 : 1, c.form ? c.a : c.a * smooth(c.p!), by);
    if (!still) stirClouds(dt, there, s.cA > 0.05);
    const layered = forms.deep; // (31 May: whatever is lower passes in front of the rolls)
    const all = layered ? sky().sort((a, b) => +forms.high(b) - +forms.high(a)) : sky();
    const light: QuietEnv = { W, H, s: plain, clouds: all, there: there as QuietEnv['there'], still, later: ((c: Cloud, h: number) => there(c, dayOf(skyAt(h)))) as unknown as QuietEnv['later'] };
    // 31 May: sunlight all day long (daylight.ts), through these very clouds
    const lit: DayEnv = { W, H, s: plain, clouds: all, there: there as DayEnv['there'], still, weather: weatherWant }, gift = isGiftDay(skyTime.now());
    if (gift && !dayLight) {
      dayLight = createDaylight(import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('seed')) : 0, opened);
      if (import.meta.env.DEV) Object.assign(window, { __light: dayLight.dev });
    }
    dayLight?.step(drift, lit, gift, away);
    light.lit = gift && !dayLight?.broken;
    light.air = weatherLight.shafts();
    opened = false;
    quiet.step(dt, light);
    // some mornings, one cloud and the first light (firstkiss.ts). Should it ever go wrong, the sky goes on without it
    const kiss = (f: () => void) => { try { f(); } catch { kissing = null; } };
    kiss(() => kissing?.step(light, { dt: import.meta.env.DEV && way.hold ? dt : drift, weather: weatherWant, palette, quick: still || away, rest }));
    if (import.meta.env.DEV) Object.assign(window, { __kissing: kissing?.dev, __light0: light });
    if (s.cA > 0.01) {
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, W, H);
      for (const c of all) {
        if (!still) {
          c.x += c.speed * drift / 1000;
          if (!c.form) goRound(c, still);
        }
        const a = there(c);
        if (a < 0.004) continue;
        if (layered && !forms.high(c)) { // a lower cloud hides what is behind it: their patterns never add up
          lctx.globalCompositeOperation = 'destination-out';
          lctx.globalAlpha = a * 0.85 * layered;
          drawCloud(c, false);
          lctx.globalCompositeOperation = 'source-over';
        }
        lctx.globalAlpha = a;
        drawCloud(c, false);
      }
      lctx.globalAlpha = 1;
      lctx.globalCompositeOperation = 'source-atop';
      const tint = lctx.createLinearGradient(0, 0, 0, H * 0.75);
      tint.addColorStop(0, css(s.cTop));
      tint.addColorStop(1, css(s.cBot));
      lctx.fillStyle = tint;
      lctx.fillRect(0, 0, W, H);
      // a thin blue-lavender shadow on the underside of each cloud (daylight), for a little depth
      // (each cloud's own shape, so overlapping clouds never show a box edge)
      if (s.shade > 0.01) {
        for (const c of all) {
          if (c.form?.under) continue; // (it has colours of its own)
          const a = there(c);
          if (a < 0.004) continue;
          lctx.globalAlpha = s.shade * a;
          drawCloud(c, true);
        }
        lctx.globalAlpha = 1;
      }
      forms.colour(lctx, s, there as (c: FormCloud) => number);
      // pale warm gold where the clouds face the low sun (first light and golden hour)
      if (s.rim > 0.01) {
        const { x: sx, y: sy } = sunAt(s.hour, W, H);
        const rg = lctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * 0.9);
        rg.addColorStop(0, `rgba(255,214,140,${s.rim.toFixed(3)})`);
        rg.addColorStop(0.55, `rgba(255,214,140,${(s.rim * 0.4).toFixed(3)})`);
        rg.addColorStop(1, 'rgba(255,214,140,0)');
        lctx.fillStyle = rg;
        lctx.fillRect(0, 0, W, H);
      }
      glow.clouds(lctx, { W, H }, all, there);
      quiet.over(lctx, light);
      kiss(() => kissing?.over(lctx, light));
      dayLight?.over(lctx, lit);
      // thin the clouds softly where the white smile sits (version B by day); a wide feather so no edge shows
      for (const k of [cloudClear, wordsClear]) {
        k.a += (k.target - k.a) * Math.min(1, dt / k.slow);
        if (k.a <= 0.005 || k.rx <= 0) continue;
        lctx.save();
        lctx.globalCompositeOperation = 'destination-out';
        lctx.translate(k.x, k.y);
        lctx.scale(k.rx / k.ry, 1);
        const cg = lctx.createRadialGradient(0, 0, 0, 0, 0, k.ry);
        const ease = (t: number) => 1 - t * t * (3 - 2 * t); // smooth all the way to nothing
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          cg.addColorStop(t, `rgba(0,0,0,${(k.a * (t < 0.3 ? 1 : ease((t - 0.3) / 0.7))).toFixed(3)})`);
        }
        lctx.fillStyle = cg;
        lctx.fillRect(-k.ry, -k.ry, k.ry * 2, k.ry * 2);
        lctx.restore();
      }
      quiet.under(ctx, light);
      kiss(() => kissing?.under(ctx));
      dayLight?.under(ctx, lit);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = s.cA;
      ctx.drawImage(layer, 0, 0);
      ctx.restore();
    } else if (!still) {
      for (const c of all) {
        c.x += c.speed * drift / 1000;
        if (!c.form) goRound(c, still);
      }
    }

    // keep each cloud's hidden sparkle on its cloud
    for (const c of clouds) {
      if (!c.wonder) continue;
      const seat = forms.seat(c.wonder, day < 0.5 || !!c.on);
      if (seat) { // its own cloud is away: it sits on one of the others, or waits outside until there is one
        const o = seat === 'away' ? null : seat.c, k = o ? kept(o.spark, room(o as Cloud)) : 0;
        c.wonder.style.transform = o && seat !== 'away' ? `translate(${(o.x + o.w * seat.at[0] + o.spark.x * k).toFixed(1)}px, ${(o.y + o.h * seat.at[1] + o.spark.y * k).toFixed(1)}px)` : 'translate(-200px, 0px)';
        continue;
      }
      const k = kept(c.spark, room(c));
      c.wonder.style.transform = `translate(${(c.x + c.w * 0.72 + c.spark.x * k).toFixed(1)}px, ${(c.y + c.h * 0.28 + c.spark.y * k).toFixed(1)}px)`;
    }

    skyDrawn.whole = !ctx.isContextLost?.();
    for (const cb of listeners) cb(s);
  }

  let last = performance.now();
  let raf = 0;
  let heldAt = 0; // (local preview only)
  const loop = (now: number) => {
    const dt = Math.min(100, now - last);
    last = now;
    raf = requestAnimationFrame(loop); // (first, so that one frame that breaks off isn't the last)
    if (import.meta.env.DEV) { heldAt = way.hold ? heldAt || now : 0; if (heldAt) now = heldAt; }
    frame(now, dt);
  };

  // local preview only: ?seed=7 draws the very same clouds each time, to compare one weather with another
  const seed = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('seed')) : 0;
  if (import.meta.env.DEV && seed) {
    const random = Math.random;
    let k = seed * 7919;
    Math.random = () => { // mulberry32
      k = (k + 0x6d2b79f5) | 0;
      let t = Math.imul(k ^ (k >>> 15), 1 | k);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    build();
    Math.random = random;
  } else build();
  if (import.meta.env.DEV) Object.assign(window, { __build: build });
  forms = createFormations(() => ({ W, H, dpr }), seed);
  quiet = createQuiet(seed);
  // local preview only: window.__frame(ms) draws one frame now, as if ms had passed (to measure without waiting)
  if (import.meta.env.DEV) (window as unknown as { __frame: (ms: number) => void }).__frame = (ms) => frame(performance.now(), ms);
  // local preview only: how much of the sky the clouds cover (0…1, the mean of their opacity), and each one's presence
  if (import.meta.env.DEV) (window as unknown as { __clouds: unknown }).__clouds = (cover = true) => {
    if (!cover) return { a: clouds.map((c) => c.a), x: clouds.map((c) => c.x) };
    const d = lctx.getImageData(0, 0, layer.width, Math.round(layer.height * 0.75)).data;
    let sum = 0, solid = 0;
    for (let i = 3; i < d.length; i += 4) { sum += d[i]; if (d[i] > 204) solid++; }
    return { cover: +(sum / (d.length / 4) / 255).toFixed(3), solid: +(solid / (d.length / 4)).toFixed(3), a: clouds.map((c) => +c.a.toFixed(2)), x: clouds.map((c) => Math.round(c.x)) };
  };
  // local preview only (never in the built site): window.__shoot() sends a shooting star now
  if (import.meta.env.DEV) (window as unknown as { __shoot: () => void }).__shoot = () => { nextShoot = 0; lastShoot = -Infinity; };
  // …and __wait() starts the waiting over (back from the faster waiting)
  if (import.meta.env.DEV) (window as unknown as { __wait: () => void }).__wait = () => { if (Number.isFinite(nextShoot)) nextShoot = performance.now() + quietFor(); };
  if (import.meta.env.DEV) (window as unknown as { __shootAt: unknown }).__shootAt = (x: number, y: number) => catchShoot(x, y, true);
  if (import.meta.env.DEV) (window as unknown as { __shoots: unknown }).__shoots = shoots;
  // local preview only: window.__night('12-24') pretends tonight is that evening (MM-DD); null = the real date
  if (import.meta.env.DEV) (window as unknown as { __night: unknown }).__night = forceEvening;
  // local preview only: window.__constellation('lyra' | 'scorpius') starts one now
  if (import.meta.env.DEV) (window as unknown as { __constellation: (id?: string) => void }).__constellation = (id) => constellations.startNow(id);
  if (import.meta.env.DEV) (window as unknown as { __constellations: unknown }).__constellations = constellations;
  if (import.meta.env.DEV) (window as unknown as { __cloudClear: unknown }).__cloudClear = cloudClear;
  // local preview only: window.__cloudTo(x, y) parks the biggest cloud with its middle at (x, y), to test what sits on it
  if (import.meta.env.DEV)
    (window as unknown as { __cloudTo: (x: number, y: number) => void }).__cloudTo = (x, y) => {
      const c = [...clouds].sort((p, q) => q.w * q.h - p.w * p.h)[0];
      if (!c) return;
      c.x = x - c.w / 2;
      c.y = y - c.h / 2;
      c.speed = 0;
    };
  if (import.meta.env.DEV) (window as unknown as { __breeze: unknown }).__breeze = { get list() { return clouds; }, room, kept, drawLive };
  mountBreeze(canvas);
  document.addEventListener('visibilitychange', () => { if (document.hidden) skyDrawn.whole = false; });
  canvas.addEventListener('contextlost', () => { skyDrawn.whole = false; });
  let resizeT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = window.setTimeout(() => {
      // phones resize the height when the address bar slides; keep the same clouds and stars then
      if (window.innerWidth === W && Math.abs(window.innerHeight - H) < 160) {
        H = window.innerHeight;
        skyDrawn.whole = false;
        canvas.height = Math.round(H * dpr);
        layer.height = canvas.height;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        build();
      }
    }, 150);
  });
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

export { css, mix };
export type { RGB };
