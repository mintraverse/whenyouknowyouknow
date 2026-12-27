/**
 * A sky that remembers: everyday clouds (Mintra, 2026-12-26).
 *
 * The other systems keep their jobs: the palette colours the sky, the hour lights it, the weather says how MANY clouds
 * there are. This only says what they are LIKE. Each kind is one entry in KINDS: how many, how big, how fast, and one
 * function that draws a cloud of it. A new kind (lenticular, mammatus) is a new entry, and nothing else changes.
 *
 * Everything is drawn the way our clouds always were: many small see-through blobs, white, tinted by the sky afterwards.
 * What a kind may add is two soft maps of itself, its undersides and its tops, for the sky's own colours to land on.
 *
 * The sky comes first, clouds happen to pass by: most groups are seen in part, far off, or as a few scraps, and
 * some are not there at all for a while. The kind of the hour is what you MAY find up there, not something on show.
 *
 * Which kind the hour may bring is up to timeline.ts. Nothing is ever swapped: a group stays what it is for as long as it
 * is in the sky, and only when it has drifted out does it look whether its kind is still wanted. If so it comes back as
 * another one; if not it stays away, and a group of the next kind sets out from the edge. Our own usual clouds
 * (cumulus) take their turns by the same rule.
 */
import { drift, PAD, kept, type Drift } from './breeze';
import type { CloudWeather, RGB, SkyState } from './sky';
import { boxOf, lay as layDown, NONE, reachOf, roomFor, sheetFor, type Room } from './sheet';
import { isGiftDay } from './nights';
import { shareNow as shareOfUsual, skyTime, type Kind as Usual } from './timeline';
import { drawRolls, lean, type Living } from './undulatus';
/** the five of the timeline, and the rolls of 31 May (undulatus.ts), which have a day instead of hours */
type Kind = Usual | 'undulatus';
/** 31 May: how many of the usual ones are left (× the usual number) while the rolls have the sky. They come in their own
 *  hours as ever, only fewer: those of the same height and a pattern of their own step back the most, the low ones only
 *  make a little room */
const GIVE: Record<Usual, number> = { altocumulus: 0.36, cirrocumulus: 0.4, stratocumulus: 0.62, cirrus: 0.66, cumulus: 0.72 };
/** …and how many rolls there may be */
const ROLLS: Record<CloudWeather, number> = { clear: 2, partly: 2, cloudy: 3, rain: 2 };
/** the same height as the rolls: one wind for all of them, so they never slide over each other */
const level = (k: Kind) => k === 'undulatus' || k === 'altocumulus' || k === 'cirrocumulus';

/** a cloud's own part in the timeline (cumulus is our own sky as it always was: it needs only this from here) */
export interface Turn {
  /** it may be in the sky; how much it's there (0…1); how long that takes to come (above 0) or go (below), in ms */
  on?: boolean; p?: number; pace?: number;
  /** its place in the line: it's there while its kind has more of the sky than this */
  th?: number;
}
export interface PuffLike extends Drift { px: number; py: number; r: number; a: number; sx: number; bite: boolean; calm: number; light: number }
type Sheet = HTMLCanvasElement;
export interface FormCloud extends Turn {
  sprite: Sheet; shadow: Sheet; x: number; y: number; w: number; h: number; speed: number; wonder?: HTMLElement;
  a: number; from: number; to: number; puffs: PuffLike[]; spark: Drift; stirred: boolean; awake?: boolean;
  live?: { c: Sheet; shade: Sheet };
  form: {
    kind: Kind; rank: number; ph: number; base: number; role: Role;
    /** the cloud it will be when it comes back, drawn little by little before it's needed */
    next?: Job;
    under?: Sheet; top?: Sheet; shade?: Sheet; ink: string[];
    /** at rest a cloud is one picture; while a breeze moves it, it's these softly overlapping pieces of it */
    pieces?: Sheet[];
    /** how thick it is, small, for the Quiet Moment; and how well each light suits it (0 = never) */
    map?: Sheet; living?: Living; suit: { rays: number; lining: number };
  };
}
/** full = the whole of it; far = small and faint; scrap = what's left of one */
type Role = 'full' | 'far' | 'scrap';
/** a cloud being drawn: its size and place, and the drawing itself, a few strokes at a time */
interface Job { w: number; h: number; y: number; speed: number; base: number; role: Role; gap: number; draw: Generator<void, Drawn>; queued?: boolean; done?: Drawn }
/** what the sky lends */
export interface Lent { W: number; H: number; dpr: number }

// ───────── small tools ─────────
type Dice = () => number;
const dice = (seed: number): Dice => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** smooth unevenness, about -1…1, one hill or hollow per unit */
function terrain(r: Dice) {
  const g = Float32Array.from({ length: 1024 }, () => r() * 2 - 1), k = Math.floor(r() * 1024);
  const at = (i: number, j: number) => g[(Math.imul(i, 57) + Math.imul(j, 131) + k) & 1023];
  const one = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = ramp(x - i, 0, 1), v = ramp(y - j, 0, 1);
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  return (x: number, y: number) => (one(x, y) + 0.5 * one(x * 2.1 + 7, y * 2.1 + 3)) / 1.1;
}
let stamp: Sheet | null = null; // the usual soft blob, drawn once
const blob = () => {
  if (stamp) return stamp;
  stamp = document.createElement('canvas');
  stamp.width = stamp.height = 128;
  const g = stamp.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return stamp;
};
interface Pen { c: Sheet; g: CanvasRenderingContext2D; put: (x: number, y: number, r: number, a: number, sx?: number, turn?: number) => void; erase: (on: boolean) => void }
function pen(w: number, h: number, k: number, map?: Sheet, room: Room = NONE): Pen {
  const c = sheetFor(Math.ceil(w * k), Math.ceil(h * k), room);
  const g = c.getContext('2d')!, b = blob();
  const small = map?.getContext('2d', { willReadFrequently: true }), of = map && boxOf(map), mk = of ? of.w / w : 0; // (the same strokes again, small)
  return {
    c, g,
    erase: (on) => { g.globalCompositeOperation = on ? 'destination-out' : 'source-over'; if (small) small.globalCompositeOperation = g.globalCompositeOperation; },
    put(x, y, r, a, sx = 1, turn = 0) {
      if (a <= 0.004 || r <= 0) return;
      const co = Math.cos(turn) * k, si = Math.sin(turn) * k;
      g.setTransform(co * sx, si * sx, -si, co, x * k + room.l, y * k + room.t);
      g.globalAlpha = Math.min(1, a);
      g.drawImage(b, -r, -r, r * 2, r * 2);
      if (!small) return;
      small.setTransform((co / k) * sx * mk, (si / k) * sx * mk, (-si / k) * mk, (co / k) * mk, x * mk + of!.room.l, y * mk + of!.room.t);
      small.globalAlpha = g.globalAlpha;
      small.drawImage(b, -r, -r, r * 2, r * 2);
    },
  };
}
/** parts of a cloud that have already gone back into the sky: a few wide, soft absences */
function melt(p: Pen, r: Dice, w: number, h: number, n: number, much: number, wide: number) {
  p.erase(true);
  for (let i = 0; i < n; i++) {
    const side = r() < 0.5 ? r() * 0.35 : 1 - r() * 0.35, x = (r() < 0.65 ? side : r()) * w, y = r() * h, R = h * (0.16 + r() * 0.22);
    for (let j = 0; j < 4; j++) p.put(x + (r() - 0.5) * R * wide, y + (r() - 0.5) * R, R * (0.6 + r() * 0.6), much * (0.5 + r() * 0.5), wide * (0.7 + r() * 0.6), (r() - 0.5) * 0.5);
  }
  p.erase(false);
}
const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

// ───────── how each kind is drawn ─────────
interface Drawn { living?: Living; sprite: Sheet; under?: Sheet; top?: Sheet; shade?: Sheet; map?: Sheet }
/** s = the sky's scale (a phone's clouds are smaller), k = pixels per px */
type Draw = (r: Dice, w: number, h: number, s: number, k: number, role: Role, parted?: boolean) => Generator<void, Drawn>;

