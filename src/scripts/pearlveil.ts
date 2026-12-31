/**
 * The veil of 1 January: a wide, thin sheet of mother-of-pearl over the whole sky, woven like silk (Mintra + พี่เมฆ, 2026-12-30).
 * When it is there, and in what light, nacreous.ts says; here it is made and painted.
 *
 * Not a gradient over the picture. First there is a cloud: long thin sheets on one slow wave, each with a crisp lower margin
 * and dissolving upwards, over a film of blue-grey. Then its colour is read off the cloud's own thickness, the way the real
 * ones get theirs (tiny ice crystals of much the same size, each thickness and angle to the sun its own colour). So the
 * colours run along the margins and round the folds, and where the cloud is even, or thin, there's pearl, grey, or sky.
 *
 * Every place keeps four numbers: how much cloud, how much of it lies in shade, which colour, how much colour. They are worked
 * out a little in each frame. The picture is painted from those for the light of the minute: the same folds have a hint of
 * colour at noon, all of it at sunrise and sunset, and only a thread of silver in the grey hours before and after.
 *
 * Its look was chosen by Mintra + พี่เมฆ: leave the numbers, and the order in which the dice are thrown, alone.
 */
import type { RGB, SkyState } from './sky';
import { sunAt } from './sunway';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const dice = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** smooth unevenness, about -1…1, without end in any direction */
function terrain(r: () => number) {
  const g = Float32Array.from({ length: 1024 }, () => r() * 2 - 1), k = Math.floor(r() * 1024);
  const at = (i: number, j: number) => g[(Math.imul(i, 57) + Math.imul(j, 131) + k) & 1023];
  const one = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  const f = (x: number, y: number) => (one(x, y) + 0.5 * one(x * 2.03 + 7, y * 2.03 + 3)) / 1.1;
  /** the same, for a whole row of places: what only depends on the column is worked out once (to the last digit the same numbers) */
  const across = (w: number, x: (c: number) => number) => {
    const I = new Int32Array(w * 4), E = new Float64Array(w * 2), T = new Float64Array(w * 4), R = [NaN, NaN];
    for (let c = 0; c < w; c++) for (let q = 0; q < 2; q++) {
      const X = q ? x(c) * 2.03 + 7 : x(c), i = Math.floor(X), a = X - i;
      I[c * 4 + q * 2] = Math.imul(i, 57) + k; I[c * 4 + q * 2 + 1] = Math.imul(i + 1, 57) + k; E[c * 2 + q] = a * a * a * (a * (a * 6 - 15) + 10);
    }
    let v0 = 0, v1 = 0;
    const ease = (b: number) => b * b * b * (b * (b * 6 - 15) + 10);
    return {
      /** somewhere in the column */
      at(c: number, y: number) {
        let j = Math.floor(y), v = ease(y - j), J = Math.imul(j, 131), K = Math.imul(j + 1, 131), a = I[c * 4], b = I[c * 4 + 1], u = E[c * 2];
        let p = g[(a + J) & 1023], q = g[(a + K) & 1023], m = p + (g[(b + J) & 1023] - p) * u, n = q + (g[(b + K) & 1023] - q) * u;
        const first = m + (n - m) * v;
        y = y * 2.03 + 3; j = Math.floor(y); v = ease(y - j); J = Math.imul(j, 131); K = Math.imul(j + 1, 131); a = I[c * 4 + 2]; b = I[c * 4 + 3]; u = E[c * 2 + 1];
        p = g[(a + J) & 1023]; q = g[(a + K) & 1023]; m = p + (g[(b + J) & 1023] - p) * u; n = q + (g[(b + K) & 1023] - q) * u;
        return (first + 0.5 * (m + (n - m) * v)) / 1.1;
      },
      /** only the broad half of it, in half the time: for threads so fine that the rest would never be seen */
      one(c: number, y: number) {
        const j = Math.floor(y), v = ease(y - j), J = Math.imul(j, 131), K = Math.imul(j + 1, 131), a = I[c * 4], b = I[c * 4 + 1], u = E[c * 2];
        const p = g[(a + J) & 1023], q = g[(a + K) & 1023], m = p + (g[(b + J) & 1023] - p) * u, n = q + (g[(b + K) & 1023] - q) * u;
        return m + (n - m) * v;
      },
      /** the row all the columns are in now, for `here` */
      row(y: number) {
        for (let q = 0; q < 2; q++) {
          const Y = q ? y * 2.03 + 3 : y, j = Math.floor(Y);
          if (q) v1 = ease(Y - j); else v0 = ease(Y - j);
          if (R[q] === j) continue;
          R[q] = j;
          for (let c = 0; c < w; c++) for (let z = 0; z < 2; z++) { const J = Math.imul(j + z, 131), p = g[(I[c * 4 + q * 2] + J) & 1023]; T[c * 4 + q * 2 + z] = p + (g[(I[c * 4 + q * 2 + 1] + J) & 1023] - p) * E[c * 2 + q]; }
        }
      },
      here(c: number) { const n = c * 4; return (T[n] + (T[n + 1] - T[n]) * v0 + 0.5 * (T[n + 2] + (T[n + 3] - T[n + 2]) * v1)) / 1.1; },
    };
  };
  return Object.assign(f, { across });
}

