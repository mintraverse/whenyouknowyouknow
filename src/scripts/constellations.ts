/**
 * The Quiet Hours · round B — constellations in passing.
 *
 * Each group lives in its own place (a fixed spot in proportion to the screen), as faint stars among the others, on the
 * nights and at the hours it really stands over Chiang Mai (starhours.ts, Mintra + พี่เมฆ, 2026-12-31). Now and then one is
 * noticed, one at a time:
 *   a glimmer: its stars brighten softly and settle back; no lines
 *   a reveal: its stars brighten one by one, a very thin line walks from star to star, it stays a while, the line melts
 *   first, then the stars settle back
 * In between there is nothing, for as long as it happens to be. No rounds, no order, nothing owed.
 *
 * Shapes come from real star charts (RA/Dec, projected), keeping each group's proportions;
 * a whole group may be moved or rotated (never mirrored) to fit the page.
 * The time on the dial decides whether they may appear and how bright; the drawing itself runs
 * on real seconds of the page being visible (dt), so a paused tab never "catches up".
 */

import { isChristmasNight } from './nights';
import { moonSky, moonVeil } from './moonlight';
import { today } from './season';
import { isUp } from './starhours';

// its own dice: nothing else in the sky is thrown differently because of it
let dice = (() => { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch { return Date.now(); } })();
export const roll = () => {
  dice = (dice + 0x6d2b79f5) | 0;
  let x = Math.imul(dice ^ (dice >>> 15), 1 | dice);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const between = (a: number, b: number) => a + roll() * (b - a);

type StarDef = { id: string; ra: number; dec: number; mag: number; warm?: boolean; cool?: boolean; champagne?: boolean; mint?: boolean };
type Layout = { cx: number; cy: number; size: number; rot: number };
interface Group {
  id: string;
  stars: StarDef[];
  lines: [string, string][];
  /** a soft glow around the whole group instead of (or as well as) lines: the Pleiades */
  haze?: boolean;
  desktop: Layout;
  phone: Layout;
  /** drawn in its own unit box (x right, y down, −1…1) instead of from a star chart: the Christmas tree */
  unit?: boolean;
  /** only some nights (the tree), or every night but some (the Pleiades make room for it) */
  tonight?: () => boolean;
}

const h = (hh: number, mm: number) => (hh + mm / 60) * 15; // right ascension → degrees

// ───────── the groups (round B: Lyra and Scorpius first) ─────────
const LYRA: Group = {
  id: 'lyra',
  stars: [
    { id: 'vega', ra: h(18, 37), dec: 38.8, mag: 0.0 },
    { id: 'eps', ra: h(18, 44), dec: 39.6, mag: 4.7 },
    { id: 'zeta', ra: h(18, 45), dec: 37.6, mag: 4.3 },
    { id: 'delta', ra: h(18, 55), dec: 36.9, mag: 4.3 },
    { id: 'gamma', ra: h(18, 59), dec: 32.7, mag: 3.2 },
    { id: 'beta', ra: h(18, 50), dec: 33.4, mag: 3.5 },
  ],
  // Vega beside a small tilted parallelogram
  lines: [['vega', 'eps'], ['eps', 'zeta'], ['zeta', 'vega'], ['zeta', 'delta'], ['delta', 'gamma'], ['gamma', 'beta'], ['beta', 'zeta']],
  desktop: { cx: 0.79, cy: 0.2, size: 0.17, rot: 0 },
  phone: { cx: 0.74, cy: 0.15, size: 0.3, rot: 0 },
};

const SCORPIUS: Group = {
  id: 'scorpius',
  stars: [
    { id: 'beta', ra: h(16, 5), dec: -19.8, mag: 2.6 },
    { id: 'delta', ra: h(16, 0), dec: -22.6, mag: 2.3 },
    { id: 'pi', ra: h(15, 59), dec: -26.1, mag: 2.9 },
    { id: 'sigma', ra: h(16, 21), dec: -25.6, mag: 2.9 },
    { id: 'antares', ra: h(16, 29), dec: -26.4, mag: 1.0, warm: true },
    { id: 'tau', ra: h(16, 36), dec: -28.2, mag: 2.8 },
    { id: 'eps', ra: h(16, 50), dec: -34.3, mag: 2.3 },
    { id: 'mu', ra: h(16, 52), dec: -38.0, mag: 3.0 },
    { id: 'zeta', ra: h(16, 55), dec: -42.4, mag: 3.6 },
    { id: 'eta', ra: h(17, 12), dec: -43.2, mag: 3.3 },
    { id: 'theta', ra: h(17, 37), dec: -43.0, mag: 1.9 },
    { id: 'iota', ra: h(17, 48), dec: -40.1, mag: 3.0 },
    { id: 'kappa', ra: h(17, 42), dec: -39.0, mag: 2.4 },
    { id: 'lambda', ra: h(17, 34), dec: -37.1, mag: 1.6 },
    { id: 'upsilon', ra: h(17, 31), dec: -37.3, mag: 2.7 },
  ],
  // the head (claws), down the body past Antares, then the tail curling back to the sting
  lines: [
    ['beta', 'delta'], ['delta', 'pi'], ['delta', 'sigma'], ['sigma', 'antares'], ['antares', 'tau'],
    ['tau', 'eps'], ['eps', 'mu'], ['mu', 'zeta'], ['zeta', 'eta'], ['eta', 'theta'],
    ['theta', 'iota'], ['iota', 'kappa'], ['kappa', 'lambda'], ['lambda', 'upsilon'],
  ],
  // turned so the body hangs down the right side and the tail hooks at the bottom
  desktop: { cx: 0.71, cy: 0.7, size: 0.34, rot: -0.8 },
  // below the dial on phones (the dial's time label travels up and down the right edge)
  phone: { cx: 0.68, cy: 0.75, size: 0.42, rot: -0.8 },
};

const ORION: Group = {
  id: 'orion',
  stars: [
    { id: 'meissa', ra: h(5, 35.1), dec: 9.93, mag: 3.4 },
    { id: 'betelgeuse', ra: h(5, 55.2), dec: 7.41, mag: 0.5, warm: true },
    { id: 'bellatrix', ra: h(5, 25.1), dec: 6.35, mag: 1.6 },
    { id: 'alnitak', ra: h(5, 40.8), dec: -1.94, mag: 1.8 },
    { id: 'alnilam', ra: h(5, 36.2), dec: -1.2, mag: 1.7 },
    { id: 'mintaka', ra: h(5, 32.0), dec: -0.3, mag: 2.2 },
    { id: 'saiph', ra: h(5, 47.8), dec: -9.67, mag: 2.1 },
    { id: 'rigel', ra: h(5, 14.5), dec: -8.2, mag: 0.1, cool: true },
  ],
  // head, shoulders, the three-star belt in the middle, feet
  lines: [
    ['meissa', 'betelgeuse'], ['meissa', 'bellatrix'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'],
    ['alnitak', 'alnilam'], ['alnilam', 'mintaka'], ['alnitak', 'saiph'], ['mintaka', 'rigel'],
  ],
  desktop: { cx: 0.17, cy: 0.66, size: 0.3, rot: 0.12 },
  phone: { cx: 0.22, cy: 0.69, size: 0.36, rot: 0.12 },
};

const CASSIOPEIA: Group = {
  id: 'cassiopeia',
  stars: [
    { id: 'caph', ra: h(0, 9.2), dec: 59.15, mag: 2.3 },
    { id: 'schedar', ra: h(0, 40.5), dec: 56.54, mag: 2.2 },
    { id: 'gamma', ra: h(0, 56.7), dec: 60.72, mag: 2.4 },
    { id: 'ruchbah', ra: h(1, 25.8), dec: 60.24, mag: 2.7 },
    { id: 'segin', ra: h(1, 54.4), dec: 63.67, mag: 3.4 },
  ],
  // five points, a simple W
  lines: [['caph', 'schedar'], ['schedar', 'gamma'], ['gamma', 'ruchbah'], ['ruchbah', 'segin']],
  desktop: { cx: 0.2, cy: 0.22, size: 0.2, rot: Math.PI },
  phone: { cx: 0.3, cy: 0.16, size: 0.34, rot: Math.PI },
};

const PLEIADES: Group = {
  id: 'pleiades',
  stars: [
    { id: 'alcyone', ra: h(3, 47.48), dec: 24.1, mag: 2.9 },
    { id: 'atlas', ra: h(3, 49.16), dec: 24.05, mag: 3.6 },
    { id: 'electra', ra: h(3, 44.87), dec: 24.11, mag: 3.7 },
    { id: 'maia', ra: h(3, 45.83), dec: 24.37, mag: 3.9 },
    { id: 'merope', ra: h(3, 46.33), dec: 23.95, mag: 4.2 },
    { id: 'taygeta', ra: h(3, 45.21), dec: 24.47, mag: 4.3 },
    { id: 'celaeno', ra: h(3, 44.8), dec: 24.29, mag: 5.4 },
  ],
  // a small tight cluster: no lines, a soft blue glow gathers around it instead
  lines: [],
  haze: true,
  desktop: { cx: 0.6, cy: 0.15, size: 0.1, rot: 0 },
  phone: { cx: 0.5, cy: 0.27, size: 0.13, rot: 0 },
};

// Leo keeps Cassiopeia's corner while she's away: the sickle (the lion's head and mane), Regulus, and the long body to Denebola
const LEO: Group = {
  id: 'leo',
  stars: [
    { id: 'eps', ra: h(9, 45.85), dec: 23.77, mag: 3.0 },
    { id: 'mu', ra: h(9, 52.76), dec: 26.01, mag: 3.9 },
    { id: 'zeta', ra: h(10, 16.69), dec: 23.42, mag: 3.4 },
    { id: 'algieba', ra: h(10, 19.97), dec: 19.84, mag: 2.3, warm: true },
    { id: 'eta', ra: h(10, 7.33), dec: 16.76, mag: 3.5 },
    { id: 'regulus', ra: h(10, 8.37), dec: 11.97, mag: 1.4, cool: true },
    { id: 'theta', ra: h(11, 14.24), dec: 15.43, mag: 3.3 },
    { id: 'denebola', ra: h(11, 49.06), dec: 14.57, mag: 2.1 },
    { id: 'zosma', ra: h(11, 14.11), dec: 20.52, mag: 2.6 },
  ],
  lines: [
    ['eps', 'mu'], ['mu', 'zeta'], ['zeta', 'algieba'], ['algieba', 'eta'], ['eta', 'regulus'],
    ['regulus', 'theta'], ['theta', 'denebola'], ['denebola', 'zosma'], ['zosma', 'algieba'], ['zosma', 'theta'],
  ],
  desktop: { cx: 0.23, cy: 0.22, size: 0.28, rot: -0.2 },
  phone: { cx: 0.35, cy: 0.17, size: 0.42, rot: -0.2 },
};

// ───────── a little Christmas tree, only on the nights of 24 and 25 December ─────────
// not a real constellation: a few faint stars in tiers like a tree, a champagne star on top (tap it: page.ts).
// It joins the cycle like any other group and takes the Pleiades' quiet spot for those two nights.
const u = (id: string, x: number, y: number, mag = 3.9): StarDef => ({ id, ra: -x, dec: -y, mag });
const TREE: Group = {
  id: 'tree',
  unit: true,
  tonight: isChristmasNight,
  stars: [
    { ...u('top', 0, -1, 0.9), champagne: true },
    u('l1', -0.3, -0.45), u('l1i', -0.12, -0.45, 4.3), u('r1i', 0.12, -0.45, 4.3), u('r1', 0.3, -0.45),
    u('l2', -0.52, 0.08, 3.6), u('l2i', -0.24, 0.08, 4.3), u('r2i', 0.24, 0.08, 4.3), u('r2', 0.52, 0.08, 3.6),
    u('l3', -0.76, 0.62, 3.4), u('r3', 0.76, 0.62, 3.4),
    u('base', 0, 0.62, 4.6), u('trunk', 0, 0.9, 4.2),
    // a few small soft-mint stars tucked among the branches, like little lights (no lines to them)
    { ...u('m1', -0.06, -0.24, 3.8), mint: true },
    { ...u('m2', 0.2, 0.3, 3.8), mint: true },
    { ...u('m3', -0.34, 0.42, 3.9), mint: true },
  ],
  // the outline in tiers, from the top star round and back; a short trunk under the middle of the base
  lines: [
    ['top', 'l1'], ['l1', 'l1i'], ['l1i', 'l2'], ['l2', 'l2i'], ['l2i', 'l3'], ['l3', 'base'], ['base', 'r3'],
    ['r3', 'r2i'], ['r2i', 'r2'], ['r2', 'r1i'], ['r1i', 'r1'], ['r1', 'top'], ['base', 'trunk'],
  ],
  desktop: { cx: 0.6, cy: 0.16, size: 0.15, rot: 0 },
  phone: { cx: 0.5, cy: 0.215, size: 0.22, rot: 0 }, // clear of the words on a 320×568 phone too
};
PLEIADES.tonight = () => !isChristmasNight();

const GROUPS: Group[] = [ORION, SCORPIUS, PLEIADES, CASSIOPEIA, LYRA, LEO, TREE];

// ───────── geometry: project once, normalise to a unit box centred on 0 ─────────
interface Shape { pts: Map<string, { x: number; y: number; mag: number; warm: boolean; cool: boolean; champagne: boolean; mint: boolean }>; group: Group }
const showing = (s: Shape) => !s.group.tonight || s.group.tonight();
/** is it in the sky at this hour? (the little tree keeps its two nights) */
const inSeason = (g: Group, hour: number) => !!g.unit || isUp(g.stars, hour, today()?.on);
const shapes: Shape[] = GROUPS.map((g) => {
  if (g.unit) {
    // already in its own unit box
    const pts = new Map(g.stars.map((st) => [st.id, { x: -st.ra, y: -st.dec, mag: st.mag, warm: false, cool: false, champagne: !!st.champagne, mint: !!st.mint }]));
    return { pts, group: g };
  }
  const ra0 = g.stars.reduce((s, st) => s + st.ra, 0) / g.stars.length;
  const dec0 = g.stars.reduce((s, st) => s + st.dec, 0) / g.stars.length;
  const cosd = Math.cos((dec0 * Math.PI) / 180);
  const raw = g.stars.map((st) => ({ ...st, x: -(st.ra - ra0) * cosd, y: -(st.dec - dec0) })); // east is left on the sky
  const ext = Math.max(...raw.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const pts = new Map(raw.map((p) => [p.id, { x: p.x / ext, y: p.y / ext, mag: p.mag, warm: !!p.warm, cool: !!p.cool, champagne: false, mint: false }]));
  return { pts, group: g };
});

/** how a group sits on this screen: a function from its unit shape to page pixels */
function placer(shape: Shape, W: number, H: number) {
  const L = W < 560 ? shape.group.phone : shape.group.desktop;
  const S = (L.size * Math.min(W, H)) / 2;
  const cos = Math.cos(L.rot), sin = Math.sin(L.rot);
  return {
    S,
    place: (p: { x: number; y: number }) => ({
      x: W * L.cx + (p.x * cos - p.y * sin) * S,
      y: H * L.cy + (p.x * sin + p.y * cos) * S,
    }),
  };
}

/** where one star of a group is drawn on a W×H screen (round C: the Vega button sits exactly on it) */
export function starAt(groupId: string, starId: string, W: number, H: number) {
  const shape = shapes.find((x) => x.group.id === groupId)!;
  return placer(shape, W, H).place(shape.pts.get(starId)!);
}

/** the minutes of Lyra's little secret: 23:59 and 00:00 (two minutes, findable from both ends of the dial) */
export const isSecretMinute = (m: number) => m >= 1439 || m < 1;

// ───────── timing (brief §05) ─────────
const NOTICE = 3000; // stars brighten, one after another
const DRAW = 4000; // the line walks from star to star
const SETTLE_OUT = 5000; // lines melt first, then the stars settle back
const TRAIL_BOOST = 0.7; // how much brighter the line is where the light has just passed
const TRAIL_MS = 1500; // …and how long it takes to settle to its normal level
const HOLD: [number, number] = [10000, 12000]; // together
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const easeIO = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// a glimmer, and the time between things
const REST: [number, number] = [40000, 100000]; // nothing at all
const QUIET = 0.12; // …and now and then the moment passes, and the sky rests once more
const GLIMMER: [number, number] = [6000, 12000];
const SOFT: [number, number] = [0.65, 0.85]; // of what the stars gain when their lines come
const AGAIN: [number, number] = [240000, 480000]; // before the same group may show its lines again
const APART = 120000; // between two groups' lines, at the very least
// a group comes and goes with its season
const COME = 40000; // while the night passes by itself
const MOVED = 2400; // when the sun was moved

/** may groups appear at this minute of the day, and how strongly? from 20:30, fading after 03:00, gone by 03:30 */
export function constellationWindow(m: number): number {
  if (m >= 20.5 * 60) return easeIO((m - 20.5 * 60) / 45); // 20:30 → 21:15
  if (m < 3 * 60) return 1;
  if (m < 3.5 * 60) return 1 - easeIO((m - 180) / 30); // 03:00 → 03:30
  return 0;
}

export interface Constellations {
  /** minute: of the painted sky, for how dark it is; hour: on the clock, for who is up */
  draw(ctx: CanvasRenderingContext2D, W: number, H: number, minute: number, dt: number, still: boolean, hour: number): void;
  /** how much of a group is there, by its season alone (0…1): Vega's place to tap goes by it */
  level(id: string): number;
  /** true while a line is being drawn (the sky can hold the next shooting star back a little) */
  readonly drawing: boolean;
  /** the group being noticed right now, if any */
  readonly current: string | null;
  /** while the page asks its smile question: start nothing new, and let a shown group step back */
  hold(on: boolean): void;
  /** begin a group's reveal right away, if it's up (handy for previewing) */
  startNow(id?: string): void;
  /**
   * the page says whether we are in Lyra's two minutes (only once the dial is let go / the time is still).
   * Entering: Lyra comes next, once; a group already shown settles back softly first.
   * Only while she's really up there; on other nights nothing happens.
   * Leaving: anything still queued is dropped (dragging past midnight quickly leaves nothing behind).
   */
  midnight(on: boolean): void;
}

export function createConstellations(): Constellations {
  let t = 0; // page-visible milliseconds
  const FIRST = 11000; // the first one waits until the greeting and the first lines are up
  let next = FIRST;
  let queued: Shape | null = null; // Lyra, at midnight
  let midOn = false;
  const lyra = shapes.find((x) => x.group.id === 'lyra')!;
  let cur: { shape: Shape; start: number; hold: number; glimmer?: { ms: number; k: number; cut?: number } } | null = null;

  // ── the seasons ──
  const pres = new Map<Shape, number>(); // 0…1, a straight ramp; eased where it's used
  let was = -1, quickTill = 0, checkAt = -1, wanted = new Set<Shape>();
  const cass = shapes.find((x) => x.group === CASSIOPEIA)!, leo = shapes.find((x) => x.group === LEO)!, tree = shapes.find((x) => x.group === TREE)!;
  const there = (s: Shape) => easeIO(pres.get(s) ?? 0);
  const ready = (s: Shape) => showing(s) && wanted.has(s) && (pres.get(s) ?? 0) > 0.6;
  function seasons(hour: number, dt: number) {
    const first = was < 0;
    const step = Math.abs(((hour - was + 36) % 24) - 12); // hours, the short way round
    if (!first && step > 0.01) quickTill = t + MOVED + 200;
    if (first || step > 0 || t > checkAt) {
      wanted = new Set(shapes.filter((s) => inSeason(s.group, hour)));
      checkAt = t + 1000;
    }
    was = hour;
    const quick = t < quickTill;
    for (const s of shapes) {
      let on = wanted.has(s) && showing(s);
      // one corner, one at a time: Leo waits until Cassiopeia has gone, and (when the dial goes back) she waits for him
      if (s === leo && ((pres.get(cass) ?? 0) > 0 || wanted.has(cass))) on = false;
      if (s === cass && (pres.get(leo) ?? 0) > 0) on = false;
      // nobody leaves in the middle of being seen (unless the hour was changed)
      if (!on && !quick && cur?.shape === s && showing(s)) on = true;
      const p = pres.get(s) ?? 0;
      pres.set(s, first ? +on : clamp01(p + ((on ? 1 : -1) * dt) / (quick ? MOVED : COME)));
    }
  }

  // ── glimmers and reveals ──
  const again = new Map<Shape, number>(); // when a group may show its lines again
  let lastLines = -Infinity, lines = 0, lastSeen: Shape | null = null, resting = false;
  let treeFirst = true; // on its two nights the little tree is the first to show its lines; after that, like anyone else
  const oneOf = (from: Shape[], weight: (s: Shape) => number) => {
    let x = roll() * from.reduce((n, s) => n + weight(s), 0);
    return from.find((s) => (x -= weight(s)) < 0) ?? from[from.length - 1];
  };
  const begin = (shape: Shape, what: 'glimmer' | 'reveal') => {
    const ms = between(...GLIMMER), k = between(...SOFT);
    cur = what === 'glimmer' ? { shape, start: t, hold: 0, glimmer: { ms, k } } : { shape, start: t, hold: between(...HOLD) };
    if (what === 'reveal') { lines++; if (shape === tree) treeFirst = false; }
    lastSeen = shape;
  };
  /** its lines were seen: not again for a while, nor anyone else's at once */
  const seen = (shape: Shape) => {
    again.set(shape, t + between(...AGAIN));
    lastLines = t;
  };
  /** what happens now, if anything */
  const something = () => {
    const here = shapes.filter(ready);
    if (!here.length) return;
    if (!lines) return begin(treeFirst && ready(tree) ? tree : oneOf(here, () => 1), 'reveal'); // the first one of the visit, as ever
    if (roll() < QUIET) { next = t + between(...REST); return; }
    const since = t - lastLines;
    const may = here.filter((s) => t >= (again.get(s) ?? 0));
    // the longer the sky has gone without lines, the likelier; never certain
    if (may.length && since >= APART && roll() < Math.min(0.75, 0.3 + (0.45 * (since - APART)) / 180000)) {
      begin(treeFirst && may.includes(tree) ? tree : oneOf(may, (s) => (60 + (t - (again.get(s) ?? 0)) / 1000) ** 2), 'reveal'); // whoever has waited longest is likeliest
    } else begin(oneOf(here, (s) => (s === lastSeen ? 0.25 : 1)), 'glimmer');
  };
  let held = false;
  let heldK = 0; // eased 0..1

  /** dimmer near the words, the tag, the dial and the smile (brief: lines fade near text) */
  const nearText = (x: number, y: number, W: number, H: number) => {
    const small = W < 560;
    const cx = small ? W * 0.42 : W * 0.5, cy = H * 0.44;
    const rx = small ? W * 0.5 : Math.min(W * 0.34, 440), ry = H * 0.17;
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    const dSmile = Math.hypot((x - W * 0.5) / 120, (y - H * 0.88) / (H * 0.1));
    return Math.min(clamp01(d - 0.6) / 0.6, clamp01(dSmile - 0.6) / 0.6) * 0.85 + 0.15;
  };

  return {
    get current() {
      return cur ? cur.shape.group.id : null;
    },
    get drawing() {
      if (!cur || cur.glimmer) return false; // (a glimmer holds nothing back)
      const e = t - cur.start;
      return e > NOTICE * 0.6 && e < NOTICE + DRAW;
    },
    hold(on: boolean) {
      held = on;
    },
    level: (id) => there(shapes.find((x) => x.group.id === id)!),
    midnight(on: boolean) {
      on &&= ready(lyra); // only when she's really up there
      if (on === midOn) return;
      midOn = on;
      if (!on) {
        queued = null;
        return;
      }
      if (cur?.shape === lyra && !cur.glimmer) return; // she's already here
      queued = lyra;
      if (cur) {
        // let the group that's up settle back now (lines melt, then stars), then hand over
        const e = t - cur.start;
        if (cur.glimmer) cur.glimmer.cut ??= t;
        else cur.hold = Math.min(cur.hold, e - NOTICE - DRAW);
      } else {
        next = Math.max(Math.min(next, t + 1500), FIRST);
      }
    },
    startNow(id?: string) {
      const s = shapes.find((x) => ready(x) && (!id || x.group.id === id));
      if (s) begin(s, 'reveal');
    },
    draw(ctx, W, H, minute, dt, still, hour) {
      t += dt;
      seasons(hour, dt);
      heldK += ((held ? 1 : 0) - heldK) * Math.min(1, dt / 600);
      // the moon's words: the lines behind them step back over ~1.2 s, and come back over ~2 s once the words go
      const tk = moonSky.text.on ? 1 : 0;
      moonSky.textK += (tk - moonSky.textK) * Math.min(1, dt / (tk ? 400 : 700));
      const win = constellationWindow(minute);

      if (win <= 0.01) treeFirst = true;
      // nobody up, or no night: the waiting starts over when there is (never something at once, on the dot)
      if (lines && (win <= 0.2 || !shapes.some(ready))) resting = true;
      else if (resting) { resting = false; next = Math.max(next, t + between(8000, REST[1])); }
      // when it's time (never while the page is asking its question): Lyra's midnight turn, or whatever comes
      if (!cur && win > 0.2 && t >= next && !held) {
        const her = queued;
        queued = null;
        if (her) { if (ready(her)) begin(her, 'reveal'); } else something();
      }
      // dragged out of the night, or out of its season: just let it go
      if (cur && (win <= 0.01 || (pres.get(cur.shape) ?? 0) <= 0)) {
        if (!cur.glimmer) seen(cur.shape);
        cur = null;
        next = t + between(8000, 40000);
      }
      if (queued && !ready(queued)) queued = null;

      for (const shape of shapes) {
        if (!showing(shape) && !(cur && cur.shape === shape)) continue; // not tonight
        const here = there(shape);
        if (here <= 0) continue; // not in this sky, not at this hour
        const { S, place } = placer(shape, W, H);

        // where this group is in its cycle (0 when it isn't the one being noticed)
        const active = cur && cur.shape === shape;
        const e = active ? t - cur!.start : -1;
        const glim = active ? cur!.glimmer : undefined;
        const out = active && !glim ? e - NOTICE - DRAW - cur!.hold : -1; // ms into the settling back
        const cut = glim?.cut ? 1 - easeIO((t - glim.cut) / 1800) : 1;
        if (glim && (e >= glim.ms || cut <= 0)) {
          cur = null;
          next = t + (queued ? 1500 : between(...REST));
        }
        if (active && out >= SETTLE_OUT) {
          cur = null;
          next = t + (queued ? 1500 : between(...REST)); // Lyra's midnight turn comes soon after the hand-over
          seen(shape);
        }

        // the stars: always faintly there at night; brighter while noticed
        const ids = [...shape.pts.keys()];
        ids.forEach((id, i) => {
          const p = shape.pts.get(id)!;
          const { x, y } = place(p);
          let bright = clamp01((4.8 - p.mag) / 4.8); // 0 faint … 1 brightest
          if (shape.group.haze) bright = 0.28 + bright * 0.72; // the cluster reads together, so lift its faint members a little
          let lift = 0;
          if (glim) {
            // a glimmer: up, a breath, and slowly back; no lines, no twinkle, no glow of its own
            const late = (i / ids.length) * 0.1 * glim.ms;
            lift = glim.k * easeIO((e - late) / (0.42 * glim.ms)) * (1 - easeIO((e - late - 0.46 * glim.ms) / (0.44 * glim.ms))) * cut * (1 - 0.55 * heldK);
          } else if (active && e >= 0) {
            const stagger = (i / ids.length) * NOTICE * 0.7;
            lift = easeIO((e - stagger) / (NOTICE * 0.45));
            if (out > 0) lift *= 1 - easeIO((out - SETTLE_OUT * 0.4) / (SETTLE_OUT * 0.6)); // stars settle after the lines
            if (!still && out <= 0 && e > NOTICE) lift *= 0.9 + 0.1 * Math.sin((t / 1000) * (1.3 + i * 0.17) + i); // a gentle twinkle
            lift *= 1 - 0.55 * heldK;
          }
          const base = (0.22 + 0.35 * bright) * win;
          // in the moonlight a star fades with its distance from the moon (never quite out: 15% stays)
          const veil = moonVeil(x, y);
          const a = Math.min(1, base + lift * (0.4 + 0.25 * bright) * win) * (0.6 + 0.4 * nearText(x, y, W, H)) * (0.15 + 0.85 * veil) * here;
          if (a < 0.01) return;
          const r = 0.5 + 1.1 * bright + lift * 0.35;
          const col = p.champagne ? '255,230,181' : p.mint ? '168,233,224' : p.warm ? '255,206,170' : p.cool ? '226,234,255' : '246,242,232';
          if (lift > 0.05) {
            const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
            glow.addColorStop(0, `rgba(${col},${(a * 0.35 * lift).toFixed(3)})`);
            glow.addColorStop(1, `rgba(${col},0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, r * 5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = `rgba(${col},${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        });

        // the Pleiades: a soft blue glow gathers while the others would be drawing their lines
        if (active && !glim && shape.group.haze && e > NOTICE * 0.6) {
          let ha = 0.075 * here * win * (1 - 0.6 * heldK) * easeIO((e - NOTICE * 0.6) / DRAW);
          if (out > 0) ha *= 1 - easeIO(out / (SETTLE_OUT * 0.6));
          if (ha > 0.003) {
            const c = place({ x: 0, y: 0 });
            const R = S * 1.9;
            const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R);
            g.addColorStop(0, `rgba(170,192,255,${ha.toFixed(3)})`);
            g.addColorStop(0.45, `rgba(150,176,250,${(ha * 0.45).toFixed(3)})`);
            g.addColorStop(1, 'rgba(150,176,250,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // the line, walking from star to star (or just fading in, with reduced motion)
        if (active && !glim && e > NOTICE * 0.6) {
          const segs = shape.group.lines;
          const prog = clamp01((e - NOTICE * 0.6) / DRAW) * segs.length; // how many segments are drawn
          let lineA = 0.256 * here * win * (1 - 0.6 * heldK); // −20% from round B (0.32)
          if (out > 0) lineA *= 1 - easeIO(out / (SETTLE_OUT * 0.5)); // lines melt first
          if (still) lineA *= easeIO((e - NOTICE * 0.6) / DRAW);
          if (lineA > 0.005) {
            ctx.lineWidth = 0.55; // CSS px (the canvas is already scaled by dpr)
            ctx.lineCap = 'round';
            const segMs = DRAW / segs.length;
            // light travelling: each point of the line is brightest the moment the light passes it,
            // then settles to the normal level over 1.5 s, leaving a thin trace behind
            const glowAt = (k: number, u: number) => {
              if (still) return 1;
              const age = e - (NOTICE * 0.6 + (k + u) * segMs);
              return 1 + TRAIL_BOOST * (1 - easeIO(age / TRAIL_MS));
            };
            segs.forEach(([a, b], k) => {
              const f = still ? 1 : clamp01(prog - k);
              if (f <= 0) return;
              const A = place(shape.pts.get(a)!), B = place(shape.pts.get(b)!);
              const ex = A.x + (B.x - A.x) * f, ey = A.y + (B.y - A.y) * f;
              const g = ctx.createLinearGradient(A.x, A.y, ex, ey);
              // many stops: the line melts into the moonlight point by point, not all at once
              const STOPS = moonSky.a > 0.001 ? 16 : 4;
              for (let j = 0; j <= STOPS; j++) {
                const v = j / STOPS; // along the drawn part
                const px = A.x + (ex - A.x) * v, py = A.y + (ey - A.y) * v;
                const al = lineA * nearText(px, py, W, H) * glowAt(k, v * f) * moonVeil(px, py);
                g.addColorStop(v, `rgba(226,230,250,${Math.min(1, al).toFixed(3)})`);
              }
              ctx.strokeStyle = g;
              ctx.beginPath();
              ctx.moveTo(A.x, A.y);
              ctx.lineTo(ex, ey);
              ctx.stroke();
            });
          }
        }
      }
    },
  };
}
