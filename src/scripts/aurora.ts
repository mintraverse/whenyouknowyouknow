/**
 * The aurora of 1 January: how it is made, and when it comes. (How it is laid on the sky: aurora-lay.ts.)
 *
 * A curtain of light is a line on the ground plan, high up, seen from below by an eye that looks up a little. What moves: the
 * light walks along the line faster than the line itself moves, as in the real thing; each stretch goes at a pace of its own,
 * sometimes almost none, and here and there a fold comes, travels, and lets go. Nothing repeats, and nothing is painted brighter
 * by hand. Muted aqua first, then stardust, and lavender only at the top.
 *
 * Between two of its times a little of it remains, calmer and slower, and turns into the next (nightAt).
 *
 * It is worked out a little at a time (a generator, a few thousandths of a second in each frame) as a small picture.
 *
 * Its look, its motion and its hours were chosen by Mintra + พี่เมฆ (2026-12-31): leave the numbers alone.
 */
type RGB = [number, number, number];

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n: number) => { let t = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
/** a soft line of hills, -1…1, without an end; t moves it on slowly. (Two rows of posts are kept, so each is thrown only once) */
const hills = (seed: number) => {
  const SIZE = 8192, OFF = 2048;
  let rows: { j: number; a: Float32Array }[] = [];
  const row = (j: number) => {
    let r = rows.find((q) => q.j === j);
    if (!r) { r = rows.length > 3 ? rows.shift()! : { j, a: new Float32Array(SIZE) }; r.j = j; r.a.fill(9); rows = [...rows, r]; }
    return r.a;
  };
  let j0 = NaN, A: Float32Array, B: Float32Array;
  const post = (r: Float32Array, i: number, j: number) => { const k = (i + OFF) & (SIZE - 1), v = r[k]; return v < 5 ? v : (r[k] = hash(Math.imul(k - OFF, 7919) + seed + j * 104729)); };
  return (x: number, t = 0) => {
    const j = Math.floor(t);
    if (j !== j0) { A = row(j); B = row(j + 1); j0 = j; }
    const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10), g = t - j, v = g * g * (3 - 2 * g);
    const a = post(A, i, j), b = post(A, i + 1, j), c = post(B, i, j + 1), d = post(B, i + 1, j + 1);
    return lerp(a + (b - a) * u, c + (d - c) * u, v) * 2 - 1;
  };
};

/** one time it comes, in hours on the clock of 1 January. pose: the hour of the picture its shape was chosen from */
export interface Wave { from: number; full: number; ebb: number; to: number; much: number; fold: number; soft: number; seed: number; yaw: number; pose: number }
export const WAVES: Wave[] = [
  { from: 0, full: 1 / 6, ebb: 1, to: 1.33, much: 1, fold: 1, soft: 0, seed: 8, yaw: 0.4, pose: 0.67 },
  { from: 2, full: 2.3, ebb: 2.7, to: 3, much: 0.8, fold: 0.5, soft: 0.15, seed: 23, yaw: -0.35, pose: 2.5 },
  { from: 3.58, full: 3.92, ebb: 4.5, to: 5.25, much: 0.72, fold: 0.6, soft: 0.45, seed: 12, yaw: -0.15, pose: 4.3 },
  { from: 20.33, full: 20.65, ebb: 21.1, to: 21.42, much: 0.66, fold: 0.4, soft: 0.1, seed: 5, yaw: -0.4, pose: 20.83 },
  { from: 22, full: 22.4, ebb: 23.1, to: 23.5, much: 0.9, fold: 0.85, soft: 0, seed: 52, yaw: 0.3, pose: 22.75 },
];
/** the first ten minutes of the year: how much light there is, by the minute (straight between them, then softened by the fade itself) */
const OPENING: [number, number][] = [[0, 0], [0.5, 0.14], [1, 0.3], [2, 0.54], [3, 0.7], [5, 0.87], [10, 1]];
export function levelAt(h: number) {
  const w = WAVES.find((o) => h >= o.from && h < o.to);
  if (!w) return { w: null, much: 0, open: 1 };
  if (w === WAVES[0] && h < w.full) {
    const m = h * 60, i = OPENING.findIndex(([a]) => m < a), [a, p] = OPENING[i - 1], [b, q] = OPENING[i];
    return { w, much: lerp(p, q, (m - a) / (b - a)), open: ramp(m, -1.2, 5) };
  }
  return { w, much: w.much * (w === WAVES[0] ? 1 : ramp(h, w.from, w.full)) * (1 - ramp(h, w.ebb, w.to)), open: 1 };
}

