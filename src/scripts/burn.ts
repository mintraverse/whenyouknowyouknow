/**
 * A Little Sky to Keep: Film Edge Burn. Once in a while a little light got in along one edge of the film.
 *
 * It lives between the outer edge and the inner side of the holes, and nowhere else: its canvas IS that strip, so no blur or
 * glow can reach the sky inside, and it has faded to nothing before it gets there. It is cut by the same holes, so they
 * stay open. Painted once from the picture's seed: it never moves. Plain see-through colours, no blend modes.
 */
import type { Burn, Level } from './roll';

/** the picture in a coarse grid: how light it is (0–1, linear), and its colours (0–255) */
export interface Tone { n: number; at: Float32Array; rgb: Float32Array }
/** the strip lying down: how long, how deep the zone is, where the holes begin (px), and how many there are */
export interface Strip { L: number; zone: number; out: number; along: number; count: number }
/** a stretch of the edge with something written on it, from–to in px */
export type Span = [number, number];

export const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (t: number) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
/** a smooth wandering field between 0 and 1, about one hill to a unit */
const wander = (seed: number) => {
  const s = Math.floor(dice(seed)() * 1e9);
  const at = (i: number, j: number) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + s) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const one = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  return (x: number, y = 0) => 0.68 * one(x, y) + 0.32 * one(x * 2.13 + 9.7, y * 2.13 + 4.1);
};
/** how much light: s along the strip in holes, t across it from the outer edge (0) to the inner side of the holes (1) */
type Field = (s: number, t: number) => number;

function fieldOf(kind: 1 | 2, seed: number, count: number, wide: number): Field {
  const r = dice(seed ^ 0x1ea4), n = wander(seed ^ 0x77f1), between = (p: number, q: number) => p + (q - p) * r(), at = 50 * r();
  if (kind === 1) {
    // two to five holes long, strongest at the very edge, gone at both ends
    const half = between(1.7, 3.3), c = between(half * 0.5, count - half * 0.5), left = half * between(0.6, 1.3), right = half * between(0.6, 1.3), much = between(0.8, 1), deep = between(0.66, 0.96);
    return (s, t) => {
      const end = clamp(1 - Math.abs(s - c) / (s < c ? left : right)), k = deep * (0.3 + 0.95 * n(s * 0.7 + at)) * (0.72 + 0.28 * ease(end * 1.4)), f = clamp(1 - t / k);
      return much * ease(end * 1.45) * f ** 1.2 * (0.6 + 0.7 * n(s * 0.8 + 7, t * 1.1 + at));
    };
  }
  // light that came in through the holes and spread in the film between them: patches of it, each its own, that run into one
  // another along the edge. (never centred on a hole: it would look like a lamp in it)
  const many = Math.min(count - 1, 3 + Math.floor(r() * 4)), from = Math.floor(r() * (count - many + 0.99));
  const marks = Array.from({ length: many }, () => 0).map((_, i) => ({ at: from + i + between(-0.13, 0.13), much: r() < 0.26 ? between(0, 0.12) : between(0.3, 1), w: (0.5 - wide) * between(0.8, 1.5), y: between(0.2, 0.6), h: between(0.36, 0.62), lean: between(-0.08, 0.08), foot: between(0.3, 0.8) }));
  if (!marks.some((m) => m.much > 0.6)) marks[Math.floor(many / 2)].much = 0.85;
  return (s, t) => {
    let sum = 0;
    for (const m of marks) {
      const x = s - m.at - m.lean * (t - 0.4) + 0.16 * (n(s * 1.7 + at, t * 1.6) - 0.5), y = (t - m.y) / m.h;
      sum += m.much * (0.72 * Math.exp(-(Math.abs(x / m.w) ** 2)) * Math.exp(-(Math.abs(y) ** 2.4)) + m.foot * Math.exp(-((x / 0.62) ** 2)) * clamp(1 - t / 0.5) ** 1.5);
    }
    return Math.min(1, sum) * (0.62 + 0.7 * n(s * 1.2 + at, t * 1.5 + 3));
  };
}

// light on film: red where there's little of it, more and more yellow where there's more. Its own colours, whatever the sky
const LIGHT: Record<1 | 2, [number[], number[]]> = { 1: [[255, 88, 26], [255, 176, 84]], 2: [[252, 62, 22], [255, 142, 58]] };
/** what it takes away of the green and blue that was there */
const TAKES: Record<1 | 2, number[]> = { 1: [0, 0.3, 0.74], 2: [0, 0.38, 0.74] };
const MOST: Record<Level, Record<1 | 2, number>> = { soft: { 1: 0.56, 2: 0.52 }, standard: { 1: 0.96, 2: 0.9 } };

/**
 * paints it. `place` turns a point of the strip (px along, px from the outer edge) into one of the picture (0–1);
 * `across`: the strip lies along the top or bottom. Gives back, for each place along the strip where
 * things are written: how light the edge is with it (0–1, linear), how much of the light there is (0–1), and its colour
 */