/** feather clouds: tufts of silk, each a fan of fine threads that sweep, spread, and come apart at the ends */
const cirrus: Draw = function* (r, w, h, s, k, role) {
  const p = pen(w, h, k), b = (a: number, c: number) => a + r() * (c - a), hill = terrain(r);
  const inside = (x: number, y: number) => ramp(x, 0, w * 0.12) * ramp(w - x, 0, w * 0.12) * ramp(y, 0, h * 0.16) * ramp(h - y, 0, h * 0.16);
  const way = b(-0.14, 0.14), bend = (r() < 0.5 ? -1 : 1) * b(0.45, 0.95); // one wind up there: every tuft of a cloud goes much the same way
  const tufts = role === 'full' ? 2 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
  for (let t = 0; t < tufts; t++) {
    const x0 = w * lerp(0.03, 0.5, (t + r() * 0.9) / tufts), y0 = h * (0.5 - bend * 0.24 + b(-0.22, 0.22));
    const L = w * b(0.36, 0.6), n = Math.round((role === 'full' ? 1 : 0.6) * (26 + r() * 20)), fan = b(0.2, 0.46), turn = way + b(-0.1, 0.1), curl = bend * b(0.75, 1.25);
    const strong = t ? b(0.45, 0.85) : 1, thick = h * b(0.1, 0.17);
    const path = (u: number, o: number, own = 0) => { // where a thread at o (-0.5…0.5) of the fan has got to
      const a = turn + own + curl * u * u + o * fan * (0.3 + u * 1.6);
      const m = turn + own + (curl * u * u) / 3 + o * fan * (0.3 + u * 0.8);
      return { x: x0 + Math.cos(m) * L * u, y: y0 + Math.sin(m) * L * u + o * thick, a };
    };
    // the milk they lie in
    for (let i = 0; i < 90; i++) {
      const u = r(), o = (r() + r() + r()) / 3 - 0.5, q = path(u, o * 1.5);
      p.put(q.x, q.y, h * b(0.02, 0.055) * (0.8 + u), b(0.05, 0.13) * strong * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.6)), 1.2) * inside(q.x, q.y), b(3, 6), q.a);
    }
    for (let j = 0; j < n; j++) {
      const o = clamp((j + r()) / n - 0.5 + b(-0.06, 0.06), -0.6, 0.6); // its place in the fan
      const from = Math.max(0, b(-0.15, 0.35)), to = b(0.5, 1.08), fine = (r() < 0.25 ? b(2, 3.6) : b(0.8, 1.7)) * Math.max(0.8, s);
      const light = b(0.3, 1) * strong * (1 - Math.abs(o) * 1.1), own = b(-0.05, 0.05), wave = b(0, 6.28), sway = b(0.4, 1.6) * s;
      const steps = Math.ceil((L * to) / (8 * s));
      for (let i = 0; i < steps; i++) {
        const u = (i / steps) * to;
        if (u < from) continue;
        const q = path(u, o, own), v = (u - from) / (to - from), along = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.6)), 1.4);
        const gap = clamp(0.5 + 1.05 * hill(u * 4 + j * 0.11, j * 0.3 + t * 9)); // a thread isn't there all along
        p.put(q.x, q.y + Math.sin(u * 7 + wave) * sway * (1 + u * 2), fine * (1.4 + u * 2.4), 0.2 * light * along * gap * inside(q.x, q.y), (7.5 * s) / fine, q.a);
      }
      if (j % 3 === 2) yield;
    }
  }
  melt(p, r, w, h, role === 'scrap' ? 6 : 4, 0.5, 2.2);
  return { sprite: p.c };
};

/** an uneven patch: 1 in its heart, 0 outside, with bays and stray islands */
const patch = (r: Dice, w: number, h: number, rough: number, soft = 0.75) => {
  const hill = terrain(r), lean = (r() - 0.5) * 0.7, sx = w / 3.6, sy = h / 2.6;
  return (x: number, y: number) => {
    const u = (x / w - 0.5) * 2, v = (y / h - 0.5) * 2;
    const out = u * u + (v - lean * u) ** 2, n = hill(x / sx, y / sy); // the unevenness dies away towards the outside, so no side is ever cut straight
    return ramp(1.05 - 1.3 * out + rough * n * (1.15 - 0.75 * Math.min(1, out)), 0.02, soft)
      * ramp(1 - Math.sqrt(u * u * 0.9 + v * v * 0.9 + 0.35 * u * u * v * v) + 0.14 * hill(x / sx * 1.7 + 30, y / sy * 1.7), 0.02, 0.34)
      * ramp(1 - Math.abs(u), 0.02, 0.14) * ramp(1 - Math.abs(v), 0.06, 0.24);
  };
};
/** places in loose rows, like ripples: rows a (px) apart, places b apart along them, leaning and wandering */
function ripples(r: Dice, w: number, h: number, a: number, b: number, turn: number, loose: number, each: (x: number, y: number, turn: number) => void) {
  const hx = terrain(r), hy = terrain(r), R = Math.hypot(w, h) / 2, co = Math.cos(turn), si = Math.sin(turn), far = a * 7;
  for (let i = Math.floor(-R / a); i <= R / a; i++) for (let j = Math.floor(-R / b); j <= R / b; j++) {
    const u = (i + (r() - 0.5) * loose) * a, v = (j + (i & 1 ? 0.5 : 0) + (r() - 0.5) * loose * 1.3) * b;
    const x0 = w / 2 + u * co - v * si, y0 = h / 2 + (u * si + v * co) * 0.8; // seen from below: a little flattened
    const x = x0 + hx(x0 / far, y0 / far) * a * 2, y = y0 + hy(x0 / far, y0 / far) * a * 1.7;
    if (x > 0 && x < w && y > 0 && y < h) each(x, y, turn + Math.PI / 2);
  }
}

// ───────── cirrocumulus ─────────
// Looked at first: the WMO International Cloud Atlas, Cc stratiformis and Cc undulatus. What they have in common: the grains
// lie IN a thin veil and melt into it here and there; ripples come in short runs, a few at a time, each run with a spacing of
// its own; and the whole is drawn out by the wind, with no outline anywhere.

