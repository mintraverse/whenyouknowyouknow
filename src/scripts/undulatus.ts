/**
 * A Little Frequency of You: the sky of 31 May (Mintra, 2026-12-27). Long rolls of cloud, altocumulus undulatus, like
 * waves of sound: here a roll forms, there one thins and goes. formations.ts lets them drift among the usual clouds.
 *
 * Looked at first: WMO International Cloud Atlas (Ac un, Cc un, Sc un), the AMS glossary (billow cloud), UBC's page on
 * billow clouds. From nature: long, broadly parallel rolls lying across the wind, seen in perspective; some melt into one
 * sheet, some stop halfway, now and then one splits into two. Ours: how they gather and rest.
 *
 * Where the rolls LIE never changes (that is the wave in the air); only how much cloud there is in them does. So nothing
 * drifts apart, and neighbours always change together, because what changes them is one wide, slow unevenness.
 *
 * How it moves: the same cloud is drawn as it will be a few minutes from now, and the picture goes from the one to the
 * other in steps too small to see. The two are kept as plain bytes (how solid each point is), not as pictures.
 */
/** which way the rolls lean today (one wind for the whole sky) */
export const lean = { side: 1 };

type Sheet = HTMLCanvasElement;
type Dice = () => number;
type Role = 'full' | 'far' | 'scrap';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
type Hills = (x: number, y: number) => number;
function terrain(r: Dice): Hills {
  const g = Float32Array.from({ length: 1024 }, () => r() * 2 - 1), k = Math.floor(r() * 1024);
  const at = (i: number, j: number) => g[(Math.imul(i, 57) + Math.imul(j, 131) + k) & 1023];
  const one = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  return (x, y) => (one(x, y) + 0.5 * one(x * 2.1 + 7, y * 2.1 + 3)) / 1.1;
}

const evolve = {
  /** minutes from one drawing of it to the next */
  every: 2.5,
  /** how fast the unevenness turns into another one, rad a minute */
  pace: 0.17,
};

/** how solid each point is, at one moment: the cloud, and (at half the size) its undersides and tops */
interface Age { c: Uint8Array; u: Uint8Array; t: Uint8Array }
export interface Living {
  /** minutes old, as it is shown */
  age: number;
  /** let it grow older; true when the pictures of its colours are new */
  tick(minutes: number): boolean;
  /** draw a little of what it will be next; false when there is nothing to do */
  work(): boolean;
  bytes(): number;
}
export interface DrawnRolls { sprite: Sheet; under: Sheet; top: Sheet; map: Sheet; living: Living }