export function paintBurn(c: HTMLCanvasElement, kind: 1 | 2, level: Level, seed: number, { L, zone, out, along, count }: Strip, across: boolean, flip: { s: boolean; t: boolean }, written: Span[], tone: Tone | null, place: (s: number, t: number) => [number, number]) {
  const k = Math.min(1, 1100 / L), A = Math.max(2, Math.round(L * k)), B = Math.max(2, Math.round(zone * k)), W = c.width = across ? A : B, H = c.height = across ? B : A;
  const field = fieldOf(kind, seed, count, along / 2 / (L / count)), g = c.getContext('2d')!, img = g.createImageData(W, H), d = img.data;
  const n = tone?.n ?? 1, grid = tone?.rgb ?? new Float32Array([90, 120, 170]), under = [0, 0, 0];
  const look = (px: number, py: number) => {
    const x = Math.min(n - 1, Math.max(0, px * n - 0.5)), y = Math.min(n - 1, Math.max(0, py * n - 0.5)), i = Math.floor(x), j = Math.floor(y), i2 = Math.min(n - 1, i + 1), j2 = Math.min(n - 1, j + 1), u = x - i, v = y - j;
    for (let q = 0; q < 3; q++) under[q] = (grid[(j * n + i) * 3 + q] * (1 - u) + grid[(j * n + i2) * 3 + q] * u) * (1 - v) + (grid[(j2 * n + i) * 3 + q] * (1 - u) + grid[(j2 * n + i2) * 3 + q] * u) * v;
  };
  const lin = (x: number) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4, lum = (q: number[]) => 0.2126 * lin(q[0]) + 0.7152 * lin(q[1]) + 0.0722 * lin(q[2]);
  // how light this edge of the sky is: at night a good deal less of it
  let sum = 0; for (let i = 0; i < 24; i++) { look(...place(((i + 0.5) / 24) * L, zone * 0.4)); sum += lum(under); }
  const most = MOST[level][kind] * (0.42 + 0.58 * clamp((Math.sqrt(sum / 24) - 0.06) / 0.34)), [low, high] = LIGHT[kind], takes = TAKES[kind];
  const soft = (L / count) * 1.6, thin = new Float32Array(A), seen = new Float32Array(A), rows = new Float32Array(A), much = new Float32Array(A);
  for (let i = 0; i < A; i++) { const s = (i + 0.5) / k; for (const [a, b] of written) thin[i] = Math.max(thin[i], ease(Math.min(s - a, b - s) / soft + 1)); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let i = across ? x : y, j = across ? y : x; if (flip.s) i = A - 1 - i; if (flip.t) j = B - 1 - j;
    const s = (i + 0.5) / k, dist = (j + 0.5) / k, t = dist / zone;
    look(...place(s, dist));
    // (gone well before the inner side. Where something is written there is less of it: it can still be read)
    const v = clamp(field((s / L) * count, t)) * ease((0.95 - t) / 0.56) * (1 - 0.3 * thin[i]), to = [under[0], under[1], under[2]];
    if (v > 0.002) {
      const m = v * most, mix = Math.min(1, v * 1.15), first = Math.min(1, most * v ** 0.78), o = (y * W + x) * 4; let al = 0;
      for (let q = 0; q < 3; q++) {
        const from = under[q], left = from * (1 - m * takes[q]);
        to[q] = left + (low[q] + (high[q] - low[q]) * mix) * (q ? m : first) * (1 - left / 255); // (red gets in first: between blue and amber there's rose, not grey)
        al = Math.max(al, to[q] > from ? (to[q] - from) / (255 - from + 0.01) : (from - to[q]) / (from + 0.01));
      }
      al = Math.min(1, al * 1.04 + 0.002);
      for (let q = 0; q < 3; q++) d[o + q] = under[q] + (to[q] - under[q]) / al;
      d[o + 3] = al * 255;
    }
    if (dist < out * 0.85) { seen[i] += lum(to); much[i] += v * most; rows[i]++; }
  }
  g.putImageData(img, 0, 0);
  const here = (s: number) => Math.min(A - 1, Math.max(0, Math.floor(s * k)));
  return { light: (s: number) => seen[here(s)] / (rows[here(s)] || 1), much: (s: number) => much[here(s)] / (rows[here(s)] || 1), hue: high };
}

/** reads the light once from the copy on the screen (24 × 24 points); the file isn't touched */
export function toneOf(c: HTMLCanvasElement): Tone | null {
  try {
    const n = 24, s = document.createElement('canvas'); s.width = s.height = n;
    const g = s.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data, at = new Float32Array(n * n), rgb = new Float32Array(n * n * 3), lin = (x: number) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    for (let i = 0; i < n * n; i++) at[i] = 0.2126 * lin(d[4 * i]) + 0.7152 * lin(d[4 * i + 1]) + 0.0722 * lin(d[4 * i + 2]);
    for (let i = 0; i < n * n * 3; i++) rgb[i] = d[Math.floor(i / 3) * 4 + (i % 3)];
    return { n, at, rgb };
  } catch { return null; }
}