/** C+'s own colours, in the order thickness brings them, with pearl between, so that no rainbow ever runs its whole length */
const ORDER: RGB[] = [[255, 242, 240], [255, 222, 190], [255, 202, 168], [255, 184, 206], [226, 176, 232], [194, 168, 250], [196, 200, 252], [154, 216, 246], [140, 236, 220], [206, 246, 226]];
/** the same places by day, for a hint of colour: blush, lavender and mint, with a warm breath of pearl between them */
const DAY: RGB[] = [[255, 244, 240], [255, 230, 212], [255, 206, 206], [255, 170, 196], [234, 170, 228], [188, 156, 250], [212, 200, 252], [238, 246, 250], [172, 238, 218], [212, 246, 232]];
const hueAt = (p: number, of: RGB[]): RGB => { const x = (p - Math.floor(p)) * of.length, i = Math.floor(x); return mix3(of[i], of[(i + 1) % of.length], ramp(x - i, 0, 1)); };

/** in the grey hours only some threads of a fold show: which, by the same thickness that gives them their colour by day */
const GLINT = Float32Array.from({ length: 256 }, (_, i) => 0.28 + 0.72 * (0.5 + 0.5 * Math.cos((i / 256) * Math.PI * 4)) ** 1.5);

/** ramps over the four numbers (0-255 each), worked out once: this is asked for every place in the sky, each time the light changes */
const steps = (a: number, z: number) => Float64Array.from({ length: 256 }, (_, i) => ramp(i / 255, a, z));
const FOLD = steps(0.3, 0.72), DULL = steps(0.25, 0.9), RICH = steps(0.32, 0.85), THICK = steps(0.52, 0.94), KEEN = steps(0.38, 0.9), BRIGHT = Float64Array.from({ length: 256 }, (_, i) => ramp(1 - i / 255, 0.25, 0.9));

const SHEETS = 5, FROM = 0.02, TO = 0.86, COVER = 0.4, FILM = 0.55, MUCH = 0.95, CYCLES = 1.5, HINT = 0.86; // (thick: 0.18-0.4 of the sky's height)
/** how strong it is at its brightest */
const STRONG = 0.95;

/**
 * Living Silk (Mintra + พี่เมฆ, 2026-12-31). The same cloud, whose folds slowly bend a little more or ease again, each place at its
 * own pace and some hardly at all: nothing to see in ten seconds, a small change in three minutes. Only the cloud's thickness is
 * changed; its colours follow by themselves. The new shape is worked out a little in each frame, in good time, and what shows is
 * always on its way from one shape to the next, a pixel or two away. Where frames run late it takes its time, or rests.
 *
 * on: false is the veil as it was before, one shape that only drifts (P0). The rest is for the local preview (dev-aurora.ts).
 */
export const silk = { on: true, speed: 1, now: { f: 0, m: 0, gap: 0, took: 0, sip: 0, made: 0, late: 0, ease: 0, pace: 0 } };
/** how far the folds go, and how fast */
const AMOUNT = 1.2, TEMPO = 1.5;

interface Spot { x: number; y: number; rx: number; ry: number; a: number; target: number }
/** a veil this wide also grows thinner behind the words in the middle, while there are any, and behind the time. (on: it is up there
 *  now, so page.ts looks where they are; lost: it couldn't be made, so sky.ts lets the usual clouds stay) */
export const rooms = { on: false, lost: false, words: { x: 0, y: 0, rx: 0, ry: 0, a: 0, target: 0 }, dial: { x: 0, y: 0, rx: 0, ry: 0, a: 0, target: 0 } };
/** what the sky lends it for a frame */
export interface Lent { W: number; H: number; dt: number; still: boolean; clear: Spot; line: Spot }
interface Tile { n: number; m: number; data: Uint8Array; img: ImageData | null; pic: HTMLCanvasElement; ready: boolean; ink: string; row: number; job: Generator<void, void> | null }
interface Layer { x: number; speed: number; tiles: Tile[]; next: Tile[]; later: Tile[]; at: (x0: number, w: number, k: number, m?: number) => { row: (y: number) => void; at: (i: number, o: Float32Array) => void } }
/** how much of it is there, how much colour, how much of the one last warm colour, and how much of it is only silver */
type Light = (h: number) => { a: number; p: number; last: number; silver: number };

const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