/** where there is cloud, 0…1: a few long wisps lying roughly along the wind, bent and worn, never one round patch */
function wisps(r: Dice, w: number, h: number, role: Role) {
  const b = (a: number, c: number) => a + r() * (c - a), lean = b(-0.34, 0.34), n = role === 'full' ? 4 + Math.floor(r() * 3) : 2 + Math.floor(r() * 2);
  const all = Array.from({ length: n }, (_, i) => {
    const turn = lean + b(-0.3, 0.3), t = (i + b(0.1, 0.9)) / n;
    return { x: w * lerp(0.2, 0.8, t), y: h * (0.5 + (t - 0.5) * Math.tan(lean) * 1.1 + b(-0.2, 0.2)), co: Math.cos(turn), si: Math.sin(turn), L: w * b(0.1, 0.225), T: h * b(0.06, 0.165), a: b(0.5, 1) };
  });
  const bx = terrain(r), by = terrain(r), worn = terrain(r), torn = terrain(r), far = h * 0.42;
  const at = (x0: number, y0: number) => {
    const x = x0 + bx(x0 / far, y0 / far) * h * 0.17, y = y0 + by(x0 / far, y0 / far) * h * 0.15;
    let sky = 1;
    for (const q of all) {
      const dx = x - q.x, dy = y - q.y, u = (dx * q.co + dy * q.si) / q.L, v = (dy * q.co - dx * q.si) / q.T;
      sky *= 1 - q.a * Math.exp(-u * u - v * v);
    }
    const here = (1 - sky) * clamp(0.72 + 0.62 * worn(x0 / (h * 0.3), y0 / (h * 0.22)) + 0.3 * torn(x0 / (h * 0.11), y0 / (h * 0.09)), 0, 1.25);
    return clamp(here) * ramp(Math.min(x0, w - x0) / w, 0.01, 0.12) * ramp(Math.min(y0, h - y0) / h, 0.01, 0.14);
  };
  return { at, lean };
}
/** a thin sheet to lay tiny puffs on: they're only added up here, so where they meet they melt together */
function thinSheet(w: number, h: number, k: number) {
  const W = Math.ceil(w * k), H = Math.ceil(h * k), sum = new Float32Array(W * H);
  const puff = (x: number, y: number, rx: number, ry: number, turn: number, a: number) => {
    x *= k; y *= k; rx *= k; ry *= k;
    const R = Math.max(rx, ry), co = Math.cos(turn), si = Math.sin(turn);
    const x1 = Math.min(W - 1, Math.floor(x + R)), y1 = Math.min(H - 1, Math.floor(y + R));
    for (let j = Math.max(0, Math.ceil(y - R)); j <= y1; j++) for (let i = Math.max(0, Math.ceil(x - R)); i <= x1; i++) {
      const dx = i - x, dy = j - y, u = (dx * co + dy * si) / rx, v = (dy * co - dx * si) / ry, d = u * u + v * v;
      if (d < 1) sum[j * W + i] += a * (1 - d) * (1 - d);
    }
  };
  /** how much is there already */
  const full = (x: number, y: number) => sum[Math.min(H - 1, Math.floor(y * k)) * W + Math.min(W - 1, Math.floor(x * k))];
  /** the picture: the puffs, and the veil they lie in */
  function* print(veil: (x: number, y: number) => number, strong: number): Generator<void, Sheet> {
    const G = 6, gw = Math.ceil(W / G) + 2, gh = Math.ceil(H / G) + 2, v = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) { for (let i = 0; i < gw; i++) v[j * gw + i] = veil((i * G) / k, (j * G) / k); if (j % 10 === 9) yield; }
    const c = canvasOf(W, H), g = c.getContext('2d')!, img = g.createImageData(W, H), px = img.data;
    for (let j = 0; j < H; j++) {
      if (j % 40 === 39) yield;
      for (let i = 0; i < W; i++) {
        const gi = (i / G) | 0, gj = (j / G) | 0, fx = i / G - gi, fy = j / G - gj, o = gj * gw + gi;
        const haze = (v[o] * (1 - fx) + v[o + 1] * fx) * (1 - fy) + (v[o + gw] * (1 - fx) + v[o + gw + 1] * fx) * fy;
        const all = sum[j * W + i] + haze;
        if (all < 0.004) continue;
        const n = (j * W + i) * 4;
        px[n] = px[n + 1] = px[n + 2] = 255;
        px[n + 3] = 255 * strong * (1 - Math.exp(-all));
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  return { puff, print, full };
}
/** one cloudlet: a small puff with smaller ones leaning on it, so no two have the same outline */
function cloudlet(r: Dice, puff: ReturnType<typeof thinSheet>['puff'], x: number, y: number, R: number, a: number, turn: number, long = 1) {
  const n = 1 + Math.floor(r() * 3.6);
  puff(x, y, R * long * (0.85 + r() * 0.4), R * (0.6 + r() * 0.35), turn + (r() - 0.5) * 1.1, a);
  for (let i = 1; i < n; i++) {
    const to = r() * 6.28, off = R * (0.45 + r() * 0.75), q = R * (0.35 + r() * 0.5);
    puff(x + Math.cos(to) * off * long, y + Math.sin(to) * off * 0.75, q * (1 + r() * 0.5), q * (0.65 + r() * 0.35), r() * 3.14, a * (0.35 + r() * 0.55));
  }
}

/** which way the ripples lie: one wind for the whole sky (set by createFormations) */
let wind = 0.6;
/** little ripples: a great many tiny puffs, loosely gathered; crowded here, almost a sheet there, then only a few. Here and
 *  there, for a short while, they fall into step: a few soft, slack ripples that come and go. In places a veil so
 *  thin it's nearly sky joins some of them */
const cirrocumulus: Draw = function* (r, w, h, s, _k, role) {
  const b = (a: number, c: number) => a + r() * (c - a), g = Math.max(5, b(8.2, 10.4) * s), whole = wisps(r, w, h, role), { lean } = whole, sheet = thinSheet(w, h, s < 0.8 ? 1.15 : 1);
  const at = (x: number, y: number) => whole.at((x - w / 2) / 0.87 + w / 2, y);
  const crowd = terrain(r), hole = terrain(r), big = terrain(r), melted = terrain(r);
  const step = terrain(r), sway = terrain(r), gap = terrain(r), edge = terrain(r), joined = terrain(r), main = 0.5 * lean + 0.5 * wind;
  const runs = Array.from({ length: Math.max(5, Math.round((w * h) / (g * g * 260))) }, () => {
    const turn = main + b(-0.24, 0.24);
    return { x: r() * w, y: r() * h, co: Math.cos(turn), si: Math.sin(turn), turn, apart: g * b(2.3, 4.2), off: r(), even: Array.from({ length: 16 }, () => [b(-0.24, 0.24), b(0.17, 0.32), r() < 0.16 ? 0.1 : b(0.5, 1)]) };
  });
  /** how much they keep in step here (0 = wherever they like) */
  const stepping = (x: number, y: number) => ramp(step(x / (g * 12), y / (g * 8)), -0.2, 0.3);
  let turn = lean;
  /** how much a place belongs to the crest of a ripple, 0…1 */
  const crest = (x: number, y: number) => {
    const wx = x + edge(x / (g * 5), y / (g * 5)) * g * 4, wy = y + edge(y / (g * 5) + 40, x / (g * 5)) * g * 4;
    let q = runs[0], best = 1e9;
    for (const o of runs) { const d = (o.x - wx) ** 2 + ((o.y - wy) * 1.3) ** 2; if (d < best) { best = d; q = o; } }
    turn = q.turn;
    const dx = x - q.x, dy = (y - q.y) / 0.8, u = (dy * q.co - dx * q.si) / q.apart + q.off + 0.6 * sway(x / (g * 8), y / (g * 8)), v = dx * q.co + dy * q.si;
    const n = Math.round(u), [slip, wide, strong] = q.even[n & 15], f = (u - n - slip) / wide;
    return strong * Math.exp(-f * f) * ramp(gap(v / (g * 2.8) + n * 5.7, n * 2.3 + q.off * 9), -0.6, 0);
  };
  yield;
  for (let i = 0, n = Math.round(((w * h) / (g * g)) * 9); i < n; i++) {
    if (i % 260 === 259) yield;
    const x = r() * w, y = r() * h, here = at(x, y);
    if (here < 0.02) continue;
    const room = ramp(0.75 * crowd(x / (g * 6.5), y / (g * 5)) + 0.6 * hole(x / (g * 2.3), y / (g * 2)) + 0.95 * here, -0.2, 1.25);
    // in step here, wherever they like there
    const chance = r() / (room * (0.12 + 0.88 * here) + 1e-6);
    if (chance > 1.77) continue; // (not even on a crest)
    const inStep = stepping(x, y), on = inStep > 0.02 ? crest(x, y) : 0;
    if (chance > lerp(0.54, 0.02 + 1.75 * on, inStep)) continue;
    if (r() < sheet.full(x, y) * lerp(3.2, 1.7, inStep * on)) continue;
    const size = 1 + 0.45 * big(x / (g * 9), y / (g * 9)), die = r();
    cloudlet(r, sheet.puff, x, y, g * size * (0.36 + 0.66 * die * die) * (1 - 0.14 * inStep), (0.16 + 0.42 * r()) * (0.4 + 0.6 * Math.sqrt(here)) * lerp(1, 0.6 + 0.62 * on, inStep), lerp(lean, turn, inStep), 1.12);
  }
  return { sprite: yield* sheet.print((x, y) => {
    const d = at(x, y), inStep = d > 0.02 ? stepping(x, y) : 0;
    return d && d * (0.1 + (inStep > 0.02 ? 0.24 * inStep * (crest(x, y) - 0.25) : 0) + 0.3 * ramp(melted(x / (g * 8), y / (g * 6)), -0.2, 0.9)) + 0.13 * Math.sqrt(d) * ramp(joined(x / (g * 7), y / (g * 5)), 0, 0.7);
  }, 0.84) };
};
const mapFor = (w: number, h: number, room?: Room) => { const m = sheetFor(220, Math.ceil((220 * h) / w), room); m.getContext('2d', { willReadFrequently: true }); return m; };
interface Lump { x: number; y: number; R: number; a: number }
/** the undersides and tops of a crowd of lumps, each a little in front of the one behind it */
function* lights(lumps: Lump[], sprite: Sheet, w: number, h: number, k: number, wide: number, room?: Room): Generator<void, { under: Sheet; top: Sheet }> {
  const make = (up: number) => {
    const p = pen(w, h, k, undefined, room), all = [...lumps].sort((q, o) => (o.y - q.y) * up);
    for (const { x, y, R, a } of all) {
      p.erase(true);
      p.put(x, y + up * R * 0.34, R * 0.85, 0.75 * a, wide);
      p.erase(false);
      p.put(x, y - up * R * 0.42, R * 0.8, 0.85 * a, wide);
    }
    p.g.setTransform(1, 0, 0, 1, 0, 0);
    p.g.globalAlpha = 1;
    p.g.globalCompositeOperation = 'destination-in';
    layDown(p.g, sprite, room?.l ?? 0, room?.t ?? 0, boxOf(p.c).w, boxOf(p.c).h);
    return p.c;
  };
  const under = make(-1);
  yield;
  return { under, top: make(1) };
}
/** one lump: a handful of the usual blobs, heaped above, flatter and thinner below, its top nibbled a little */
function lump(p: Pick<Pen, 'put' | 'erase'>, r: Dice, { x, y, R, a }: Lump, n: number, wide: number, fine: number, bites = 4) {
  p.put(x, y, R * 0.9, a * (bites < 4 ? 0.42 : 0.3), wide);
  for (let i = 0; i < n; i++) {
    const t = r() * 6.283, q = Math.sqrt(r()) * 0.92, up = Math.sin(t) < 0;
    p.put(x + Math.cos(t) * q * R * wide, y + Math.sin(t) * q * R * (up ? 0.85 : 0.5), R * fine * (0.55 + r() * 0.9) * (1.1 - q * 0.5), a * (0.12 + r() * 0.26), 1 + r() * 0.8);
  }
  p.erase(true);
  for (let i = 0; i < bites; i++) {
    const t = -r() * Math.PI;
    p.put(x + Math.cos(t) * R * wide * 0.95, y + Math.sin(t) * R * 0.85, R * fine * (0.4 + r() * 0.6), 0.14 + r() * 0.24, 1 + r() * 0.8);
  }
  p.erase(false);
}

/** a pen that only takes notes */
interface Stroke { x: number; y: number; r: number; a: number; sx: number; off: boolean }
function notes() {
  const all: Stroke[] = [];
  let off = false;
  return { all, erase(on: boolean) { off = on; }, put(x: number, y: number, r: number, a: number, sx = 1) { if (a > 0.004 && r > 0) all.push({ x, y, r, a, sx, off }); } };
}
/** soft clusters: small heaps in a loose flock, some touching, some on their own */
const altocumulus: Draw = function* (r, w, h, s, k, role) {
  const p = notes(), b = (a: number, c: number) => a + r() * (c - a);
  const m = patch(r, w, h, role === 'full' ? 0.95 : 1.3), size = Math.max(25, b(42, 56) * s), grow = terrain(r), lumps: Lump[] = [];
  ripples(r, w, h, size * 0.86, size * 1.12, b(0.9, 1.35) * (r() < 0.5 ? -1 : 1), 0.95, (x, y) => {
    const here = m(x, y);
    if (here < 0.06 || r() > 0.3 + here) return;
    lumps.push({ x, y, R: size * b(0.36, 0.78) * (0.55 + 0.45 * here) * (1 + 0.38 * grow(x / (size * 3), y / (size * 3))), a: (0.35 + 0.65 * here) * b(0.65, 1) });
  });
  lumps.sort((q, o) => q.y - o.y);
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; p.put(x, y, size * b(0.4, 0.9), 0.09 * m(x, y), b(1.4, 2.6)); }
  for (const l of lumps) lump(p, r, l, 14, 1.3, 0.42, 2);
  for (const l of lumps) for (let i = 0; i < 2; i++) // crumbs between them
    p.put(l.x + b(-1.8, 1.8) * l.R, l.y + b(-0.8, 0.9) * l.R, l.R * b(0.1, 0.26), b(0.06, 0.2) * l.a, b(1.2, 2.6));
  // now that all of it is known, a picture with room for the strokes that reach out of the box
  const about = (at: number) => roomFor(p.all.filter((o) => !o.off).map((o) => ({ x: o.x, y: o.y, rx: o.r * o.sx, ry: o.r })), w, h, at);
  const map = mapFor(w, h, about(220 / w)), real = pen(w, h, k, map, about(k));
  for (let i = 0, off = false; i < p.all.length; i++) {
    const o = p.all[i];
    if (o.off !== off) real.erase((off = o.off));
    real.put(o.x, o.y, o.r, o.a, o.sx);
    if (i % 17 === 16) yield;
  }
  yield;
  return { sprite: real.c, map, ...(yield* lights(lumps, real.c, w, h, k * 0.6, 1.35, about(k * 0.6))) };
};

/** gentle layers: heaps that belong to a few wide, flat pads, with windows of sky left open. Each pad lies a little in
 *  front of the one behind it. Between them a soft fold; under some of them a breath of shade */
const stratocumulus: Draw = function* (r, w, h, s, k, role) {
  const map = mapFor(w, h), p = pen(w, h, k, map), b = (a: number, c: number) => a + r() * (c - a);
  const m = patch(r, w, h, role === 'full' ? 0.85 : 1.2, 0.75), size = b(58, 76) * s, lumps: Lump[] = [];
  ripples(r, w, h, size * 0.72, size * 1.35, Math.PI / 2 + b(-0.12, 0.12), 0.8, (x, y) => {
    const here = m(x, y);
    if (here < 0.08 || r() > 0.5 + here * 0.7) return;
    lumps.push({ x, y, R: size * b(0.42, 0.8) * (0.5 + 0.5 * here), a: (0.35 + 0.65 * here) * b(0.6, 0.95) });
  });
  const own = dice(Math.round(w * 97 + h * 31)), o = (a: number, c: number) => a + own() * (c - a);
  const pads: (Lump & { of: Lump[]; shade: number; clear: number })[] = [];
  for (const l of [...lumps].sort((q, e) => e.a * e.R - q.a * q.R)) {
    if (pads.length > 8 || pads.some((q) => Math.hypot((q.x - l.x) / 1.9, (q.y - l.y) * 1.25) < size * 0.82)) continue;
    pads.push({ x: l.x, y: l.y, R: size * o(0.72, 1.02) * (0.6 + 0.4 * l.a), a: l.a, of: [], shade: own() < 0.68 ? o(0.55, 1) : 0.12, clear: o(0.35, 1) });
  }
  for (const l of lumps) {
    let q = pads[0], best = 1e9;
    for (const e of pads) { const d = Math.hypot((e.x - l.x) / 1.9, e.y - l.y); if (d < best) { best = d; q = e; } }
    q.of.push(l);
  }
  pads.sort((q, e) => q.y - e.y);
  for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h; p.put(x, y, size * b(0.25, 0.6), 0.12 * m(x, y), b(2, 4)); } // what holds them together
  for (const q of pads) {
    // the fold behind it…
    p.erase(true);
    for (let i = 0; i < 5; i++) p.put(q.x + o(-1.3, 1.3) * q.R, q.y - q.R * o(0.5, 0.78), q.R * o(0.3, 0.46), FOLD * q.clear, o(1.8, 2.6), o(-0.08, 0.08));
    p.erase(false);
    // …and the pad itself: smooth and flat, its heaps only hinted at
    const room = Math.min(q.y, h - q.y, Math.min(q.x, w - q.x) / 2), body = Math.min(q.R * 0.8, room), upper = Math.min(q.R * 0.55, room * 0.7);
    p.put(q.x, q.y, body, BODY * q.a, 2);
    p.put(q.x + o(-0.5, 0.5) * upper, q.y - upper * 0.2, upper, BODY * q.a, 2);
    for (const l of q.of) { lump(p, r, { ...l, a: l.a * LUMP }, 30, 1.9, 0.33); yield; }
  }
  // windows
  p.erase(true);
  for (let i = 0; i < 12; i++) {
    const x = b(0.1, 0.9) * w, y = b(0.15, 0.85) * h, R = size * b(0.12, 0.26);
    for (let j = 0; j < 7; j++) p.put(x + b(-3, 3) * R, y + b(-0.7, 0.7) * R, R * b(0.4, 0.9), b(0.12, 0.36), b(1.6, 3), b(-0.15, 0.15));
  }
  p.erase(false);
  melt(p, r, w, h, role === 'scrap' ? 5 : 3, 0.42, 2.4);
  yield;
  // nothing may end in a straight line at the edge of its picture
  const c = p.g;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-in';
  for (const [x, y, far] of [[p.c.width, 0, 0.07], [0, p.c.height, 0.13]]) {
    const gr = c.createLinearGradient(0, 0, x, y);
    for (let i = 0; i <= 6; i++) for (const t of [far * (i / 6), 1 - far * (i / 6)]) gr.addColorStop(t, `rgba(0,0,0,${ramp(i / 6, 0, 1).toFixed(3)})`);
    c.fillStyle = gr;
    c.fillRect(0, 0, p.c.width, p.c.height);
  }
  // the shade under some of them, always covered by the pad in front
  const d = pen(w, h, k * 0.5);
  for (const q of pads) {
    d.erase(true);
    d.put(q.x, q.y - q.R * 0.12, q.R * 0.8, 0.9, 2);
    d.erase(false);
    for (let i = 0; i < 4; i++) d.put(q.x + o(-0.9, 0.9) * q.R, q.y + q.R * o(0.26, 0.44), q.R * o(0.3, 0.46), 0.5 * q.shade, o(1.7, 2.6), o(-0.06, 0.06));
  }
  return { sprite: p.c, map, ...(yield* lights(lumps, p.c, w, h, k * 0.5, 1.9)), shade: d.c };
};
const FOLD = 0.3, BODY = 0.2, LUMP = 0.6;
interface KindOf {
  draw: Draw;
  /** how many in the usual weather, on a wide screen and on a phone */
  many: [number, number];
  wide: [number, number]; tall: [number, number]; where: [number, number]; speed: number;
  /** how often one is only far off, or only a scrap (the rest are whole) */
  far: number; scrap: number;
  /** how strongly a breeze moves it (1 = like our heaps) */
  breeze: number; suit: { rays: number; lining: number };
  /** how strong the sky's colours are on its undersides and tops */
  under: number; top: number;
  /** how see-through the whole of it is */
  a: number;
}
export const KINDS: Record<Exclude<Kind, 'cumulus'>, KindOf> = {
  cirrus: { draw: cirrus, many: [3.6, 2.6], wide: [470, 750], tall: [0.4, 0.56], where: [0, 0.42], speed: 2.8, far: 0.25, scrap: 0.22, breeze: 0.4, suit: { rays: 0, lining: 0 }, under: 0, top: 0, a: 0.9 },
  cirrocumulus: { draw: cirrocumulus, many: [3.6, 2.7], wide: [500, 800], tall: [0.36, 0.5], where: [0.02, 0.44], speed: 3.2, far: 0.25, scrap: 0.25, breeze: 0.55, suit: { rays: 0, lining: 0 }, under: 0, top: 0, a: 0.8 },
  altocumulus: { draw: altocumulus, many: [3, 2.2], wide: [490, 770], tall: [0.36, 0.48], where: [0.03, 0.48], speed: 4.2, far: 0.25, scrap: 0.22, breeze: 0.8, suit: { rays: 0.75, lining: 0.85 }, under: 1, top: 1, a: 0.91 },
  stratocumulus: { draw: stratocumulus, many: [2.8, 2], wide: [580, 860], tall: [0.26, 0.35], where: [0.02, 0.46], speed: 4.6, far: 0.2, scrap: 0.2, breeze: 0.8, suit: { rays: 0.85, lining: 0.85 }, under: 1, top: 1, a: 0.83 },
  undulatus: { draw: drawRolls, many: [2, 2], wide: [880, 1320], tall: [0.36, 0.48], where: [-0.05, 0.24], speed: 3.2, far: 0.45, scrap: 0.35, breeze: 0.6, suit: { rays: 0.6, lining: 0.6 }, under: 0.95, top: 1, a: 0.92 }, // (31 May only)
};
type Drawable = keyof typeof KINDS;
const ALL = Object.keys(KINDS) as Drawable[];
/** how much of it the weather brings (× the usual number): the weather still decides, the kind only follows */
const AMOUNT: Record<CloudWeather, number> = { clear: 0.62, partly: 1, cloudy: 1.75, rain: 2.4 };
const MOST = 2.4;
const usually = (K: KindOf, W: number) => lerp(K.many[1], K.many[0], ramp(W, 500, 1100));