export function* drawRolls(r: Dice, w: number, h: number, s: number, k: number, role: Role, parted = false): Generator<void, DrawnRolls> {
  const b = (a: number, c: number) => a + r() * (c - a), full = role === 'full';
  const apart = b(50, 70) * s * (role === 'far' ? 0.78 : 1), strong = 0.94;
  // they needn't all lie alike: some nearly level, some steep
  const lie = lean.side * (r() < 0.25 ? b(0.1, 0.24) : b(0.26, 0.62)), co = Math.sin(lie), si = Math.cos(lie);
  const deep = b(2.5, 3.1), eye = w * (0.5 - lean.side * b(0.1, 0.5));
  const size = (y: number) => clamp((deep * h - y) / (deep * h), 0.2, 1.1);
  const plane = (x: number, y: number) => { const m = size(y); return [(x - eye) / m, deep * h * (1 / m - 1)] as const; };

  let turnC = 1, turnS = 0, turnC2 = 1, turnS2 = 0, old = 0; // how far the unevenness has turned by now (small things a little sooner)
  const ageTo = (min: number) => { old = min; const a = min * evolve.pace; turnC = Math.cos(a); turnS = Math.sin(a); turnC2 = Math.cos(a * 1.4); turnS2 = Math.sin(a * 1.4); };
  const slow = (): Hills => { const p = terrain(r), q = terrain(r); return (x, y) => p(x, y) * turnC + (turnS ? q(x, y) * turnS : 0); };
  const quick = (): Hills => { const p = terrain(r), q = terrain(r); return (x, y) => p(x, y) * turnC2 + (turnS2 ? q(x, y) * turnS2 : 0); };

  // ───────── where there is cloud ─────────
  const bx = terrain(r), by = terrain(r), torn = terrain(r), worn = slow(), far = h * 0.5;
  const n = full ? 5 : 2, thin = r() < 0.5 ? -1 : 1;
  const heaps = Array.from({ length: n }, (_, i) => {
    const t = (i + b(0.1, 0.9)) / n, tilt = -lean.side * b(0, 0.45), less = 1 - 0.5 * ramp((t - 0.5) * 2 * thin, -0.1, 1);
    // each comes and goes a little, one side of the cloud ahead of the other
    return { x: w * lerp(0.2, 0.8, t), y: h * (0.46 + b(-0.22, 0.22) - (t - 0.5) * lean.side * 0.24), co: Math.cos(tilt), si: Math.sin(tilt), L: w * b(0.07, 0.17), T: h * b(0.1, 0.25) * (0.6 + 0.4 * less), a: b(0.65, 1) * less, ph: thin * (t - 0.5) * 3.8 + b(-0.4, 0.4) };
  });
  // a very big one has come apart: open sky slantwise between its two halves, ragged on both sides
  const pull = parted ? b(0.42, 0.58) : 0, open = b(0.075, 0.115), slant = lean.side * b(0.15, 0.5), shred = terrain(r);
  if (parted) for (const q of heaps) q.x += (q.x < pull * w ? -1 : 1) * 0.045 * w;
  const apartHere = (x: number, y: number) => {
    if (!parted) return 1;
    const d = Math.abs(x / w - pull - (slant * (y - h / 2)) / w + 0.05 * bx(x / (h * 0.3) + 5, y / (h * 0.24)) + 0.022 * shred(x / (h * 0.1), y / (h * 0.045)));
    return ramp(d, open * 0.55, open * 1.75);
  };
  const margin = (x: number, y: number) => {
    const u = Math.abs((x / w) * 2 - 1), t = Math.abs((y / h) * 2 - 1);
    return (1 - ramp(Math.sqrt(u ** 2.4 + t ** 2.4) + 0.12 * torn(x / (h * 0.3) + 9, y / (h * 0.25)), 0.72, 1)) * (1 - ramp(Math.max(u, t) + 0.09 * bx(x / (h * 0.16), y / (h * 0.16)), 0.58, 0.88));
  };
  const here = (x0: number, y0: number, x1: number) => {
    const edge = margin(x1, y0);
    if (edge < 0.002) return 0;
    const x = x0 + bx(x0 / far, y0 / far) * h * 0.16, y = y0 + by(x0 / far, y0 / far) * h * 0.13;
    let sky = 1;
    for (const q of heaps) {
      const dx = x - q.x, dy = y - q.y, u = (dx * q.co + dy * q.si) / q.L, t = (dy * q.co - dx * q.si) / q.T;
      sky *= 1 - Math.min(1, q.a * (0.94 + 0.4 * Math.sin(q.ph + old * evolve.pace * 1.1))) * Math.exp(-u * u - t * t);
    }
    return clamp((1 - sky) * clamp(0.98 + 0.66 * worn(x0 / (h * 0.55), y0 / (h * 0.3)) + 0.26 * torn(x0 / (h * 0.13), y0 / (h * 0.1)), 0, 1.3) * 1.25) * edge * apartHere(x0, y0);
  };

  // ───────── where the rolls lie (this never changes) ─────────
  const wa = terrain(r), wb = terrain(r), breath = terrain(r), ends = terrain(r), centre = terrain(r), reach = terrain(r), rest = terrain(r), fine = terrain(r);
  const forks = Array.from({ length: Math.round(b(1.6, 4.4) * (full ? 1 : 0.4)) }, () => { const [X, Y] = plane(w * b(0.15, 0.85), h * b(0.15, 0.8)); return { X, Y, way: r() < 0.5 ? 1 : -1 }; });
  for (const f of forks) { const off = (0.25 - (phase(f.X, f.Y, f) % 1)) * apart; f.X += off * co; f.Y += off * si; }
  function phase(X: number, Y: number, but?: object) {
    const u = (X * co + Y * si) / apart, l = (Y * co - X * si) / apart;
    let p = u + 0.5 * wa(u / 5, l / 7) + 0.17 * wb(u / 1.7, l / 2.2) + 1.15 * breath(u / 7.5 + 3, l / 34);
    for (const f of forks) if (f !== but) p += (f.way * Math.atan2((Y - f.Y) * si + (X - f.X) * co, (Y - f.Y) * co - (X - f.X) * si)) / 6.2832;
    return p;
  }
  // ───────── how much cloud is in them (this does) ─────────
  const frail = terrain(r), snap = terrain(r);
  const thick = slow(), along = slow(), melt = slow(), gap = slow(), crumb = quick();
  const [Xc, Yc] = plane(w / 2, h / 2), lc = (Yc * co - Xc * si) / apart;
  const out = { m: 1, d: 0, M: 0 };
  let level = 0; // (tuned below, and only where needed)
  const at = (x: number, y: number) => {
    out.d = out.M = 0;
    const m = (out.m = size(y)), [X, Y] = plane(x, y), u = (X * co + Y * si) / apart;
    const M = here(x + 1.7 * apart * m * ends(u * 0.85, 3), y, x);
    if (M < 0.002) return out;
    const l = (Y * co - X * si) / apart, p = phase(X, Y) * 6.2832, crest = Math.cos(p + 0.42 * Math.sin(p));
    let own = 1.19 + level + 0.78 * thick(u * 0.75, l / 6) + 0.42 * along(u * 0.8, l / 2.6) + 0.46 * crumb(u * 1.3, l / 0.95) + 0.14 * fine(u * 4, l * 3.2);
    // phrases: a few rolls long and close, then shorter ones, then a rest. The rests cross the cloud a little aslant, never as a lane
    const phrase = rest(u / 3.9, l / 13 + 2.5) + 0.25 * gap(u / 5, l / 8), long = lerp(2.5, 9, ramp(reach(u / 1.3, 7), -0.62, 0.5)), off = Math.abs(l - lc - 3.8 * centre(u / 2.9, 4)) / long;
    own += 0.36 * ramp(phrase, -0.05, 0.55) - 0.9 * ramp(-phrase, 0.12, 0.6) - 0.6 * ramp(off, 0.5, 1.15);
    // …and now and then one is gone for a bit of its way
    own -= 0.7 * ramp(-gap(u * 0.9 + 4, l / 2.2), 0.22, 0.7);
    // …some are broken in the middle, and some are hardly more than a ripple
    own -= 0.6 * ramp(snap(u * 0.95 + 11, l / 1.9), 0.34, 0.72) + 0.42 * ramp(frail(u * 0.95, l / 9), 0.24, 0.66);
    if (own > 0.36) own = 0.36 + 0.42 * (1 - Math.exp(-(own - 0.36) / 0.42)); // (however thick, there is always sky, or at least haze, between two rolls)
    own -= 0.75 * (1 - ramp(M, 0.02, 0.62));
    const much = M * (1 - 0.72 * ramp(-phrase, 0.15, 0.65)) * (1 - 0.8 * ramp(off, 0.7, 1.35));
    out.d = ramp(crest * 0.8 + own, -0.3, 1.1) * Math.sqrt(much);
    out.M = much * (0.19 + 0.34 * ramp(melt(u / 4.2, l / 5), 0.08, 0.8) * (0.62 + 0.38 * crest));
    return out;
  };
  // only a crowded one is given more room, and only one with next to nothing in it is helped along. (It's the cloud that
  // changes, not how see-through it is)
  {
    const fill = () => { let a = 0, z = 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 40; i++) { const q = at(((i + 0.5) / 40) * w, ((j + 0.5) / 16) * h); a += q.d; z += q.d * q.d; } return z ? [a / 640, z / a] : [0, 0]; };
    const [lo, hi] = full ? (parted ? [0.085, 0.13] : [0.105, 0.16]) : [0.12, 0.17];
    for (let i = 0; i < 9; i++) {
      const [a] = fill();
      if (a > hi) level -= Math.min(0.12, (a - hi) * 2.4 + 0.015); else if (a < lo) level += Math.min(0.12, (lo - a) * 2.4 + 0.015); else break;
    }
  }
  yield;

  // ───────── one drawing of it ─────────
  const W = Math.ceil(w * k), H = Math.ceil(h * k), uw = Math.ceil(W / 2), uh = Math.ceil(H / 2);
  const many = Math.round(((w * h) / (apart * apart)) * 34), strokes = Math.floor(r() * 1e9);
  function* draw(min: number): Generator<void, Age> {
    const sum = new Float32Array(W * H);
    // the same strokes in the same order every time (each has its own dice): one only grows, thins, or stays away
    let z = strokes;
    const d1 = () => { z = (z + 0x6d2b79f5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let i = 0; i < many; i++) {
      if (i % 160 === 159) yield;
      ageTo(min);
      const x = d1() * w, y = d1() * h, die = d1(), take = d1(), some = d1(), ta = d1(), ra = d1(), rb = d1(), aa = d1();
      const m0 = size(y);
      if (some > m0 ** -2.4 * 0.55) continue;
      const q = at(x, y), d = q.d, m = q.m;
      const in0 = ramp(d * 1.5 - take, -0.06, 0.1); // (it comes in softly, or it would pop up from one drawing to the next)
      if (d < 0.03 || in0 <= 0) continue;
      const e = apart * 0.06, [X, Y] = plane(x, y), pu = phase(X + e * co, Y + e * si), pd = phase(X - e * co, Y - e * si), pl = phase(X - e * si, Y + e * co), pr = phase(X + e * si, Y - e * co);
      const gu = pu - pd, gl = pl - pr, X1 = -(gl * co) - gu * si, Y1 = -(gl * si) + gu * co;
      const x2 = X1 * m - ((x - eye) / (deep * h)) * Y1 * m, y2 = Y1 * m * m;
      const R = apart * m * (0.17 + 0.3 * die * die + 0.14 * d) * k, tall = lerp(1, m, 0.7), turn = Math.atan2(y2, x2) + (ta - 0.5) * 0.8;
      const rx = R * lerp(1.05, 1.95, ra), ry = R * lerp(0.75, 1.05, rb) * tall, a = (0.12 + 0.26 * aa) * (0.35 + 0.65 * d) * in0;
      const cx = x * k, cy = y * k, c = Math.cos(turn), v = Math.sin(turn), ex = Math.hypot(rx * c, ry * v), ey = Math.hypot(rx * v, ry * c);
      const x1 = Math.min(W - 1, Math.floor(cx + ex)), y1 = Math.min(H - 1, Math.floor(cy + ey));
      for (let j = Math.max(0, Math.ceil(cy - ey)); j <= y1; j++) for (let g = Math.max(0, Math.ceil(cx - ex)); g <= x1; g++) {
        const dx = g - cx, dy = j - cy, p1 = (dx * c + dy * v) / rx, q1 = (dy * c - dx * v) / ry, f = p1 * p1 + q1 * q1;
        if (f < 1) sum[j * W + g] += a * (1 - f) * (1 - f);
      }
    }
    yield;
    const G = 5, gw = Math.ceil(W / G) + 2, gh = Math.ceil(H / G) + 2, haze = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) { ageTo(min); for (let i = 0; i < gw; i++) { const q = at((i * G) / k, (j * G) / k); haze[j * gw + i] = q.M + 0.3 * q.d; } if (j % 3 === 2) yield; }
    const c = new Uint8Array(W * H), u = new Uint8Array(uw * uh), t = new Uint8Array(uw * uh);
    for (let j = 0; j < H; j++) {
      const gj = (j / G) | 0, fy = j / G - gj;
      for (let i = 0; i < W; i++) {
        const gi = (i / G) | 0, fx = i / G - gi, o = gj * gw + gi, n0 = j * W + i;
        const v = (sum[n0] += (haze[o] * (1 - fx) + haze[o + 1] * fx) * (1 - fy) + (haze[o + gw] * (1 - fx) + haze[o + gw + 1] * fx) * fy);
        if (v > 0.0004) c[n0] = Math.max(0, 255 * strong * (1 - Math.exp(-1.15 * v)) + ((Math.imul(n0, 0x9e3779b1) >>> 24) / 256)); // (a grain of its own, always the same)
      }
      if (j % 50 === 49) yield;
    }
    // where the sky's colours will land: the side turned down, and the side turned up
    const read = (i: number, j: number) => (j < 0 || j >= H || i < 0 || i >= W ? 0 : sum[(j | 0) * W + (i | 0)]);
    const soft = (i: number, j: number, e: number) => (read(i, j) * 2 + read(i - e, j) + read(i + e, j) + read(i, j - e) + read(i, j + e)) / 6;
    for (let j = 0; j < uh; j++) {
      const m = size((j * 2) / k), e = Math.max(1.5, apart * m * m * 0.24 * k), q = Math.max(1, e * 0.45);
      for (let i = 0; i < uw; i++) {
        const x = i * 2, y = j * 2, v = read(x, y);
        if (v < 0.02) continue;
        const up = soft(x, y - e, q), dn = soft(x, y + e, q), slope = (up - dn) / (0.35 + 0.5 * (up + dn)), a = 1 - Math.exp(-1.3 * v), o = j * uw + i;
        u[o] = 255 * a * clamp(0.85 * ramp(slope, -0.12, 0.85) + 0.3 * ramp(v, 1, 2.6));
        t[o] = 255 * a * clamp(ramp(-slope, 0, 0.9));
      }
      if (j % 30 === 29) yield;
    }
    return { c, u, t };
  }

  let from = yield* draw(0), to: Age | null = null, next: Generator<void, Age> | null = null, since = 0, shown = 0, row = -1, aim = 0;
  const sprite = canvasOf(W, H), under = canvasOf(uw, uh), top = canvasOf(uw, uh), map = canvasOf(220, (220 * h) / w);
  const gs = sprite.getContext('2d')!, gm = map.getContext('2d', { willReadFrequently: true })!;
  /** rows y0…y1 of a picture, t of the way from one age to the next */
  function lay(g: CanvasRenderingContext2D, a: Uint8Array, z: Uint8Array | null, wide: number, y0: number, y1: number, t: number) {
    const img = g.createImageData(wide, y1 - y0), d = new Uint32Array(img.data.buffer), f = Math.round(t * 256), e = 256 - f;
    for (let i = 0, o = y0 * wide; i < d.length; i++, o++) d[i] = ((z ? (a[o] * e + z[o] * f + 128) >> 8 : a[o]) << 24) | 0xffffff;
    g.putImageData(img, 0, y0);
  }
  const small = () => { gm.globalCompositeOperation = 'copy'; gm.drawImage(sprite, 0, 0, map.width, map.height); };
  for (let y = 0; y < H; y += 80) { lay(gs, from.c, null, W, y, Math.min(H, y + 80), 0); yield; }
  const colours = (t: number) => { for (const [n, a, z] of [[under, from.u, to?.u], [top, from.t, to?.t]] as const) { const g = n.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); lay(g, a, z ?? null, uw, 0, uh, t); } };
  colours(0);
  small();
  const living: Living = {
    age: 0,
    tick(min) {
      if (to) grown += min / evolve.every;
      if (row >= 0) { // on its way to the next small step: some rows of it in every frame
        const end = Math.min(H, row + Math.ceil(H / 6));
        lay(gs, from.c, to!.c, W, row, end, aim);
        row = end;
        if (row < H) return false;
        row = -1;
        shown = aim;
        colours(aim);
        this.age = since + shown * evolve.every;
        if (shown >= 1) { from = to!; to = null; since += evolve.every; shown = 0; small(); }
        return true;
      }
      if (!to) return false;
      if (grown < 0.012) return false; // (at most 3 in 255 at once)
      aim = Math.min(1, shown + Math.min(grown, 0.06));
      grown = Math.max(0, Math.min(0.06, grown - 0.06));
      row = 0;
      return false;
    },
    work() {
      if (to) return false;
      next ??= draw(since + evolve.every);
      const one = next.next();
      if (one.done) { to = one.value; next = null; }
      return true;
    },
    bytes: () => (from.c.length + 2 * from.u.length) * (to ? 2 : 1),
  };
  let grown = 0;
  return { sprite, under, top, map, living };
}