export function createVeil(seed: number, lightAt: Light) {
  let W0 = 0, H0 = 0, k = 1, tw = 0, th = 0, layers: Layer[] = [], seen = 0, age = 0, sheet = canvasOf(1, 1), drawnAt = -1e9, spare = 7, old: HTMLCanvasElement | null = null;
  const LAP = 3; // (each piece begins a little early and goes a little on, under its neighbours)

  /**
   * One layer of the veil, without an end to the left or the right. The threads, from broad to fine, all lie along one flow, and
   * each size is pushed aside a little by the one above it: they part, meet again, and never lie side by side at an even
   * distance. The ends of the sheets run out long and thin, into the open sky or past the edge of the window.
   */
  function layer(i: number, W: number, H: number): Layer {
    const r = dice(seed * 7919 + i * 104729 + 17), b = (a: number, c: number) => a + r() * (c - a);
    const L = clamp(W * 0.78, 520, 1100), calm = clamp((L / H) / 1.15, 0.5, 1), far = i === 0; // (a narrow screen sees a smaller part of it, not a squeezed one)
    const bend = terrain(r), warp = terrain(r), curl = terrain(r), hair = terrain(r), slow = terrain(r), tint = terrain(r), rest = terrain(r), gone = terrain(r), film = terrain(r), per = terrain(r);
    const n = SHEETS, span = TO - FROM;
    const sheets = Array.from({ length: n }, (_, j) => ({
      y: FROM + span * ((j + 0.55 + b(-0.38, 0.38)) / n) + 0.06, own: b(0, 900), th: b(0.18, 0.4), soft: r() < 0.45 ? b(0.045, 0.09) : b(0.014, 0.034), a: b(0.62, 1), pace: b(0.45, 0.95), miss: b(-0.5, 0.1),
    }));
    const z = dice(seed * 4801 + i * 60013 + 5), broad = terrain(z), strand = terrain(z), fibre = terrain(z), crispy = terrain(z);
    const o2 = dice(seed * 6151 + i * 40503 + 29), calmer = terrain(o2), bendy = terrain(o2), curly = terrain(o2), stretch = terrain(o2);
    const phase = b(0, 1), swing = b(0.07, 0.11) * calm, lead = b(0.8, 1.15), hang = b(0, 6.28);
    return {
      x: b(0, 40) * L, speed: (far ? 0.42 : 0.72) * clamp(W / 1200, 0.55, 1.25) * b(0.9, 1.1), tiles: [], next: [], later: [],
      at(x0, w, kk, m = 0) {
        // what only changes from left to right is worked out once for each column
        const grow = m ? AMOUNT * ramp(m, 0, 110) : 0;
        const cols = Math.ceil(w), U = new Float32Array(cols), F = new Float32Array(cols), S = sheets.map(() => ({ e: new Float32Array(cols), t: new Float32Array(cols), s: new Float32Array(cols), a: new Float32Array(cols) }));
        for (let c = 0; c < cols; c++) {
          const u = U[c] = (x0 + c / kk) / L;
          F[c] = swing * (bend(u * 0.5, 0.5) + 0.35 * Math.sin(u * 1.5 + hang));
          sheets.forEach((q, j) => {
            const s = S[j], end = per(u * 0.95 + q.own, 17.5), m = q.miss - COVER;
            s.e[c] = q.y + 0.075 * calm * per(u * q.pace * 1.3 + q.own, 1.5) + 0.016 * calm * per(u * 3.4 + q.own, 5.5);
            s.t[c] = q.th * (0.8 + 0.7 * per(u * 1.2 + q.own, 9.5));
            s.s[c] = (q.soft + 0.014) * (1.15 + 2.6 * ramp(per(u * 1.3 + q.own, 13.5), -0.15, 0.6));
            s.a[c] = q.a * (0.86 * ramp(end, m - 0.36, m + 0.42) + 0.16 * ramp(end, m - 0.95, m - 0.1)); // (a long thin end, a little beyond where the piece would stop)
            if (m) { // (the whole sheet a little wider or narrower here, its edge a little higher or lower)
              s.e[c] += grow * 0.022 * calm * stretch(u * 0.9 + q.own + m * 0.0011, 3.5 + m * 0.0037);
              s.t[c] *= 1 + grow * 0.24 * stretch(u * 0.8 + q.own - m * 0.0013, 23.5 + m * 0.0031);
            }
          });
        }
        // what lives: where it hardly does, where a fold bends more or eases, and the finer curl of a margin
        const Calm = m ? calmer.across(cols, (c) => U[c] * 0.75) : null, Bend = m ? bendy.across(cols, (c) => U[c] * 0.95 + m * 0.0014) : null, Curly = m ? curly.across(cols, (c) => U[c] * 2.1 - m * 0.0019) : null;
        // (along the wind the threads slip a little through the cloud, and back)
        const slip = (c: number) => (m ? grow * 0.11 * stretch(U[c] * 0.55 + 60, 41.5 + m * 0.0034) : 0);
        const Warp = warp.across(cols, (c) => U[c] * 1.15), Curl = curl.across(cols, (c) => U[c] * 2.6), Hair = hair.across(cols, (c) => U[c] * 3);
        const Silk = sheets.map((q) => hair.across(cols, (c) => U[c] * 0.8 + q.own));
        const Broad = broad.across(cols, (c) => U[c] * 0.6), Strand = strand.across(cols, (c) => U[c] * 0.72 + slip(c)), Fibre = fibre.across(cols, (c) => U[c] * 1.05 + slip(c) * 1.46), Crisp = crispy.across(cols, (c) => U[c] * 0.9);
        const Gone = gone.across(cols, (c) => U[c] * 0.55), Film = film.across(cols, (c) => U[c] * 0.8), Slow = slow.across(cols, (c) => U[c] * 0.9), Tint = tint.across(cols, (c) => U[c] * 2), Rest = rest.across(cols, (c) => U[c] * 1), Tint2 = tint.across(cols, (c) => U[c] * 0.9 + 40);
        let v = 0;
        const S5 = new Float64Array(5); // (the broadest unevennesses hardly differ from one column to the next: while it moves, every other column does)
        const row = (y: number) => { v = y / H; Warp.row(v * 2.6); Curl.row(v * 7); Hair.row(v * 30); Crisp.row(v * 3.4); if (m) { Calm!.row(v * 1.9); Bend!.row(v * 2.3 + m * 0.0042); Curly!.row(v * 5.2 - m * 0.0052); } };
        return { row, at: (c, o) => {
          let more = 0, curl2 = 0, push = 0;
          if (m) { const live = grow * (0.06 + 0.94 * ramp(Calm!.here(c), -0.3, 0.32)), e = Bend!.here(c), g = Curly!.here(c); more = live * 0.42 * e; curl2 = live * 1 * g; push = live * calm * (0.0185 * e + 0.0075 * g); }
          const vw = v + F[c] + 0.085 * calm * Warp.here(c) * (1 + more) + 0.022 * Curl.here(c) * (1 + curl2) + push;
          // the threads: broad, middling and fine, each carried along by the one before; and where they lie open, or melt together
          const f1 = Broad.at(c, vw * 6), f2 = Strand.at(c, vw * 16 + 0.9 * f1), crisp = ramp(Crisp.here(c), -0.44, 0.3), f3 = crisp > 0.01 ? Fibre.one(c, vw * 54 + 1.2 * f2) : 0;
          const t2 = ramp(f2, -0.75, 0.7) - 0.52, t3 = ramp(f3, -0.7, 0.65) - 0.52;
          const fray = 0.004 * Hair.here(c) + 0.008 * f1 + crisp * (0.02 * f2 + 0.006 * f3);
          // how thick: the sheets on top of one another
          let A = 0, lit = 0, thick = 0;
          for (let j = 0; j < n; j++) {
            const q = S[j], d = q.e[c] - vw + fray;
            if (d <= 0) continue;
            const t = q.t[c];
            if (d >= t) continue;
            const s = d / t, cover = ramp(d, 0, q.s[c]) * (1 - ramp(s, 0.05, 1)) * q.a[c];
            if (cover < 0.002) continue;
            const even = 1.02 + 0.4 * Silk[j].one(c, d * 11 + 0.6 * f1), silk = even + crisp * (0.85 * t2 + 0.7 * t3);
            const a = cover * Math.max(0, silk);
            A += a; thick += cover * even; lit += a * (1 - 0.55 * s);
          }
          // the film they lie in, and where the whole veil thins out: low over the horizon, and in places
          const wide = 1 - ramp(vw, TO - 0.12, TO + 0.1), open = ramp((!m || !(c & 1) ? S5[0] = Gone.at(c, vw * 1.9) : S5[0]), -0.62 - COVER, 0.12 - COVER);
          // threads in the open sky between, that come from nowhere and go nowhere
          const stray = wide * open * crisp * ramp(f1, -0.1, 0.6) * Math.max(0, t2 + 0.5 * t3) * 0.62;
          A += stray; thick += stray; lit += stray * 0.8;
          const f = FILM * wide * open * (0.72 + 0.5 * (!m || !(c & 1) ? S5[1] = Film.at(c, vw * 5) : S5[1]) + 0.25 * t2) * (far ? 1 : 0.35);
          const whole = A * MUCH * lerp(0.35, 1, open);
          const a = 1 - Math.exp(-(1.95 * whole + Math.max(0, f)));
          // the colour: read off the thickness, on a slow slant of its own
          const ph = phase + CYCLES * 0.62 * (0.55 * thick + 0.45 * A) + 0.55 * (!m || !(c & 1) ? S5[2] = Slow.at(c, vw * 2.4) : S5[2]) + 0.7 * vw + 0.1 * f1 + 0.07 * Tint.at(c, vw * 9);
          const some = lead * (0.42 + 0.58 * ramp((!m || !(c & 1) ? S5[3] = Rest.at(c, vw * 2.8) : S5[3]), -0.6, 0.05)) * (0.95 + 0.35 * (!m || !(c & 1) ? S5[4] = Tint2.at(c, vw * 3.4) : S5[4]));
          const shine = clamp(1.42 * lit * (1 + crisp * (0.5 * t2 + 0.4 * t3)));
          o[0] = a; o[1] = 1 - ramp(shine, 0.02, 0.42); o[2] = ph; o[3] = clamp(some * (0.5 + 0.5 * ramp(shine, 0.02, 0.3)));
        } };
      },
    };
  }

  function* make(l: Layer, t: Tile) {
    const w = Math.ceil(tw * k) + LAP * 2, h = th, at = l.at(t.n * tw - LAP / k, w, k, t.m), o = new Float32Array(4), r = dice(t.n * 31 + seed);
    for (let y = 0; y < h; y++) {
      at.row(y / k);
      for (let c = 0; c < w; c++) {
        at.at(c, o);
        const p = (y * w + c) * 4;
        t.data[p] = clamp(o[0]) * 255 + r() * 0.99; t.data[p + 1] = clamp(o[1]) * 255; t.data[p + 2] = (o[2] - Math.floor(o[2])) * 256; t.data[p + 3] = o[3] * 255;
      }
      if (y % 3 === 2 || t.m) yield;
    }
  }
  const fresh = (l: Layer, n: number, m = 0): Tile => {
    const w = Math.ceil(tw * k) + LAP * 2, t: Tile = { n, m, data: new Uint8Array(w * th * 4), img: null, pic: canvasOf(w, th), ready: false, ink: '', row: 0, job: null };
    t.job = make(l, t);
    return t;
  };
  const drop = (t: Tile) => { t.pic.width = t.pic.height = 1; };
  const end = () => { layers.forEach((l) => [l.tiles, l.next, l.later].forEach((s) => s.forEach(drop))); layers = []; mA = mB = mC = m = f = pace = began = 0; share = null; mix.width = mix.height = 1; sheet.width = sheet.height = 1; W0 = 0; if (old) old.width = old.height = 1; old = null; };

  /** the light of this minute, as numbers */
  const table = new Float32Array(256 * 3), plain = new Float64Array(256 * 3); // (each colour; and white to shade)
  let ink = '', by: RGB = [255, 255, 255], dim: RGB = [150, 165, 190], P = 0, noon = 0, grey = 0, silver: RGB = [200, 206, 226], last = 0, warmth = 0, sunX = 0;
  function mood(s: SkyState, W: number) {
    const Lt = lightAt(s.hour), low = Math.max(ramp(s.hour, 15.6, 17.8), 1 - ramp(s.hour, 6.2, 8.2)), dusk = ramp(s.hour, 15.6, 17.8) * (1 - 0.55 * ramp(s.hour, 18.15, 18.75));
    // (its white has a breath of blush in it: C+'s cream, spread this wide over the deep blue, turned to khaki)
    // (as C+: the first light is cool, the evening peach, and the twilight mint and lavender again)
    by = mix3(mix3([255, 255, 255], s.cTop, 0.35), mix3([249, 248, 251], [255, 236, 238], dusk), low);
    // in the shade a cloud has the sky's own colour, greyer and a little lighter
    const g = (s.mid[0] + s.mid[1] + s.mid[2]) / 3;
    dim = mix3(mix3(s.mid, [g, g, g + 6], 0.42), [214, 214, 226], lerp(0.55, 0.3, low));
    P = Lt.p; last = Lt.last;
    // by day, when the light has nearly no colour left for them (and not before): how far the folds may keep a little of it
    noon = Lt.last < 0.01 ? 1 - ramp(P, 0.12, 0.34) : 0; warmth = 0.13 * low + 0.18 * dusk; sunX = sunAt(s.hour, W, 0).x;
    // the angle to the sun, and time: the same place slips slowly along to its neighbour's colour
    const turn = 0.16 * Math.sin((s.hour - 12) * 0.9) + 0.05 * Math.sin(age / 95000);
    // before the first colour and after the last: the same cloud with no colour left, a thread of silver here and there in the sky's own blue
    grey = Lt.silver ? Lt.silver / (Lt.silver + Lt.a) : 0; silver = mix3(s.mid, [212, 216, 236], 0.78);
    const was = ink;
    ink = `${by.map((v) => Math.round(v / 2))}|${dim.map((v) => Math.round(v / 3))}|${Math.round(P * 50)}|${Math.round(last * 40)}|${Math.round(turn * 160)}|${Math.round(sunX / 30)}${grey ? `|${Math.round(grey * 60)}|${silver.map((v) => Math.round(v / 3))}` : ''}`;
    if (ink !== was) for (let i = 0; i < 256; i++) { const c = noon ? mix3(hueAt(i / 256 + turn, ORDER), hueAt(i / 256 + turn, DAY), noon) : hueAt(i / 256 + turn, ORDER); table[i * 3] = c[0]; table[i * 3 + 1] = c[1]; table[i * 3 + 2] = c[2]; }
  }
  /** some rows of a piece, in the light there is. (It's shown when all of it is done, in one go: handed over a few rows at a time,
   *  dozens of times in a frame, it made the screen stumble while the sun was dragged quickly) */
  function tintRows(l: Layer, t: Tile, rows: number, own = true) {
    const w = t.pic.width, a = t.row, z = Math.min(th, a + rows);
    if (own) t.img ??= new ImageData(w, th); else if (!share || share.width !== w || share.height !== th) share = new ImageData(w, th);
    const img = own ? t.img! : share!, d = img.data, x0 = t.n * tw - LAP / k - l.x, R0 = W0 * 0.5;
    for (let i = 0; i < 256; i++) for (let q = 0; q < 3; q++) plain[i * 3 + q] = by[q] + (dim[q] - by[q]) * (i / 255);
    for (let y = a; y < z; y++) {
      const dy = (th * 1.15 - y) / k;
      for (let c = 0, p = y * w * 4; c < w; c++, p += 4) {
        const A = t.data[p], dark = t.data[p + 1], rich = t.data[p + 3];
        if (!A) { d[p + 3] = 0; continue; } // (open sky)
        const shade = dark / 255, e = t.data[p + 2] * 3, fold = !noon ? 0 : noon * HINT * FOLD[A] * (1 - DULL[dark]) * RICH[rich], m = Math.min(1, (rich / 255) * P + fold);
        const dx = x0 + c / k - sunX, near = warmth ? warmth * Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / (R0 * 1.5)) : 0;
        let R = plain[dark * 3], G = plain[dark * 3 + 1], B = plain[dark * 3 + 2];
        const lum = 1 - 0.3 * shade; // (colour in the shade stays, only deeper)
        const r0 = R, g0 = G, b0 = B;
        R += (table[e] * lum - R) * m; G += (table[e + 1] * lum - G) * m; B += (table[e + 2] * lum - B) * m;
        if (fold) { const lost = (0.21 * (r0 - R) + 0.72 * (g0 - G) + 0.07 * (b0 - B)) * noon * 0.8; if (lost > 0) { R += lost; G += lost; B += lost; } } // (a colour in the fold, never a darker cloud)
        R += (255 - R) * near; G += (222 - G) * near; B += (190 - B) * near;
        if (last > 0) { const q = 0.8 * last * (1 - 0.45 * shade); R += (226 - R) * q; G += (164 - G) * q; B += (168 - B) * q; }
        // (so much of the sky comes through where it's thin that the colour needs to be a little purer there, as in C+; no lighter)
        const l = 0.21 * R + 0.72 * G + 0.07 * B, q = 1 + 0.6 * m * (1 - A / 300);
        d[p] = l + (R - l) * q; d[p + 1] = l + (G - l) * q; d[p + 2] = l + (B - l) * q; d[p + 3] = A * (1 - 0.75 * last * shade); // (the shade goes first: the last light stays on the folds)
        if (grey) { // (only where a fold is thick enough to catch what light there is; the rest is sky again)
          const on = (0.2 + 0.8 * THICK[A]) * BRIGHT[dark] * (0.2 + 0.8 * KEEN[rich]) * GLINT[t.data[p + 2]];
          d[p] += (silver[0] - d[p]) * grey; d[p + 1] += (silver[1] - d[p + 1]) * grey; d[p + 2] += (silver[2] - d[p + 2]) * grey; d[p + 3] *= 1 - grey * (1 - on);
        }
      }
    }
    t.row = z;
    if (z === th) { t.pic.getContext('2d')!.putImageData(img, 0, 0); t.row = 0; t.ink = busy; }
  }
  let busy = '', lit = -1, leap = false;
  // the shape now, the next one and the one after it: the moments they were worked out for (seconds of the cloud's own time)
  let m = 0, mA = 0, mB = 0, mC = 0, f = 0, began = 0, pace = 0, ease = 1.5, took = 0, gapNow = 0, share: ImageData | null = null;
  const mix = canvasOf(1, 1);
  const has = (l: Layer, set: Tile[], a: number, z: number) => { for (let n = a; n <= z; n++) if (!set.some((t) => t.n === n && t.ready && t.ink === ink && !t.row)) return false; return true; };
  const seenOf = (l: Layer, W: number): [number, number] => [Math.floor(l.x / tw), Math.floor((l.x + W) / tw)];
  /** one shape on: the next is now, the one after it is next */
  function on() {
    for (const l of layers) { l.tiles.forEach((t) => { const n = l.next.find((q) => q.n === t.n); if (n && !n.img) n.img = t.img; drop(t); }); l.tiles = l.next; l.next = l.later; l.later = []; }
    mA = mB; mB = mC; mC = 0;
  }
  function live(W: number, dt: number, fast: boolean, quiet: boolean) {
    const speed = silk.speed, quick = fast || speed > 1, now = performance.now(), least = quick ? Math.max(0.4, 9 / speed) : 10, gap = clamp(gapNow || least, least, 90);
    // (as much as the frames have to spare: a tired phone gets a slower cloud, never a stumbling sky)
    ease = dt > 25 ? Math.max(0.4, ease * 0.5) : dt > 18.5 ? Math.max(0.4, ease - 0.15) : Math.min(3, ease + 0.02);
    // (two shapes never lie further apart than this, however long one takes to make)
    const far = Math.min(gap * TEMPO, 27) * Math.max(1, speed);
    if (leap) { // (the sun is being dragged: one shape only, the nearest, so that nothing is painted twice)
      if (mB && m > (mA + mB) / 2 && layers.every((l) => { const [a, z] = seenOf(l, W); for (let n = a; n <= z; n++) if (!l.next.some((t) => t.n === n && t.ready)) return false; return true; })) on();
      m = mA; f = 0; began = 0; return;
    }
    if (!mB) { mB = mA + (mA ? far : 9); began = now; }
    let newOnes = 0;
    const span = (s: 'next' | 'later', at: number) => {
      let all = true;
      for (const l of layers) {
        const [a, z] = seenOf(l, W);
        l[s] = l[s].filter((t) => (t.n >= a - 1 && t.n <= z) || (drop(t), false));
        for (const q of l.tiles) if (!l[s].some((t) => t.n === q.n) && (quick || !newOnes++)) l[s].push(fresh(l, q.n, at));
        if (!has(l, l[s], a, z)) all = false;
      }
      return all;
    };
    const ready = span('next', mB), till = now + (quick ? 14 : ease);
    if (ready && !mC) { made(); mC = mB + far; began = now; }
    const after = mC ? span('later', mC) : false;
    // the making: first what is needed first, one piece at a time
    if (quiet) for (const s of ['next', 'later'] as const) for (const l of layers) for (const t of [...l[s]].sort((p, q) => q.n - p.n)) {
      while (t.job && performance.now() < till) if (t.job.next().done) { t.job = null; if (import.meta.env.DEV) silk.now.made++; }
      if (t.job) continue;
      if (t.ink !== ink && performance.now() < till) { if (!t.row) busy = ink; do tintRows(l, t, 6, false); while (t.row && performance.now() < till); if (t.row) return step(ready, after); }
      if (!t.row && t.ink) t.ready = true;
    }
    step(ready, after);
    function made() { if (!began) return; took = (performance.now() - began) / 1000; gapNow = clamp(took * 1.3, least, 90); began = 0; }
    function step(ready: boolean, after: boolean) {
      if (import.meta.env.DEV) Object.assign(silk.now, { sip: Math.max(silk.now.sip, performance.now() - now), took, gap: gapNow, ease, pace });
      if (after) made();
      if (!ready) return;
      // (never up to the next shape before the one after it is there: rather a little slower for a while)
      const want = after ? Math.min(speed, (speed * far) / (gap * TEMPO * Math.max(1, speed))) : Math.min(speed, (mB - m) / TEMPO / Math.max(0.4, took * 1.15 - (began ? (now - began) / 1000 : 0)));
      pace += (want - pace) * Math.min(1, dt / 1500);
      m += (dt / 1000) * pace * TEMPO;
      if (m >= mB) { if (after) on(); else { m = mB; if (import.meta.env.DEV) silk.now.late++; } }
      f = clamp((m - mA) / (mB - mA));
      if (import.meta.env.DEV) { silk.now.m = m; silk.now.f = f; }
    }
  }

  return {
    /** local preview only: pieces still being made */
    get waiting() { return !layers.length ? 1 : layers.reduce((n, l) => n + l.tiles.filter((t) => !t.ready).length, 0); },
    end,
    draw(g: CanvasRenderingContext2D, s: SkyState, { W, H, dt, still, clear, line }: Lent, here: number, fast: boolean) { // (fast: local preview only, all of it at once)
      if (W0 !== W || Math.abs(H0 - H) > 120 || !layers.length) { // (a phone's address bar coming and going is no new window)
        // (a phone turned round: the veil there was stays, fitted to the new window, until its new one is ready)
        const was = seen > 0.5 || !old ? (seen > 0.5 && layers.length ? sheet : null) : old;
        if (was === sheet) sheet = canvasOf(1, 1); else if (was) old = null;
        end(); old = was;
        W0 = W; H0 = H; k = W < 700 ? 0.8 : clamp(620 / W, 0.32, 0.56); tw = Math.ceil((W * 0.62) * k) / k; th = Math.ceil(Math.min(1, TO + 0.16) * H * k);
        layers = [layer(0, W, H), layer(1, W, H)]; seen = 0;
        sheet = canvasOf(W * k, th);
      }
      // the first of it a little quicker (the sky is waiting): as much as each frame has to spare, and less at once when frames run late
      if (dt > 0) spare = dt < 18.5 ? Math.min(11, spare + 0.25) : Math.max(7, spare - 1);
      const till = performance.now() + (fast ? 60 : seen ? 2.5 : spare);
      if (!still) { age += dt * silk.speed; for (const l of layers) l.x -= (l.speed * dt * silk.speed) / 1000; } // (they go to the right, like every cloud)
      // one light at a time: the next only when every piece has this one
      const pair = silk.on && !still;
      if (!pair && mB) { // (at rest: the shape it began with)
        for (const l of layers) { for (const s of [l.next, l.later]) s.forEach(drop); l.next = []; l.later = []; if (mA) { l.tiles.forEach(drop); l.tiles = []; } }
        mA = mB = mC = m = f = pace = began = 0;
      }
      const same = (s: Tile[]) => s.every((t) => !t.row && (!t.ready || t.ink === ink));
      const settled = () => layers.every((l) => same(l.tiles) && (leap || !pair || same(l.next)) && l.later.every((t) => !t.row || leap));
      if (settled()) { if (leap) for (const l of layers) for (const t of [...l.next, ...l.later]) t.row = 0; leap = Math.abs(s.hour - lit) > 0.02; lit = s.hour; mood(s, W); }
      let whole = true;
      for (const l of layers) {
        const a = Math.floor(l.x / tw), z = Math.floor((l.x + W) / tw);
        for (const t of l.tiles) if (t.n < a - 1 || t.n > z) drop(t);
        l.tiles = l.tiles.filter((t) => t.n >= a - 1 && t.n <= z);
        for (let n = z; n >= a; n--) if (!l.tiles.some((t) => t.n === n)) l.tiles.push(fresh(l, n, mA));
        // the next one in good time
        if (l.x - a * tw < tw * 0.5 && !l.tiles.some((t) => t.n === a - 1) && l.tiles.every((t) => t.ready)) l.tiles.push(fresh(l, a - 1, mA));
        for (const t of l.tiles) {
          while (t.job && performance.now() < till) if (t.job.next().done) t.job = null;
          if (t.job) { if (t.n >= a) whole = false; continue; }
          if (t.ink !== ink) {
            if (!t.row) busy = ink;
            do tintRows(l, t, 12); while (t.row && performance.now() < till + (t.ready ? (leap ? 7 : 4) : 0));
          }
          if (!t.row && t.ink) t.ready = true;
          if (!t.ready && t.n >= a) whole = false;
        }
      }
      if (pair && seen >= 1) live(W, dt, fast, layers.every((l) => same(l.tiles)));
      for (const t of [rooms.words, rooms.dial]) t.a = still || fast ? t.target : t.a + (t.target - t.a) * Math.min(1, dt / 1400);
      const Lt = lightAt(s.hour);
      if (whole || seen) seen = fast ? 1 : Math.min(1, seen + dt / 2600);
      const al = (Lt.a + Lt.silver) * here * STRONG * ramp(seen, 0, 1);
      if (old) {
        g.globalAlpha = Math.min(1, (Lt.a + Lt.silver) * here * STRONG * (1 - ramp(seen, 0, 1)) * 0.86);
        g.drawImage(old, 0, 0, W, th / k);
        g.globalAlpha = 1;
        if (seen >= 1) { old.width = old.height = 1; old = null; }
      }
      if (al < 0.004) return;
      // all of it on one sheet, small, then up into the sky
      const now = performance.now();
      if ((now - drawnAt > 60 || fast) && !(leap && seen && !settled())) {
        drawnAt = now;
        const q = sheet.getContext('2d')!;
        q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1;
        q.clearRect(0, 0, sheet.width, sheet.height);
        for (const l of layers) for (const t of l.tiles) {
          if (!t.ready) continue;
          const x = (t.n * tw - l.x) * k, a = Math.round(x), z = Math.round(((t.n + 1) * tw - l.x) * k);
          if (z <= 0 || a >= sheet.width) continue;
          let pic = t.pic;
          const n = f > 0.002 ? l.next.find((o) => o.n === t.n && o.ready) : null;
          if (n) { // (somewhere between two shapes)
            if (mix.width !== pic.width || mix.height !== pic.height) { mix.width = pic.width; mix.height = pic.height; }
            const j = mix.getContext('2d')!;
            j.globalCompositeOperation = 'copy'; j.globalAlpha = 1 - f; j.drawImage(t.pic, 0, 0);
            j.globalCompositeOperation = 'lighter'; j.globalAlpha = f; j.drawImage(n.pic, 0, 0); pic = mix;
          }
          q.save(); q.beginPath(); q.rect(a, 0, z - a, th); q.clip(); q.drawImage(pic, x - LAP, 0); q.restore();
        }
        q.globalCompositeOperation = 'destination-out';
        for (const t of [clear, line, rooms.words, rooms.dial]) {
          const deep = t.a * (t === rooms.dial ? 1 - Lt.last : 1); // (behind the time only while the pearl is bright)
          if (!(deep > 0.005 && t.rx > 0)) continue;
          q.setTransform((k * t.rx) / t.ry, 0, 0, k, t.x * k, t.y * k);
          const gr = q.createRadialGradient(0, 0, 0, 0, 0, t.ry);
          for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, `rgba(0,0,0,${(deep * (1 - ramp(i / 8, t === line || t === rooms.dial ? 0.1 : 0.3, 1))).toFixed(3)})`);
          q.fillStyle = gr; q.fillRect(-t.ry, -t.ry, t.ry * 2, t.ry * 2);
        }
      }
      g.globalAlpha = Math.min(1, al * 0.86);
      g.drawImage(sheet, 0, 0, sheet.width / k, th / k);
      g.globalAlpha = 1;
    },
  };
}