// ───────── the rests between its times ─────────
// It doesn't go out: a little light remains, far away and almost still, and all through the rest one shape slowly becomes the next.
// Never in the first minutes of the year, nor into the morning (the pearl's), and in the last half hour it goes home. (Mintra + พี่เมฆ,
// 2027-01-01.) Its times themselves are as they were
const LEFT = { wide: 0.2, tall: 0.25 }; // how much of its light remains
const TALL = { pitch: 0.1, bend: 0.35, yaw: -0.15 }; // on a screen held upright, at rest: the ends of the line go down to the horizon, so that the arc is seen
const DUSK = 20; // the veil has gone: from here on it slowly comes
const NIGHTS = [[0, 1, 2], [3, 4]]; // the times that hold hands
const upright = (W: number, H: number) => ramp(H / W, 1, 1.4);
export const leftOn = (W: number, H: number) => lerp(LEFT.wide, LEFT.tall, upright(W, H));

/** at one moment. at: which shape (1.5: halfway from the second to the third); much: how much light; own: how much of it is its
 *  time's own (all there was before there was any rest); calm: 0 dancing … 1 at rest; pace: how fast its seconds go */
export interface Night { night: number; at: number; much: number; own: number; calm: number; pace: number; open: number }
export function nightAt(h: number, left: number): Night | null {
  const l = levelAt(h), first = WAVES[0], dawn = WAVES[2], dusk = WAVES[3], last = WAVES[4], morning = h < 12;
  let at = l.w ? WAVES.indexOf(l.w) : h >= DUSK && h < dusk.from ? 3 : -1;
  if (at < 0) {
    const a = NIGHTS.flatMap((n) => n.slice(0, -1)).find((i) => h >= WAVES[i].to && h < WAVES[i + 1].from);
    if (a === undefined) return null;
    at = a + ramp(h, WAVES[a].to, WAVES[a + 1].from);
  }
  const k = l.w ? l.much / l.w.much : 0;
  const may = morning ? ramp(h, 0.5, first.ebb) * (1 - ramp(h, dawn.full, dawn.ebb)) : ramp(h, DUSK, 20.3) * (1 - ramp(h, last.full, last.ebb));
  const calm = h < first.ebb || (morning ? h > dawn.full : h > last.full) ? 0 : 1 - ramp(k, 0, 0.45);
  return { night: morning ? 0 : 1, at, much: l.much + left * may * (1 - k), own: l.much, calm, pace: 1 - 0.9 * calm, open: l.open };
}
/** a shape's seconds go slower in a rest: how far ahead they have to be, for them to be right again once its time is full */
export function ahead(i: number, h: number) {
  const n = 60, d = (WAVES[i].full - h) / n; let sum = 0;
  for (let j = 0; j < n; j++) sum += 1 - (nightAt(h + (j + 0.5) * d, 0)?.pace ?? 1);
  return sum * d * 3600;
}

const MUTED: RGB = [116, 200, 194], STARDUST: RGB = [222, 234, 243], LAVENDER: RGB = [172, 158, 216], GAIN = 0.535, MOOD = 7;
const EXP = new Float32Array(2049), BODY = new Float32Array(513);
for (let i = 0; i <= 2048; i++) EXP[i] = 1 - Math.exp(-i / 256); // up to 8
for (let i = 0; i <= 512; i++) { const q = i / 512; BODY[i] = (0.62 * Math.exp(-q * 5) + 0.38 * Math.exp(-q * 1.4)) * (1 - ramp(q, 0.4, 1)); }