// ───────── the sky's colours on them ─────────
/** by day a thin blue-lavender underneath; when the sun is low it lights them from below, and the tops keep the sky's lavender */
function tones(s: SkyState): { under: [RGB, number]; top: [RGB, number]; shade: [RGB, number] } {
  const low = Math.max(ramp(s.hour, 15.6, 17.4), 1 - ramp(s.hour, 6.6, 8.6));
  const day: RGB = mix3([150, 158, 214], s.mid, 0.3);
  const glow = mix3(mix3(s.cBot, s.s2, 0.45), [255, 200, 164], 0.4); // peach, with the day's own seam in it
  const veil = mix3(mix3(s.s1, s.cTop, 0.2), [206, 178, 220], 0.38); // lavender, a little rose
  // the shade between soft layers, always out of the sky's own colour: blue-grey by day, a dusty lavender when the sun is low, and at dusk it goes
  const shade = mix3(mix3(s.s1, [158, 172, 200], 0.55), mix3(s.s1, [158, 138, 178], 0.6), low), dusk = Math.max(ramp(s.hour, 17.8, 18.9), 1 - ramp(s.hour, 5.4, 6.4));
  return { shade: [shade, lerp(0.66, 0.6, low) * (1 - 0.85 * dusk)], under: [mix3(day, glow, low), lerp(0.42, 0.62, low)], top: [veil, 0.72 * low] };
}