export interface Ask { W: number; H: number; wave: Wave; open: number; /** seconds */ s: number; /** the next one, how far towards it, its own seconds */ to?: Wave; f?: number; s1?: number; /** 0 dancing … 1 at rest */ calm?: number; /** a smaller picture: enough for so soft a light */ small?: boolean }
export const sizeOf = (W: number, H: number, small = false) => { const k = clamp(620 / W, 0.4, 0.9) * (small ? 0.64 : 1); return { w: Math.ceil(W * k), h: Math.ceil(H * k) }; };

export function createPainter() {
  let w = 0, hh = 0, D: Float32Array, T: Float32Array, I: Float32Array, line = new Float32Array(0), qw = 0, qh = 0;
  let kept: { seed: number; N: ReturnType<typeof hills>[] }[] = [];
  const own = (seed: number) => { let k = kept.find((q) => q.seed === seed); if (!k) { k = { seed, N: Array.from({ length: 11 }, (_, i) => hills(seed * 131 + i)) }; kept = [...kept.slice(-1), k]; } return k.N; };

  function* blur(a: Float32Array, W: number, H: number, r: number, across: boolean) {
    const R = Math.round(r);
    if (R < 1) return;
    const n = across ? W : H, m = across ? H : W, st = across ? 1 : W, ln = across ? W : 1, inv = 1 / (2 * R + 1);
    for (let j = 0; j < m; j++) {
      let sum = 0, o = j * ln;
      for (let i = 0; i < n; i++) sum += line[i] = a[o + i * st];
      if (sum > 0) {
        sum = 0;
        for (let i = -R; i <= R; i++) sum += line[i < 0 ? 0 : i >= n ? n - 1 : i];
        for (let i = 0; i < n; i++, o += st) { a[o] = sum * inv; const p = i + R + 1, q = i - R; sum += line[p < n ? p : n - 1] - line[q > 0 ? q : 0]; }
      }
      if ((j & 31) === 31) yield;
    }
  }

  /** works out one picture into px (RGBA, light on black), stopping for a breath at every yield */
  function* paint({ W, H, wave, open, s, to, f: mix = 0, s1 = 0, calm: rest = 0, small = false }: Ask, px: Uint8ClampedArray): Generator<void> {
    const size = sizeOf(W, H, small);
    if (size.w !== w || size.h !== hh) {
      w = size.w; hh = size.h; qw = (w >> 2) + 2; qh = (hh >> 2) + 2;
      D = new Float32Array(w * hh); T = new Float32Array(w * hh); I = new Float32Array(qw * qh); line = new Float32Array(Math.max(w, hh));
    }
    D.fill(0); T.fill(0); I.fill(0);
    yield;
    const bent = rest * upright(W, H);
    const tall = H > W, f = (tall ? 0.88 : 1.36) * hh, pitch = (tall ? 0.42 : 0.55) + TALL.pitch * bent, cs = Math.cos(pitch), sn = Math.sin(pitch);
    const two = !!to && mix > 0, soft0 = two ? lerp(wave.soft, to!.soft, mix) : wave.soft, soft = lerp(soft0, Math.min(soft0, 0.12), rest); // (so faint, and soft too, it would only be a haze)
    const young = lerp(0.45, 1, open);
    /** one shape's own world: where its line goes, and how the light walks on it */
    const world = (wave: Wave, s: number) => {
      const [, n1, n2, n3, n4, n5, n6, n7, n8, n9, n10] = own(wave.seed);
      const fold = wave.fold * 0.62 * young * (1 - 0.45 * rest), t0 = wave.pose * 1.6;
      // the line itself: it only sways about the shape it was chosen for
      const sway = 0.55 * n8(s / 62, 0.5), sway2 = 0.55 * n8(s / 90 + 40, 0.5), t = t0 + sway;
      // now and then a livelier while, and then calm again
      const mood = (0.22 + 0.78 * ramp(n9(s / 36 + MOOD, 0.5), -0.35, 0.5)) * (1 - 0.75 * rest);
      const P = [47, 113, 211].map((p) => (Math.PI * 2 * s) / p);

      // how far each stretch has gone: a pace of its own, never the same twice
      const pace = (U: number) => 1.5 * s + 3 * Math.sin(P[0] + U * 1.3) + 11 * Math.sin(P[1] + 1 + U * 0.7) + 17 * Math.sin(P[2] + 2 - U * 0.4);
      const stroll = (U: number) => 0.14 + 0.86 * ramp(n3(U * 0.42 - pace(U) * 0.0052, t0 * 0.9 + s * 0.009), -0.6, 0.55);
      // when most of it is faint at once, what is left keeps a little more: quieter, but there
      let all = 0;
      for (let i = 0; i < 24; i++) all += stroll((i / 23 - 0.5) * 5);
      const keep = Math.min(1.7, (0.6 / (all / 24)) ** 0.7);
      const out = { X: 0, Z: 0, walk: 0, ray: 0, L: 0 };
      const at = (u: number, far: number, near: number, rise: number, own: number, c2: number, s2: number, calm: number) => {
        const U = u + own;
        const go = pace(U);
        const place = 0.25 + 0.75 * ramp(n4(U * 0.42, t * 0.3), -0.3, 0.55), a = fold * place * near * calm;
        const wind = U * 1.9 + 1.4 * n1(U * 0.45, t0 * 0.5 + sway2);
        let X = u + a * 0.7 * Math.sin(wind) + a * 0.1 * n2(U * 2.1, t);
        let Z = far + (0.075 * u * u) / (1 + 0.1 * Math.abs(u)) + a * 0.5 * Math.cos(wind + 0.8) + 0.16 * n5(U * 0.4, t0 * 0.4 + sway2) * near;
        // here and there a fold comes, travels, and lets go
        const silk = mood * young * calm * near * ramp(n10(U * 0.62 - go * 0.0045, 3 + s * 0.013), -0.12, 0.5);
        const b = silk * (1 - 0.6 * soft) * 0.16, ph = U * 3.3 - go * 0.021 + 1.3 * n1(U * 0.8 + 20, s * 0.006);
        X += b * Math.sin(ph); Z += b * 0.9 * Math.cos(ph + 0.8);
        const Xr = X * c2 - Z * s2; Z = X * s2 + Z * c2; X = Xr;
        // the light walks along it
        const walk = Math.min(1, stroll(U) * keep);
        const rays = (0.26 + 0.2 * silk) * young * (1 - soft) * (1 - 0.5 * rest);
        const fine = 0.5 + 0.5 * n6(U * 7 - go * 0.045, t0 * 1.3 + s * 0.03), finer = 0.5 + 0.5 * n6(U * 21 + 9 - go * 0.1, t0 * 1.9 + s * 0.045);
        const ray = 1 - rays + rays * 2 * (0.65 * fine * fine + 0.35 * finer);
        const L = rise * (0.7 + 0.42 * n2(U * 0.6 + 5, t0 * 0.6 + s * 0.003)) * (1 + rays * 0.9 * (fine - 0.5)) * (0.7 + 0.45 * walk);
        out.X = X; out.Z = Z; out.walk = walk; out.ray = ray; out.L = L;
        return out;
      };
      return { at, n7, yaw: wave.yaw };
    };
    const A0 = world(wave, s), B0 = two ? world(to!, s1) : null;

    function* curtain(far: number, strong: number, rise: number, own: number, turn: number, calm: number) {
      const n = Math.round(small ? Math.max(w * 2.6, 640) : Math.max(w, 420) * 2.6), half = 1.36, R = 2.6;
      const c2 = Math.cos(A0.yaw + turn + TALL.yaw * bent), s2 = Math.sin(A0.yaw + turn + TALL.yaw * bent), c3 = B0 ? Math.cos(B0.yaw + turn + TALL.yaw * bent) : 0, s3 = B0 ? Math.sin(B0.yaw + turn + TALL.yaw * bent) : 0;
      let px0 = NaN, pz0 = NaN;
      for (let i = 0; i < n; i++) {
        if ((i & 31) === 31) yield;
        const g = (i / (n - 1) - 0.5) * 2 * half, u = far * Math.tan(g), near = 1 / (1 + (u / (far * 2.6)) ** 2);
        let { X, Z, walk, ray, L } = A0.at(u, far, near, rise, own, c2, s2, calm);
        if (B0) { const b = B0.at(u, far, near, rise, own, c3, s3, calm); X = lerp(X, b.X, mix); Z = lerp(Z, b.Z, mix); walk = lerp(walk, b.walk, mix); ray = lerp(ray, b.ray, mix); L = lerp(L, b.L, mix); }
        if (bent) Z += (TALL.bend * bent * u * u) / (1 + 0.12 * u * u);
        const dx = X - px0, dz = Z - pz0, ds = px0 === px0 ? Math.hypot(dx, dz) : 0;
        px0 = X; pz0 = Z;
        if (!ds) continue;
        const d2 = X * X + Z * Z, d = Math.sqrt(d2), air = ramp(Math.atan2(1, d), 0.08, 0.46);
        let amount = (ds * strong * walk * ray * air) / (Math.sqrt(d2 + 1) * (1 + (d / 2.7) ** 3));
        if (open < 1) amount *= ramp(open * (half * far * R) - Math.abs(u - 0.25), 0, 1.3);
        // seen along its own length a fold piles up into a bright stroke: it is let to be light there, not a line
        const turned = Math.abs(X * dz - Z * dx) / (d * ds + 1e-6), pile = 1 - ramp(turned, 0.02, 0.5);
        amount *= 1 - 0.62 * pile * near;
        if (amount < 1e-6) continue;
        // foot, middle and top, through a wide lens: the sky bends round, as it does to someone lying in the grass
        let fx = 0, fy = 0, mx = 0, tx = 0, ty = 0, seen = true;
        for (let e = 0; e < 3; e++) {
          const A = 1 + L * e * 0.5, r = Math.sqrt(d2 + A * A), zz = (Z * cs + A * sn) / r;
          if (zz <= -0.75) { seen = false; break; }
          const x = w * 0.5 + (f * X) / r / (1 + zz), y = hh * 0.5 - (f * (A * cs - Z * sn)) / r / (1 + zz);
          if (e === 0) { fx = x; fy = y; } else if (e === 1) mx = x; else { tx = x; ty = y; }
        }
        const len = fy - ty;
        if (!seen || len < 2 || (fx < -40 && tx < -40) || (fx > w + 40 && tx > w + 40)) continue;
        // (where it is bright its foot is clear, where it is faint it is hardly there)
        const over = Math.max(1.5, len * (0.06 + 0.2 * soft + 0.3 * (1 - walk) + (strong < 1 ? 0.05 : 0)));
        const a0 = Math.max(0, Math.ceil(ty)), a1 = Math.min(hh - 1, Math.floor(fy + over)), bow = 4 * mx - 3 * fx - tx, arc = 2 * (fx + tx) - 4 * mx;
        const q0 = -over / len, q1 = 0.05 + (over / len) * 0.8, qi = 1 / (q1 - q0), il = 1 / len;
        for (let y = a0; y <= a1; y++) {
          const q = (fy - y) * il, x = fx + bow * q + arc * q * q;
          if (x < 0 || x >= w - 1) continue;
          let p = amount * (q > 0 ? BODY[(q * 512) | 0] : 0.62 * Math.exp(-q * 5) + 0.38 * Math.exp(-q * 1.4));
          if (q < q1) { const e = (q - q0) * qi; p *= e > 0 ? e * e * (3 - 2 * e) : 0; }
          const j = x | 0, v = x - j, o = y * w + j, p1 = p * v, p0 = p - p1;
          D[o] += p0; D[o + 1] += p1; T[o] += p0 * q; T[o + 1] += p1 * q;
        }
      }
    }
    yield* curtain(1.12, 1, 1.6, 0, 0, 1);
    yield* curtain(2.1, 0.7, 1.6, 40, 0.2, 0.45);

    // a curtain has some thickness of its own, more of it when it dissolves; and a wide soft breath around it
    const thick = 1 + soft * 9 * (hh / 400) + 1.6 * (hh / 400);
    for (const a of [D, T]) { yield* blur(a, w, hh, thick, true); yield* blur(a, w, hh, thick, true); if (soft > 0.2) yield* blur(a, w, hh, thick * 0.6, false); }
    for (let y = 0; y < hh; y++) { const o = y * w, p = (y >> 2) * qw; for (let x = 0; x < w; x++) I[p + (x >> 2)] += D[o + x] / 16; if ((y & 63) === 63) yield; }
    for (let i = 0; i < 2; i++) { yield* blur(I, qw, qh, hh * 0.0175, true); yield* blur(I, qw, qh, hh * 0.015, false); }

    // how bright: settled beforehand, the same on every screen and at every moment, so it never swells or sinks as a whole
    const ih = f;
    for (let y = 0; y < hh; y++) {
      const cy = Math.max(0, (y - 1.5) / 4), yi = cy | 0, yf = cy - yi, r0 = yi * qw, r1 = Math.min(qh - 1, yi + 1) * qw, sy = 3 + y / (hh * 0.5);
      for (let x = 0; x < w; x++) {
        const i = y * w + x, o = i * 4, cx = x < 2 ? 0 : (x - 1.5) / 4, xi = cx | 0, xf = cx - xi, raw = D[i];
        const lo = I[r0 + xi] * (1 - xf) + I[r0 + xi + 1] * xf, hi = I[r1 + xi] * (1 - xf) + I[r1 + xi + 1] * xf;
        const v = (raw * 1.05 + (lo + (hi - lo) * yf) * 0.5) * ih;
        if (v < 0.003) { px[o] = px[o + 1] = px[o + 2] = 0; px[o + 3] = 255; continue; }
        const q = v < 8 ? EXP[(v * 256) | 0] : 1, up = raw > 1e-7 ? T[i] / raw : 0.5, sa = A0.n7(x / (w * 0.16) + 3 * up, sy), sheen = B0 ? lerp(sa, B0.n7(x / (w * 0.16) + 3 * up, sy), mix) : sa;
        const pleat = ramp(q, 0.46, 0.84), edge = 1 - ramp(up, 0.03, 0.2);
        const m = clamp(0.04 + 0.74 * pleat + 0.08 * edge + 0.14 * sheen), l = clamp(0.62 * ramp(up + 0.08 * sheen, 0.2, 0.62) + (sheen < 0 ? -0.12 * sheen : 0)) * (1 - 0.5 * pleat);
        // (a grain of less than one step, so that no steps show in the soft parts)
        const n = (((Math.imul(i * 3 + 7, 0x2c1b3c6d) >>> 8) ^ (Math.imul(i, 0x297a2d39) >>> 11)) % 1024) / 1024, k = q * GAIN;
        for (let c = 0; c < 3; c++) { const b = MUTED[c] + (STARDUST[c] - MUTED[c]) * m; px[o + c] = Math.floor((b + (LAVENDER[c] - b) * l) * k + n); }
        px[o + 3] = 255;
      }
      if ((y & 7) === 7) yield;
    }
  }
  return { paint };
}