export function createFormations(lent: () => Lent, seedFrom = 0) {
  let sets = new Map<Drawable, FormCloud[]>();
  let size = 0, high = 0, seen = NaN, moves = 0, was: CloudWeather | null = null, hold = 0, fresh = true;
  let luck = dice(seedFrom ? seedFrom * 7919 + 11 : Math.floor(Math.random() * 1e9));
  const blowFrom = (n: number) => { const d = dice(n); wind = (d() < 0.5 ? -1 : 1) * lerp(0.42, 0.8, d()); lean.side = wind < 0 ? -1 : 1; };
  blowFrom(seedFrom ? seedFrom * 131 + 7 : Math.floor(Math.random() * 1e9));
  let clouds: FormCloud[] = []; // the groups there are now
  let hurry = false;
  const between = (a: number, c: number) => a + luck() * (c - a);
  const scaleOf = (W: number) => clamp(W / 1200, 0.55, 1.25);

  /** 31 May: is it that day now, and how far the usual clouds have made room (0…1). Abroad the day may turn in Thailand
   *  while it's light: then the rolls come drifting in, and at the end melt away, like everything else up here */
  let gift = false, room = 0, spoilt = false;
  const shareNow = (kind: Kind, t: number) => (kind === 'undulatus' ? +(gift && isGiftDay(t)) : shareOfUsual(kind, t));
  const making = (kind: Usual) => lerp(1, GIVE[kind], room);
  /** how much of the sky's width one whole group takes (0…1: how big it happens to be). Mostly a quarter to not quite a half,
   *  now and then a little more; the very biggest is always two, with open sky between them. A phone sees the same rolls
   *  from closer by, so there a group takes more of it */
  function widthOf(die: number, W: number) {
    const wide = ramp(W, 500, 1100), own = 0.68; // (a cloud's own box is wider than what you see of it)
    const [from, to, t] = die < 0.72 ? [[0.52, 0.27], [0.86, 0.44], die / 0.72] as const : die < 0.88 ? [[0.86, 0.44], [1, 0.55], (die - 0.72) / 0.16] as const : [[1.05, 0.62], [1.2, 0.74], (die - 0.88) / 0.12] as const;
    return { w: (lerp(lerp(from[0], to[0], t), lerp(from[1], to[1], t), wide) * Math.min(W, 1900)) / own, parted: die >= 0.88 || (die >= 0.72 && die % 0.02 < 0.01) };
  }
  /** now and then a whole field of rolls, now and then only a corner of one, or a few small ripples far away */
  let first = true, mood: 'whole' | 'edge' | 'distant' = 'whole';
  function planRolls(rank: number): Job {
    const { W, H, dpr } = lent(), K = KINDS.undulatus, s = scaleOf(W), die = luck();
    if (rank === 0 && first) mood = die < 0.5 ? 'whole' : die < 0.78 ? 'edge' : 'distant';
    const role: Role = rank === 0 ? (first ? (mood === 'distant' ? 'far' : 'full') : die < 0.66 ? 'full' : die < 0.84 ? 'far' : 'scrap') : die < 0.2 ? 'full' : die < 0.62 ? 'far' : 'scrap';
    if (rank === 0) first = false;
    const depth = role === 'far' ? between(0.4, 0.62) : role === 'scrap' ? between(0.5, 0.78) : between(0.9, 1.08);
    const big = luck(), tall = between(...K.tall), whole = role === 'full' ? widthOf(big, W) : null;
    const w = whole ? whole.w : lerp(...K.wide, big) * s * depth, h = w * (whole ? tall * lerp(1.3, 1, ramp(big, 0.3, 0.9)) : tall);
    // (whole ones by the height of their middle: however big, they hang in the same part of the sky)
    const y = whole ? between(...K.where) * H + Math.max(0, 250 * s - h / 2) : between(0, role === 'far' ? 0.44 : 0.34) * H;
    const seed = Math.floor(luck() * 1e9);
    return {
      w, h, y, role, base: role === 'far' ? between(0.72, 0.9) : between(0.9, 1), speed: K.speed * s,
      gap: (rank === 0 ? between(0.02, 0.3) : luck() < 0.4 ? between(0.4, 1.1) : 0.3 * luck()) * W,
      draw: K.draw(dice(seed), w, h, s * lerp(1, depth, 0.75), Math.min(dpr, 1), role, whole?.parted),
    };
  }
  /** what the next one of a kind will be like: how big, how high, how much of it is left */
  function plan(kind: Drawable, rank: number): Job {
    const { W, H, dpr } = lent(), K = KINDS[kind], s = scaleOf(W), dieRole = luck();
    // the first is the one you'd notice; the others may be anything
    const role: Role = rank === 0 && dieRole < 0.8 ? 'full' : dieRole < K.far ? 'far' : dieRole < K.far + K.scrap ? 'scrap' : 'full';
    if (kind === 'undulatus') return planRolls(rank);
    const y = lerp(K.where[0], K.where[1], role === 'far' ? 0.45 + 0.55 * luck() : luck()) * H;
    const depth = lerp(1.06, 0.8, y / (H * 0.6)) * (role === 'far' ? between(0.56, 0.74) : role === 'scrap' ? between(0.58, 0.8) : 1);
    const w = between(...K.wide) * s * depth, h = w * between(...K.tall);
    const k = Math.min(dpr, kind === 'cirrus' ? 1.5 : 1.25), seed = Math.floor(luck() * 1e9);
    return {
      w, h, y, role, base: between(0.86, 1) * (role === 'far' ? between(0.58, 0.78) : role === 'scrap' ? between(0.72, 0.95) : 1),
      speed: K.speed * between(0.86, 1.14) * (0.6 + (y / H) * 0.8) * s * (role === 'far' ? 0.8 : 1),
      gap: (luck() < 0.35 ? between(0.6, 1.8) : 0.4 * luck() * luck()) * W, // sometimes the next is right behind, sometimes there's only sky for a while
      draw: K.draw(dice(seed), w, h, s * lerp(1, depth, 0.6), k, role),
    };
  }
  /** a few strokes of whatever is waiting to be drawn, never long enough to hold up a frame */
  const jobs: { c: FormCloud; job: Job }[] = [];
  function work(budget: number, still: boolean) {
    const till = performance.now() + budget;
    while (jobs.length) {
      const { c, job } = jobs[0];
      let one: IteratorResult<void, Drawn>;
      try { one = job.draw.next(); } catch (e) { jobs.shift(); spoil(c, e); return; }
      if (one.done) { job.done = one.value; jobs.shift(); if (!hurry) return; } // (the finished picture still has to reach the screen)
      if (!hurry && performance.now() >= till) return;
    }
    if (hurry || still) return;
    // nothing else to draw: a little of what the rolls will be in a few minutes
    const calm = Math.min(till, performance.now() + 1.5 * (import.meta.env.DEV && skyTime.rate > 1 ? 5 : 1));
    for (const c of sets.get('undulatus') ?? []) while (c.on && c.form.living && performance.now() < calm) {
      try { if (!c.form.living.work()) break; } catch (e) { c.form.living = undefined; if (import.meta.env.DEV) throw e; } // (they simply stop changing)
    }
  }
  /** the rolls are there one day a year: should anything ever go wrong with them, the sky goes on without */
  function spoil(c: FormCloud, e: unknown) {
    if (import.meta.env.DEV || c.form.kind !== 'undulatus') throw e;
    spoilt = true;
    c.form.next = undefined;
  }
  const imagine = (c: FormCloud) => { c.form.next = plan(c.form.kind as Drawable, c.form.rank); };
  /** …and it's put in line to be drawn, once it's sure to be needed */
  const order = (c: FormCloud) => { const job = c.form.next!; if (!job.queued) { job.queued = true; jobs.push({ c, job }); } };
  /** let go of its drawings at once (a phone may keep a forgotten canvas in memory for a long while) */
  function release(c: FormCloud) {
    const f = c.form;
    for (const n of [c.sprite, c.live?.c, f.under, f.top, f.shade, f.map, ...(f.pieces ?? [])]) if (n) n.width = n.height = 1;
    Object.assign(c, { sprite: undefined, shadow: undefined, live: undefined, puffs: [], stirred: false, awake: false });
    Object.assign(f, { living: undefined, under: undefined, top: undefined, shade: undefined, map: undefined, pieces: undefined, ink: [] });
  }
  /** it has left, and stays away for now */
  function rest(c: FormCloud) {
    release(c);
    Object.assign(c, { on: false, p: 0, pace: 0, a: 0 });
    c.form.next = undefined;
    for (let i = jobs.length; i--;) if (jobs[i].c === c) jobs.splice(i, 1);
  }
  /** it is now the one that was being drawn */
  function become(c: FormCloud) {
    const j = c.form.next!, d = j.done!, K = KINDS[c.form.kind as Drawable];
    // the pieces a breeze can move: a grid of soft windows that add up to the whole
    release(c);
    const nx = Math.max(3, Math.round(j.w / 84) + 1), ny = Math.max(3, Math.round(j.h / 72) + 1), puffs: PuffLike[] = [];
    for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++)
      puffs.push({ ...drift(), px: (u / (nx - 1)) * j.w, py: (v / (ny - 1)) * j.h, r: j.w / (nx - 1), a: 1, sx: j.h / (ny - 1), bite: false, calm: 0.9 + ((u * 7 + v * 13) % 10) * 0.03, light: K.breeze * (0.85 + ((u * 3 + v * 11) % 10) * 0.03) });
    Object.assign(c, { w: j.w, h: j.h, y: j.y, speed: j.speed, sprite: d.sprite, shadow: d.sprite, puffs, live: undefined, stirred: false, awake: false });
    Object.assign(c.form, { living: d.living, base: j.base, role: j.role, under: d.under, top: d.top, shade: d.shade, map: d.map, ink: [], pieces: undefined, next: undefined });
  }

  const build = (kind: Drawable): FormCloud[] => {
    const K = KINDS[kind];
    return Array.from({ length: Math.ceil(usually(K, lent().W) * MOST) }, (_, i) => ({
      x: 0, y: 0, w: 0, h: 0, speed: K.speed, a: 0, from: 0, to: 0, puffs: [], spark: drift(), stirred: false, on: false, p: 0, pace: 0,
      form: { kind, rank: i, ph: luck() * 6.28, base: 1, role: 'full', ink: [], suit: K.suit },
    }) as unknown as FormCloud);
  };
  /** somewhere on its way across, in the sky or not yet: every other one is somewhere in sight. They may come close
   *  together or leave half the sky empty; they just don't lie on top of each other */
  function place(c: FormCloud, others: FormCloud[]) {
    const { W, H } = lent();
    release(c);
    imagine(c);
    const j = c.form.next!;
    Object.assign(c, { w: j.w, h: j.h, y: j.y });
    if (gift && level(c.form.kind)) {
      // 31 May: anywhere it happens to be, also behind the words. A corner of one: a quarter to a half of it is in sight
      const near = [...(sets.get('undulatus') ?? []), ...others].filter((o) => o !== c && o.on);
      // (a picture's outer tenth is empty)
      const over = (at: number, o: FormCloud) => (Math.max(0, Math.min(at + j.w * 0.9, o.x + o.w * 0.9) - Math.max(at + j.w * 0.1, o.x + o.w * 0.1)) / j.w) * (Math.max(0, Math.min(j.y + j.h * 0.9, o.y + o.h * 0.9) - Math.max(j.y + j.h * 0.1, o.y + o.h * 0.1)) / j.h);
      let best = 1e9, x = 0;
      for (let t = 0; t < 14; t++) {
        const part = between(0.28, 0.5), left = luck() < 0.6;
        const at = c.form.kind === 'undulatus' && c.form.rank === 0 ? (mood === 'edge' ? (left ? -j.w * (1 - part) : W - j.w * part) : between(Math.min(0.02 * W, W * 0.5 - j.w * 0.62), Math.max(W * 0.98 - j.w, W * 0.5 - j.w * 0.38))) : between(-j.w * 0.9, W * 0.9);
        let bad = 0;
        for (const o of near) bad += over(at, o);
        if (bad < best) { best = bad; x = at; }
        if (bad < 0.03) break;
      }
      // no room for it up there now: it comes in later, behind them
      if (best > 0.05 && !(c.form.kind === 'undulatus' && c.form.rank === 0)) x = Math.min(0, ...near.map((o) => o.x + o.w * 0.1)) - j.w * 0.95;
      c.x = x;
      return;
    }
    for (let t = 0; t < 10; t++) {
      c.x = c.form.rank % 2 ? between(-j.w * 1.2, W * 1.04) : between(-j.w * 0.45, W - j.w * 0.5);
      const met = others.some((o) => o !== c && o.on && Math.hypot(((o.x + o.w / 2 - c.x - c.w / 2) / (o.w + c.w)) * 2, ((o.y + o.h / 2 - c.y - c.h / 2) / (o.h + c.h)) * 2) < 0.8);
      const words = Math.exp(-(((c.x + c.w / 2 - W / 2) / (W * 0.3)) ** 2) - ((c.y + c.h / 2 - H * 0.43) / (H * 0.12)) ** 2); // rather not right on the words
      if (!met && luck() > words * 0.7) break;
    }
  }

  // ───────── whose turn it is ─────────
  /** ms from one edge to the other: a kind's share is asked for the middle of the way, so the old leave as the new arrive */
  const across = (c: Turn & { w: number; speed: number }) => ((lent().W + c.w) / Math.max(0.5, c.speed)) * 1000;
  const wanted = (kind: Kind, c: Turn & { w: number; speed: number }, t: number) => shareNow(kind, t + across(c) / 2) >= c.th!;
  /** how far it has come or gone, in soft steps */
  function ease(c: Turn, dt: number) {
    if (!c.pace) return;
    c.p = clamp(c.p! + dt / c.pace);
    if (c.p === 1 && c.pace > 0) c.pace = 0;
  }
  const HELLO = 1800, BYE = 2500, SLOW = 40000, LATE = 8 * 60000, MELT = 120000; // ms

  // 31 May: clouds of the same height come in one behind the other, never one through the other
  const queueUp = (c: FormCloud) => {
    if (!gift || !level(c.form.kind)) return;
    const near: FormCloud[] = [];
    for (const [k, all] of sets) if (level(k)) for (const o of all) if (o !== c && o.on && o.sprite && o.y + o.h * 0.1 < c.y + c.h * 0.9 && o.y + o.h * 0.9 > c.y + c.h * 0.1) near.push(o);
    // …and one group of rolls after another only when there has been some open sky (the rests are part of the music, too)
    const quiet = c.form.kind === 'undulatus' ? between(0.04, 0.18) * lent().W : 0;
    for (let t = 0; t < 8; t++) {
      const o = near.find((e) => e.x + e.w * 0.1 < c.x + c.w * 0.95 && e.x + e.w * 0.9 > c.x + c.w * 0.05);
      if (!o) return;
      c.x = o.x + o.w * 0.1 - c.w * 0.96 - (o.form.kind === 'undulatus' ? quiet : 0);
    }
  };

  // the hidden sparkles sit on our own clouds; while those are away, on one of the groups instead
  const seats = new Map<HTMLElement, { c: FormCloud; at: [number, number] }>();

  // ───────── a breeze in them ─────────
  // Only the pieces the wind has moved are drawn on their own; the rest of the cloud stays the one picture it was. At rest
  // the pieces add up to that picture exactly, so nothing jumps when a breeze begins or ends
  const bump = (() => { // one soft window
    const n = canvasOf(64, 64), g = n.getContext('2d')!;
    g.fillRect(0, 0, 64, 64);
    g.globalCompositeOperation = 'destination-in';
    for (const across of [true, false]) {
      const gr = across ? g.createLinearGradient(0, 0, 64, 0) : g.createLinearGradient(0, 0, 0, 64);
      for (let i = 0; i <= 16; i++) gr.addColorStop(i / 16, `rgba(0,0,0,${(0.5 - 0.5 * Math.cos((i / 8) * Math.PI)).toFixed(4)})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    }
    return n;
  })();
  const gone = canvasOf(1, 1);
  function pieceOf(c: FormCloud, p: PuffLike): Sheet {
    const { w, h } = boxOf(c.sprite), kx = w / c.w, ky = h / c.h, n = canvasOf(p.r * 2 * kx, p.sx * 2 * ky), g = n.getContext('2d')!;
    g.setTransform(kx, 0, 0, ky, (p.r - p.px) * kx, (p.sx - p.py) * ky);
    layDown(g, c.sprite, 0, 0, c.w, c.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(bump, 0, 0, n.width, n.height);
    return n;
  }
  function blow(c: FormCloud, max: number) {
    const f = c.form, box = boxOf(c.sprite), kx = box.w / c.w, ky = box.h / c.h, q = 3;
    const px = Math.ceil(PAD * kx), py = Math.ceil(PAD * ky), left = (box.room.l + px) / kx, up = (box.room.t + py) / ky;
    f.pieces ??= [];
    const to = c.live?.c ?? sheetFor(box.w, box.h, { l: box.room.l + px, t: box.room.t + py, r: box.room.r + px, b: box.room.b + py });
    c.live ??= { c: to, shade: to };
    const w = Math.ceil(to.width / kx / q), h = Math.ceil(to.height / ky / q);
    if (gone.width < w || gone.height < h) { gone.width = Math.max(gone.width, w); gone.height = Math.max(gone.height, h); }
    const m = gone.getContext('2d')!, g = to.getContext('2d')!;
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, gone.width, gone.height);
    m.globalCompositeOperation = 'lighter';
    const moved: number[] = [];
    c.puffs.forEach((p, i) => {
      if (Math.abs(p.x) + Math.abs(p.y) < 0.02) return;
      moved.push(i);
      m.drawImage(bump, (left + p.px - p.r) / q, (up + p.py - p.sx) / q, (p.r * 2) / q, (p.sx * 2) / q);
    });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, to.width, to.height);
    g.setTransform(kx, 0, 0, ky, left * kx, up * ky);
    layDown(g, c.sprite, 0, 0, c.w, c.h);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(gone, 0, 0, w, h, -left, -up, w * q, h * q);
    g.globalCompositeOperation = 'lighter';
    for (const i of moved) {
      const p = c.puffs[i], k = kept(p, max);
      f.pieces[i] ??= pieceOf(c, p);
      g.drawImage(f.pieces[i], p.px - p.r + p.x * k, p.py - p.sx + p.y * k, f.pieces[i].width / kx, f.pieces[i].height / ky); // (whole pixels, or it would swim)
    }
  }
  return {
    kinds: ['cumulus', ...ALL] as Kind[],
    get clouds() { return clouds; },
    /** another roll of the dice: other clouds of the same kinds */
    roll(seed: number) { blowFrom(seed * 131 + 7); luck = dice(seed * 7919 + 11); for (const all of sets.values()) all.forEach(rest); sets = new Map(); fresh = first = true; },
    /** local preview: everything drawn at once, for pictures */
    set hurry(v: boolean) { hurry = v; },
    get waiting() { return jobs.length; },
    /** local preview: how many drawings are kept, and their size in pixels */
    get kept() {
      let n = 0, px = 0;
      for (const all of sets.values()) for (const c of all) for (const k of [c.sprite, c.live?.c, c.form.under, c.form.top, c.form.shade, c.form.map, ...(c.form.pieces ?? [])]) if (k) { n++; px += k.width * k.height; }
      for (const c of sets.get('undulatus') ?? []) px += (c.form.living?.bytes() ?? 0) / 4;
      return { n, px, groups: clouds.length, sets: [...sets.keys()] };
    },
    /**
     * One frame. `heaps` are our own usual clouds, `day` how much of the day it is (at night they are all there, as ever),
     * `fade` how long the weather takes to change.
     */
    step(dt: number, weather: CloudWeather, still: boolean, day: number, fade: number, heaps: (Turn & { x: number; w: number; speed: number; extra?: unknown })[]) {
      const L = lent(), s = scaleOf(L.W), t = skyTime.now(), run = import.meta.env.DEV ? dt * skyTime.rate : dt;
      // opened just now, back after a long while, or the first weather: the sky as it is at this moment, no replay
      const away = !(Math.abs(t - seen) < 5 * 60000 * (run / dt || 1));
      const look = fresh || away || (import.meta.env.DEV && moves !== skyTime.moved) || (was !== null && was !== weather && fade <= 2500);
      seen = t; moves = skyTime.moved; was = weather; fresh = false;
      if (look) hold = 3000;
      const today = !spoilt && isGiftDay(t);
      if (today && !gift) first = true;
      gift = today;
      room = look || still ? +gift : clamp(room + ((gift ? 1 : -1) * run) / 90000);
      if (size && size !== L.W) { // turned or resized: the same clouds, in proportion
        const q = s / scaleOf(size);
        for (const all of sets.values()) for (const c of all) {
          const mid = (c.x + c.w / 2) / size;
          c.w *= q; c.h *= q; c.speed *= q;
          c.x = mid * L.W - c.w / 2;
          c.y *= L.H / high;
          for (const p of c.puffs) { p.px *= q; p.py *= q; p.r *= q; p.sx *= q; p.x = p.y = 0; }
          if (c.live) { c.live.c.width = 1; c.live = undefined; }
          c.awake = c.stirred = false;
          if (c.sprite) { c.form.next = undefined; for (let i = jobs.length; i--;) if (jobs[i].c === c) jobs.splice(i, 1); }
        }
      }
      if (size !== L.W) high = L.H; // (not when only a phone's address bar slides)
      size = L.W;

      // our own clouds
      for (const extra of [false, true]) {
        const own = heaps.filter((c) => !!c.extra === extra);
        own.forEach((c, i) => {
          const first = c.on === undefined;
          c.th = (((i * 5 + 2) % own.length) + 0.5) / own.length;
          if (room) c.th /= making('cumulus');
          const now = shareNow('cumulus', t) >= c.th;
          if (first) Object.assign(c, { on: now, p: +now, pace: 0 });
          else if (look || still) {
            if (now && (!c.on || c.pace! < 0)) Object.assign(c, { on: true, pace: look ? HELLO : SLOW });
            else if (!now && c.on && !(c.pace! < 0)) c.pace = look ? -BYE : -SLOW;
          } else if (!c.on && wanted('cumulus', c, t)) {
            // (at dusk and at night they are, or are about to be, in the sky anyway: then they stay where they are)
            if (day > 0.999) { c.x = -c.w - 120 * Math.random(); c.p = 1; c.pace = 0; } else c.pace = SLOW;
            c.on = true;
          }
          if (c.pace! > 0 || !hold) ease(c, dt);
          if (!c.p && c.pace! < 0) { c.on = false; c.pace = 0; }
        });
      }

      // the others
      for (const kind of ALL) {
        const share = shareNow(kind, t), soon = shareNow(kind, t + 18 * 60000);
        if (!sets.has(kind)) {
          if (!share && !soon) continue;
          sets.set(kind, build(kind));
        }
        const K = KINDS[kind], all = sets.get(kind)!, many = kind === 'undulatus' ? ROLLS[weather] : usually(K, L.W) * making(kind) * AMOUNT[weather], n = Math.ceil(many);
        for (const c of all) {
          const f = c.form;
          c.th = (f.rank + 0.5) / n;
          const now = share >= c.th, aim = K.a * f.base * clamp(many - f.rank) * (kind === 'undulatus' && weather === 'rain' ? 0.8 : 1);
          if (look || still) {
            if (now && !c.on) { place(c, all); order(c); Object.assign(c, { on: true, p: 0, pace: look ? HELLO : SLOW }); }
            else if (now && c.pace! < 0) c.pace = HELLO;
            else if (!now && c.on && !(c.pace! < 0)) c.pace = look ? -BYE : -SLOW;
          } else if (!c.on) {
            // its picture is begun a few minutes before it sets out
            if (wanted(kind, c, t + 3 * 60000) || wanted(kind, c, t)) { if (!f.next) imagine(c); order(c); }
            if (f.next?.done && wanted(kind, c, t)) {
              const gap = Math.min(f.next.gap, L.W * 0.2);
              become(c);
              Object.assign(c, { on: true, p: 1, pace: 0, x: -c.w - 4 - Math.max(gap, reachOf(c.sprite, c.w).r), to: K.a * f.base * clamp(many - f.rank) });
              queueUp(c);
            }
          } else if (!(c.pace! < 0) && !share && !shareNow(kind, t - LATE) && !soon) c.pace = -MELT / (run / dt || 1); // still here long after its time: it melts away on its own
          if (!c.on) continue;
          if (!c.sprite) {
            if (c.pace! < 0) { rest(c); continue; }
            if (!f.next?.done) continue;
            become(c);
            c.to = K.a * f.base * clamp(many - f.rank);
          }
          if (hurry) c.p = c.pace! < 0 ? 0 : 1;
          if (c.pace! > 0 || !hold) ease(c, dt);
          if (!c.p && c.pace! < 0) { rest(c); continue; }
          c.to += (aim - c.to) * (1 - Math.exp((-dt * 3) / Math.max(1500, fade)));
          if (!still) {
            f.ph += dt / 1000;
            // a slow wandering of its own, so neighbours never keep quite the same distance
            if (!gift || !level(kind)) c.x += (0.5 * Math.cos(f.ph / 47) * s * run) / 1000;
            // on its way out: time to think of the one that comes after it, if there's to be one
            const out = ((L.W - c.x) / Math.max(0.5, c.speed)) * 1000;
            if (!f.next && c.x > L.W * 0.55 && wanted(kind, c, t + Math.max(0, out))) imagine(c);
            if (f.next) order(c);
            if (c.x > L.W + 2 + reachOf(c.sprite, c.w).l) {
              if (c.pace! < 0 || !wanted(kind, c, t)) { rest(c); continue; }
              if (f.next?.done) { const gap = f.next.gap; become(c); c.x = -c.w - 4 - Math.max(gap, reachOf(c.sprite, c.w).r); queueUp(c); }
              else { if (!f.next) imagine(c); c.x = L.W + 3 + reachOf(c.sprite, c.w).l; } // (waits out of sight until that one is ready)
            }
          }
          if (f.living && !still && day > 0.02 && !c.awake) {
            if (f.living.tick(run / 60000)) { f.ink = []; if (f.pieces) { for (const n of f.pieces) if (n) n.width = n.height = 1; f.pieces = undefined; } }
          }
          if (gift && level(kind)) c.speed = KINDS.undulatus.speed * s;
          c.a = c.to * ramp(c.p!, 0, 1) * (still ? 1 : 1 - 0.08 * (0.5 + 0.5 * Math.sin(f.ph / 31)));
        }
        if (!share && !soon && !all.some((c) => c.on)) { all.forEach(rest); sets.delete(kind); }
      }
      clouds = [];
      for (const all of sets.values()) for (const c of all) if (c.on && c.sprite) clouds.push(c);
      // what is leaving after a jump in time waits a moment for what is coming, so the sky is never emptied in between
      hold = [...sets.values()].some((all) => all.some((c) => c.on && !c.sprite)) ? Math.max(0, hold - dt) : 0;
      work(hold || (import.meta.env.DEV && skyTime.rate > 1) ? 7 : 2.5, still);
    },
    /** one of our own clouds has just gone round: does it come back? */
    round(c: Turn & { w: number; speed: number }, still: boolean) { if (c.on && (c.pace! < 0 || (!still && !wanted('cumulus', c, skyTime.now())))) Object.assign(c, { on: false, p: 0, pace: 0 }); },
    /** where a hidden sparkle sits while its own cloud is away (null: on its own cloud, as ever) */
    seat(el: HTMLElement, home: boolean): { c: FormCloud; at: [number, number] } | 'away' | null {
      const W = lent().W, now = seats.get(el);
      if (now?.c.on && now.c.sprite && now.c.x < W) return now;
      seats.delete(el);
      if (home) return null;
      const load = (c: FormCloud) => [...seats.values()].filter((o) => o.c === c).length;
      const free = clouds.filter((c) => c.p! > 0.3 && !(c.pace! < 0) && c.x < W * 0.7).sort((a, b) => load(a) - load(b) || Math.abs(a.x + a.w / 2 - W / 2) - Math.abs(b.x + b.w / 2 - W / 2));
      if (!free.length || load(free[0]) > 1) return 'away';
      const it = { c: free[0], at: ([[0.5, 0.42], [0.32, 0.54], [0.66, 0.5]] as [number, number][])[seats.size % 3] };
      seats.set(el, it);
      return it;
    },
    /** 31 May: the rolls are high up, and whatever is lower passes in front of them (how much of that, 0…1) */
    get deep() { return sets.has('undulatus') ? room : 0; },
    high: (c: { form?: { kind: Kind } }) => !!c.form && (level(c.form.kind) || c.form.kind === 'cirrus'),
    draw: (g: CanvasRenderingContext2D, c: FormCloud) => layDown(g, (c.awake && c.live?.c) || c.sprite, c.x, c.y, c.w, c.h),
    blow,
    /** the sky's colours on their undersides and tops (g is already set to land only on clouds) */
    colour(g: CanvasRenderingContext2D, s: SkyState, there: (c: FormCloud) => number) {
      const t = tones(s);
      for (const c of clouds) {
        const a = there(c), f = c.form, K = KINDS[f.kind as Drawable];
        if (a < 0.004) continue;
        // (they land only on the cloud as it is now, so a breeze needn't move them too)
        const one = (i: number, sheet: Sheet | undefined, [col, k]: [RGB, number], much: number) => {
          if (!sheet || k * much < 0.01) return;
          const ink = `rgb(${col.map((v) => Math.round(v / 2) * 2).join(',')})`;
          if (f.ink[i] !== ink) { // its own shape, in this colour
            const q = sheet.getContext('2d')!;
            q.setTransform(1, 0, 0, 1, 0, 0);
            q.globalCompositeOperation = 'source-in';
            q.globalAlpha = 1;
            q.fillStyle = ink;
            q.fillRect(0, 0, sheet.width, sheet.height);
            f.ink[i] = ink;
          }
          g.globalAlpha = Math.min(1, k * much * a);
          layDown(g, sheet, c.x, c.y, c.w, c.h);
        };
        one(0, f.top, t.top, K.top);
        one(1, f.under, t.under, K.under);
        one(2, f.shade, t.shade, 1);
      }
      g.globalAlpha = 1;
    },
  };
}
export const KIND_NAMES: Kind[] = ['cumulus', ...ALL];
export type Formations = ReturnType<typeof createFormations>;
