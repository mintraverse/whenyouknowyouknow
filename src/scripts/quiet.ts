/**
 * The Quiet Moment (Mintra, 2026-12-26).
 *
 * Now and then the light does something nice, for whoever happens to be looking:
 *   by day      a little sunlight: two or three very soft shafts slip out from under one cloud
 *   at sunset   a golden lining: one or two clouds catch the last of the sun along the side that faces it
 * Nothing announces it and nothing on the page starts it. The sky, the clouds and the words are never changed: this only
 * adds light, made each frame from where the clouds and the sun really are, and when it's over nothing of it is left.
 *
 * Its time is the time the sky has been drawn: hidden pages stand still, so nothing is caught up on afterwards. It knows
 * nothing about just the sky. (skyonly.ts), so it's the same sky, light for light, with the page or without it.
 */
import { kept, PAD, reach, type Drift } from './breeze';
import { lay } from './sheet';
import type { RGB, SkyState } from './sky';

interface PuffLike extends Drift { px: number; py: number; r: number; a: number; sx: number; bite: boolean }
interface CloudLike { puffs: PuffLike[]; sprite: HTMLCanvasElement; x: number; y: number; w: number; h: number; speed: number; awake?: boolean; live?: { c: HTMLCanvasElement };
  /** a group of another kind (formations.ts): how thick it is, small, and how well each light suits it */
  form?: { map?: HTMLCanvasElement; suit: Record<Kind, number> } }
export interface QuietEnv { W: number; H: number; s: SkyState; clouds: CloudLike[]; there: (c: CloudLike) => number; still: boolean;
  /** the day has sunlight of its own (daylight.ts): no new shafts from here, only the golden lining */
  lit?: boolean }
type Kind = 'rays' | 'lining';

/** how strong the light is: the shafts, and the glow on the edge they slip out from under; the lining, and the haze behind
 *  it, from sunset (full) to the end of twilight (dim), going down with the sun's own light. Chosen by Mintra, 2026-12-26 */
const RAY = 0.186, EDGE = 0.36;
const LINE = { full: 0.85, dim: 0.5 }, HAZE = { full: 0.46, dim: 0.23 };
const eveningOf = (v: { full: number; dim: number }, h: number) => v.full + (v.dim - v.full) * ramp(h, 17.85, 18.6);
const WARM: RGB = [255, 247, 228]; // the shafts: warm white with a drop of champagne
const GOLD: RGB = [255, 217, 146]; // the lining: champagne gold, leaned towards the day's own sunset
const PEACH: RGB = [255, 178, 112]; // …and what spills out behind it: deeper, or it would turn the evening grey

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const ramp = (v: number, a: number, b: number) => smooth((v - a) / (b - a));
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dice = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** how much of each belongs to this hour (0…1). It follows the hour itself, so a moved sun or a page that comes back
 *  never shows the wrong light, not even for a moment */
const belongs = (k: Kind, h: number) =>
  k === 'rays' ? ramp(h, 6.6, 7.5) * (1 - ramp(h, 15.7, 16.35))
  : ramp(h, 16.1, 16.5) * (1 - 0.3 * ramp(h, 17.9, 18.4)) * (1 - ramp(h, 18.35, 19.05));
const kindAt = (h: number): Kind | null => (h >= 6.9 && h < 16.1 ? 'rays' : h >= 16.2 && h < 18.8 ? 'lining' : null);

/** the sun's place, as sun() in sky.ts has it */
const sunAt = (h: number, W: number, H: number) => {
  const q = clamp((h - 5.8) / 12.9);
  return { x: W * (0.12 + 0.76 * q), y: H * (1.02 - Math.sin(Math.PI * q) * 0.78) };
};

interface Shaft { v: number; w: number; k: number; len: number; ph: number }
interface Spot { u: number; w: number; k: number; ph: number }
interface Lit { c: CloudLike; k: number; late: number; spots: Spot[] }
interface Moment {
  kind: Kind; seed: number; t: number; fadeIn: number; stay: number; fadeOut: number;
  strength: number; lit: Lit[];
  /** the shafts: where they leave the cloud (share of its width), how wide they open, how far they reach */
  off: number; open: number; reach: number; shafts: Shaft[]; ph: number;
  /** the clouds part a little, once: when (ms into the stay), for how long, how much */
  part: { at: number; wide: number; more: number };
}

export function createQuiet(seedFrom = 0) {
  let on = true; // (off: only in the local preview, to compare)
  let now: Moment | null = null;
  let last: { kind: Kind; seed: number; cloud: CloudLike } | null = null;
  let held = false;
  let parked: [CloudLike, number][] = [];
  let nth = 0;
  const luck = seedFrom ? dice(seedFrom * 104729) : Math.random;
  const between = (r: () => number, a: number, b: number) => a + r() * (b - a);
  let wait = between(luck, 60000, 180000); // the first one: 1–3 minutes after opening
  const rest = () => { wait = between(luck, 600000, 1200000); }; // 10–20 minutes after the last one is over
  let env: QuietEnv | null = null;

  /** how much the other clouds cover a spot (each a soft ellipse): enough to know if the light finds a way */
  const cover = (e: QuietEnv, x: number, y: number, not: CloudLike) => {
    let open = 1;
    for (const c of e.clouds) {
      if (c === not) continue;
      const a = e.there(c);
      if (a < 0.02) continue;
      const dx = (x - c.x - c.w / 2) / (c.w * 0.36), dy = (y - c.y - c.h * 0.55) / (c.h * 0.3);
      open *= 1 - 0.8 * a * Math.exp(-dx * dx - dy * dy);
    }
    return 1 - open;
  };
  /** where the words and the round smile have their place (0…1). The light is calmer there, always, with or without them */
  const places = (e: QuietEnv) => [
    { x: e.W / 2, y: e.H * 0.43, rx: Math.min(e.W * 0.5, 290), ry: 96 },
    { x: e.W / 2, y: e.H * 0.89, rx: 190, ry: 95 },
  ];
  /** which way the shafts lean: away from the sun, and always down (a low sun would really send them sideways) */
  const lean = (e: QuietEnv, x: number) => {
    const dx = clamp((x - sunAt(e.s.hour, e.W, e.H).x) / (0.45 * e.W + 0.2 * e.H), -0.75, 0.75);
    const n = Math.hypot(dx, 1);
    return { x: dx / n, y: 1 / n };
  };

  /** how well a cloud would carry it now, and until it's over (0 = not at all) */
  function suits(e: QuietEnv, c: CloudLike, kind: Kind) {
    const { W, H } = e;
    const there = e.there(c) * (c.form ? c.form.suit[kind] : 1);
    if (there < 0.5) return 0;
    const x = c.x + c.w / 2, y = c.y + c.h * 0.6;
    if (x < W * 0.1 || x > W * 0.9 || x + c.speed * 45 > W * 1.02) return 0;
    const heap = c.form || c.h / c.w > 0.3 ? 1 : kind === 'rays' ? 0.35 : 0.3;
    const big = clamp(c.w / Math.min(W * 0.42, 420), 0.3, 1);
    const sun = sunAt(e.s.hour, W, H);
    if (kind === 'rays') {
      if (y > H * 0.52) return 0; // no sky left under it
      const d = lean(e, x);
      let busy = 0;
      for (const a of [0.14, 0.26, 0.38]) busy += cover(e, x + d.x * H * a, y + d.y * H * a, c) / 3;
      const atWords = Math.abs(x + (d.x / d.y) * (H * 0.44 - y) - W / 2) / (W * 0.24); // rather beside the words than through them
      return there * heap * big * (1 - 0.6 * busy) * (0.55 + 0.45 * clamp(atWords)) * Math.exp(-(((x - sun.x) / (W * 0.7)) ** 2));
    }
    const far = Math.hypot((x - sun.x) / W, (y - sun.y) / H);
    const ux = (sun.x - x) / (Math.hypot(sun.x - x, sun.y - y) || 1); // rather one whose lit side has open sky beside it
    const met = Math.max(cover(e, x, y, c), cover(e, x + ux * c.w * 0.3, y + c.h * 0.2, c));
    const word = places(e)[0]; // rather one away from the words, where the light has to keep calm
    const near = Math.exp(-(((x - word.x) / word.rx) ** 4) - ((y - word.y) / word.ry) ** 4);
    return there * heap * big * (1 - 0.6 * near) * (1 - 0.85 * met) * Math.exp(-((far / 0.75) ** 2)) * 1.3;
  }

  function begin(e: QuietEnv, kind: Kind, seed: number, prefer?: CloudLike): boolean {
    const r = dice(seed);
    const all = e.clouds.map((c) => ({ c, k: suits(e, c, kind) })).filter((o) => o.k > 0.14).sort((p, q) => q.k - p.k).slice(0, 4);
    const roll = r();
    let one = prefer && e.clouds.includes(prefer) && prefer.x < e.W * 0.8 ? { c: prefer, k: 1 } : undefined;
    if (!one) {
      let left = roll * all.reduce((n, o) => n + o.k * o.k, 0);
      one = all.find((o) => (left -= o.k * o.k) <= 0) ?? all[0];
    }
    if (!one) return false; // no cloud in a good place: this one is let go
    const spots = (): Spot[] => Array.from({ length: 4 + Math.floor(r() * 2) }, (_, i) => ({
      u: 0.14 + 0.17 * i + between(r, -0.06, 0.06), w: between(r, 0.08, 0.17), k: i % 2 ? between(r, 0.3, 0.7) : between(r, 0.7, 1), ph: r() * 6.28,
    }));
    const lit: Lit[] = [{ c: one.c, k: 1, late: 0, spots: spots() }];
    const other = all.find((o) => o.c !== one!.c && o.k > 0.22);
    const two = r();
    if (kind === 'lining' && other && two < 0.5) lit.push({ c: other.c, k: between(r, 0.45, 0.7), late: between(r, 1500, 3500), spots: spots() });
    const n = r() < 0.45 ? 2 : 3;
    const lead = Math.floor(r() * n); // one of them is the brightest
    const stay = between(r, 15000, 25000);
    now = {
      kind, seed, t: 0, fadeIn: between(r, 6000, 10000), stay, fadeOut: between(r, 8000, 12000),
      strength: between(r, 0.88, 1.08), lit,
      off: between(r, -0.1, 0.1), open: between(r, 0.3, 0.4), reach: between(r, 0.5, 0.66), ph: r() * 6.28,
      shafts: Array.from({ length: n }, (_, i) => ({
        v: (n === 2 ? [-0.5, 0.42] : [-0.72, 0.02, 0.7])[i] + between(r, -0.12, 0.12),
        w: between(r, 0.13, 0.3), k: i === lead ? 1 : between(r, 0.45, 0.75), len: between(r, 0.75, 1.1), ph: r() * 6.28,
      })),
      part: { at: stay * between(r, 0.35, 0.6), wide: between(r, 3200, 4500), more: between(r, 0.18, 0.3) },
    };
    last = { kind, seed, cloud: one.c };
    return true;
  }

  /** how far in it is (0…1) */
  const shown = (m: Moment, t: number) => ramp(t, 0, m.fadeIn) * (1 - ramp(t, m.fadeIn + m.stay, m.fadeIn + m.stay + m.fadeOut));
  const best = (m: Moment) => m.fadeIn + m.part.at;
  function light(m: Moment, t: number, still: boolean) {
    const p = (t - best(m)) / m.part.wide;
    return shown(m, t) * m.strength * (still ? 1 : 1 + m.part.more * Math.exp(-p * p));
  }

  function step(dt: number, e: QuietEnv) {
    env = e;
    if (now) {
      if (!held) now.t += dt;
      // the clouds were drawn anew (a new window size), it's over, or this hour has no such light any more
      if (now.lit.some((l) => !e.clouds.includes(l.c)) || now.t > now.fadeIn + now.stay + now.fadeOut || belongs(now.kind, e.s.hour) <= 0) stop();
      return;
    }
    if (!on) return;
    wait -= dt;
    if (wait > 0) return;
    const kind = kindAt(e.s.hour);
    if (!kind || (e.lit && kind === 'rays') || !begin(e, kind, Math.floor(luck() * 1e9))) rest();
  }
  function stop() {
    now = null;
    hold(false);
    rest();
  }
  function hold(still: boolean) {
    held = still;
    for (const [c, v] of parked) c.speed = v;
    parked = still && env ? env.clouds.map((c) => [c, c.speed]) : [];
    if (still) for (const [c] of parked) c.speed = 0;
  }

  // ───────── the lit side of one cloud ─────────
  const sheet = (often = false) => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d', { willReadFrequently: often })! }; };
  // (each lit cloud has its own sheets: one shared by two sizes would be made anew every frame)
  const rimC = [sheet(), sheet()], maskC = [sheet(), sheet()], hazeC = [[sheet(), sheet()], [sheet(), sheet()]];
  // it all changes so slowly that ten times a second is plenty; in between the same light just rides along with its cloud
  const drawn = [0, 1].map(() => ({ m: null as Moment | null, c: null as CloudLike | null, soft: false, at: 0, fresh: true }));
  const fit = (s: { c: HTMLCanvasElement; g: CanvasRenderingContext2D }, w: number, h: number) => {
    w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
    if (s.c.width !== w || s.c.height !== h) { s.c.width = w; s.c.height = h; }
    s.g.setTransform(1, 0, 0, 1, 0, 0);
    s.g.globalCompositeOperation = 'source-over';
    s.g.globalAlpha = 1;
    s.g.clearRect(0, 0, w, h);
  };
  /** where a cloud's edge faces the light, read from the cloud itself: how thick it is at each spot says where its edge
   *  runs, and the way it thins out says which way that edge looks. Read once, and again only if a breeze moves the cloud
   *  or the light has come round a little */
  const read = sheet(true);
  const edges = [sheet(), sheet()].map((s) => ({ ...s, of: null as CloudLike | null, x: 0, y: 0, awake: false, soft: false, at: 0 }));
  /** a soft blur, there and across (three passes of a plain one) */
  const soften = (src: Float32Array, w: number, h: number, r: number) => {
    r = Math.max(1, Math.round(r));
    let a = src.slice(), b = new Float32Array(a.length);
    const run = (n: number, m: number, sn: number, sm: number) => {
      for (let j = 0; j < m; j++) {
        let sum = 0;
        const o = j * sm;
        for (let i = -r; i < n; i++) {
          if (i + r < n) sum += a[o + (i + r) * sn];
          if (i - r - 1 >= 0) sum -= a[o + (i - r - 1) * sn];
          if (i >= 0) b[o + i * sn] = sum / (2 * r + 1);
        }
      }
      [a, b] = [b, a];
    };
    for (let k = 0; k < 3; k++) { run(w, h, 1, w); run(h, w, w, 1); }
    return a;
  };
  /** how thick a cloud is, spot by spot, put together from its own puffs (to read it off its picture, the graphics card
   *  would have to hand that back, and everything would wait for it) */
  const none = new Float32Array(0);
  const bodies = [0, 1].map(() => ({ of: null as CloudLike | null, awake: false, w: 0, h: 0, near: none, far: none, whole: none, top: 0, most: 0 }));
  function shapeOf(B: (typeof bodies)[number], c: CloudLike, awake: boolean, step: number) {
    fit(read, (c.w + PAD * 2) / step, (c.h + PAD * 2) / step);
    const w = read.c.width, h = read.c.height, g = read.g;
    const kx = w / (c.w + PAD * 2), ky = h / (c.h + PAD * 2);
    if (c.form?.map) {
      g.setTransform(kx, 0, 0, ky, PAD * kx, PAD * ky);
      lay(g, c.form.map, 0, 0, c.w, c.h);
    } else for (const p of c.puffs) {
      const k = awake ? kept(p, reach) : 0;
      g.globalCompositeOperation = p.bite ? 'destination-out' : 'source-over';
      g.setTransform(kx * p.sx, 0, 0, ky, (PAD + p.px + p.x * k) * kx, (PAD + p.py + p.y * k) * ky);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, p.r);
      gr.addColorStop(0, `rgba(255,255,255,${p.a})`);
      gr.addColorStop(0.45, `rgba(255,255,255,${p.a * 0.6})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const px = g.getImageData(0, 0, w, h).data, thick = new Float32Array(w * h);
    for (let n = 0; n < thick.length; n++) thick[n] = px[n * 4 + 3] / 255;
    const near = soften(thick, w, h, 1.2 / step), far = soften(thick, w, h, (c.h * 0.045) / step);
    const whole = soften(thick, w, h, (c.h * 0.15) / step); // the cloud as one shape: its hollows don't count as edges
    let top = 0, most = 0;
    for (const v of far) top = Math.max(top, v);
    for (const v of whole) most = Math.max(most, v);
    Object.assign(B, { of: c, awake, w, h, near, far, whole, top, most });
  }
  function findEdge(i: number, c: CloudLike, toX: number, toY: number, soft: boolean) {
    const E = edges[i], B = bodies[i], awake = !!(c.live && c.awake), t = performance.now();
    if (E.soft !== soft) E.of = null;
    if (E.of === c && !awake && !E.awake && Math.hypot(E.x - toX, E.y - toY) < 0.02) return E.c;
    if (E.of === c && awake && t - E.at < 60) return E.c;
    Object.assign(E, { of: c, x: toX, y: toY, awake, soft, at: t });
    const step = clamp(c.w / 260, 1, 2);
    if (B.of !== c || awake || B.awake) shapeOf(B, c, awake, step);
    const { w, h, near, far, whole, top, most } = B;
    const img = read.g.createImageData(w, h), px = img.data;
    let lit = new Float32Array(soft ? w * h : 0), seep = new Float32Array(lit.length); // the edge, and the light soaking into the cloud
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) {
      let v = 0;
      if (x && y && x < w - 1 && y < h - 1 && near[n] > 0.02) {
        const gx = far[n + 1] - far[n - 1], gy = far[n + w] - far[n - w], g = Math.hypot(gx, gy);
        const faces = -(gx * toX + gy * toY) / (g || 1);
        const wx = whole[n + 1] - whole[n - 1], wy = whole[n + w] - whole[n - w];
        const side = -(wx * toX + wy * toY) / (Math.hypot(wx, wy) || 1);
        const out = far[n] / top; // 1 deep inside … 0 outside
        v = ramp(near[n], 0.06, 0.34) * ramp(out, 0.1, 0.34) * (0.6 * (1 - ramp(out, 0.34, 0.7)) + 0.4 * (1 - ramp(out, 0.45, 1)))
          * ramp(faces, -0.05, 0.8) * ramp(side, 0, 0.65) * (1 - 0.85 * ramp(whole[n] / most, 0.42, 0.72)); // (less in the folds than on the rounded parts)
        if (soft) {
          lit[n] = v;
          seep[n] = ramp(side, -0.1, 0.9) * (1 - ramp(whole[n] / most, 0.3, 0.98)) * ramp(faces, -0.7, 0.8);
        }
      }
      px[n * 4] = px[n * 4 + 1] = px[n * 4 + 2] = 255;
      px[n * 4 + 3] = 255 * v;
    }
    if (soft) {
      // the edge melts instead of running as a line, and the light goes on into the cloud, held by how thick it is there
      lit = soften(lit, w, h, (c.h * 0.03) / step);
      seep = soften(seep, w, h, (c.h * 0.03) / step);
      for (let n = 0; n < lit.length; n++) px[n * 4 + 3] = 255 * clamp(0.8 * lit[n] * ramp(near[n], 0, 0.3) + 1.05 * seep[n] * near[n]);
    }
    E.c.width = w; E.c.height = h;
    E.g.putImageData(img, 0, 0);
    return E.c;
  }
  /** that edge in the light's colour, only here and there along it (spots), so it's never an outline */
  function lining(i: number, c: CloudLike, toX: number, toY: number, spots: Spot[], t: number, col: RGB, soft = true) {
    const { c: rim, g } = rimC[i], D = drawn[i], at = performance.now();
    D.fresh = held || D.m !== now || D.c !== c || D.soft !== soft || at - D.at > 100;
    if (!D.fresh) return rim;
    Object.assign(D, { m: now, c, soft, at });
    const w = c.w + PAD * 2, h = c.h + PAD * 2;
    fit(rimC[i], w, h);
    g.imageSmoothingQuality = 'high';
    g.drawImage(findEdge(i, c, toX, toY, soft), 0, 0, w, h);
    // where another cloud meets it there is no edge to the sky, so no light runs through the two of them
    g.globalCompositeOperation = 'destination-out';
    for (const o of env!.clouds) {
      if (o === c || o.x > c.x + c.w || o.x + o.w < c.x || o.y > c.y + c.h || o.y + o.h < c.y) continue;
      const a = env!.there(o);
      if (a < 0.02) continue;
      g.globalAlpha = Math.min(1, a);
      for (let n = 0; n < 5; n++) lay(g, o.sprite, PAD + o.x - c.x, PAD + o.y - c.y, o.w, o.h);
    }
    for (const p of places(env!)) {
      const x = PAD + p.x - c.x, y = PAD + p.y - c.y;
      if (x + p.rx * 1.35 < 0 || x - p.rx * 1.35 > w || y + p.ry * 1.35 < 0 || y - p.ry * 1.35 > h) continue;
      g.save();
      g.globalAlpha = 0.8;
      g.translate(x, y);
      g.scale(p.rx / p.ry, 1);
      const R = p.ry * 1.35, gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
      for (let k = 0; k <= 8; k++) gr.addColorStop(k / 8, `rgba(0,0,0,${(1 - ramp(k / 8, 0.55, 1)).toFixed(3)})`);
      g.fillStyle = gr;
      g.fillRect(-R, -R, R * 2, R * 2);
      g.restore();
    }
    g.globalAlpha = 1;
    const q = 8;
    fit(maskC[i], w / q, h / q);
    const mg = maskC[i].g;
    mg.globalCompositeOperation = 'lighter';
    for (const s of spots) {
      const x = (PAD + c.w * (s.u + 0.02 * Math.sin(t / 9000 + s.ph))) / q, y = (PAD + c.h * 0.6) / q, r = (c.w * s.w * 1.7) / q;
      const a = s.k * (0.82 + 0.18 * Math.sin(t / 5200 + s.ph * 2));
      mg.save();
      mg.translate(x, y);
      mg.scale(1, Math.max(1, (c.h * 1.1) / q / r));
      const gr = mg.createRadialGradient(0, 0, 0, 0, 0, r);
      for (let k = 0; k <= 6; k++) gr.addColorStop(k / 6, `rgba(0,0,0,${(a * (1 - smooth(k / 6))).toFixed(3)})`);
      mg.fillStyle = gr;
      mg.fillRect(-r, -r, r * 2, r * 2);
      mg.restore();
    }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(maskC[i].c, 0, 0, w, h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = `rgb(${col.map(Math.round).join(',')})`;
    g.fillRect(0, 0, w, h);
    return rim;
  }
  /** the same light, spilling out softly from behind the cloud */
  function haze(i: number, ctx: CanvasRenderingContext2D, rim: HTMLCanvasElement, c: CloudLike, toX: number, toY: number, a: number, col: RGB) {
    const w = c.w + PAD * 2, h = c.h + PAD * 2, m = 60; // room around it for the spill
    const [one, two] = hazeC[i];
    if (drawn[i].fresh) {
      fit(one, (w + m * 2) / 9, (h + m * 2) / 9);
      one.g.drawImage(rim, m / 9, m / 9, w / 9, h / 9);
      fit(two, (w + m * 2) / 9, (h + m * 2) / 9);
      two.g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 12; k++) { // a small soft blur
        const an = k * 2.4, r = Math.sqrt((k + 0.5) / 12) * 3.6;
        two.g.globalAlpha = 0.2;
        two.g.drawImage(one.c, Math.cos(an) * r, Math.sin(an) * r);
      }
      two.g.globalAlpha = 1;
      two.g.globalCompositeOperation = 'source-in';
      two.g.fillStyle = `rgb(${col.map(Math.round).join(',')})`;
      two.g.fillRect(0, 0, two.c.width, two.c.height);
    }
    ctx.globalAlpha = a;
    ctx.drawImage(two.c, c.x - PAD - m + toX * 9, c.y - PAD - m + toY * 9, w + m * 2, h + m * 2);
  }

  // ───────── the shafts ─────────
  // Each spot of the air is worked out on a coarse grid, a few rows a frame, so no frame has to wait for the whole of it
  const rays = sheet();
  let pass: { m: Moment; j: number; t: number; f: ReturnType<typeof fan>; shafts: Shaft[]; x: number } | null = null;
  let painted: { m: Moment; x: number } | null = null; // what's on that grid, and where its cloud was then
  let image: ImageData | null = null;
  /** where they leave the cloud, which way, and the far point they fan out from */
  function fan(e: QuietEnv, m: Moment) {
    const c = m.lit[0].c;
    const ax = c.x + c.w * (0.5 + m.off), ay = c.y + c.h * 0.62;
    const d = lean(e, ax);
    const R = Math.max(e.H * 0.5, c.w * 1.1); // far enough behind the cloud that they stay shafts, not a star
    return { c, ax, ay, d, R, half: Math.min(0.26, (m.open * c.w) / R), fx: ax - d.x * R, fy: ay - d.y * R };
  }
  function paintRays(e: QuietEnv, m: Moment, whole: boolean) {
    const { W, H } = e;
    const cell = Math.max(W, H) / 130;
    const w = Math.ceil(W / cell), h = Math.ceil(H / cell);
    if (!image || rays.c.width !== w || rays.c.height !== h) {
      pass = painted = null;
      rays.c.width = w; rays.c.height = h;
      image = rays.g.createImageData(w, h);
      for (let i = 0; i < image.data.length; i += 4) { image.data[i] = WARM[0]; image.data[i + 1] = WARM[1]; image.data[i + 2] = WARM[2]; }
    }
    if (whole || pass?.m !== m) pass = null;
    const px = image.data, t = pass?.t ?? (e.still ? 0 : m.t), len = m.reach * H;
    const slow = (ph: number, s: number) => Math.sin(t / s + ph);
    const f = pass?.f ?? fan(e, m);
    const shafts = pass?.shafts ?? m.shafts.map((s) => {
      const v = s.v + 0.05 * slow(s.ph, 11000);
      // the light that gets there: less whenever another cloud drifts over that part of the edge
      const x = f.ax + v * f.half * f.R * f.d.y, y = f.ay - v * f.half * f.R * f.d.x;
      return { ...s, v, k: s.k * (0.88 + 0.12 * slow(s.ph * 1.7, 6300)) * (1 - 0.7 * cover(e, x, y, f.c)) };
    });
    pass ??= { m, j: 0, t, f, shafts, x: f.c.x };
    const till = whole ? h : Math.min(h, pass.j + Math.ceil(h / 9));
    const quietly = places(e);
    for (let j = pass.j, i = 3 + j * w * 4; j < till; j++) {
      const y = (j + 0.5) * cell, qy = y - f.fy;
      const rows = quietly.map((p) => Math.exp(-(((y - p.y) / p.ry) ** 4)));
      for (let k = 0; k < w; k++, i += 4) {
        const x = (k + 0.5) * cell, qx = x - f.fx;
        const along = qx * f.d.x + qy * f.d.y, side = qx * f.d.y - qy * f.d.x;
        const a = (Math.hypot(along, side) - f.R) / len;
        const from = (a * len) / f.c.h; // they come out from under the cloud, never above it
        if (along <= 0 || from < -0.3 || a > 1.12) { px[i] = 0; continue; }
        const v = Math.atan2(side, along) / f.half;
        if (v < -2.4 || v > 2.4) { px[i] = 0; continue; }
        const wide = 1 + 0.55 * Math.max(0, a); // softer and wider the further it goes
        let sum = 0.13 * Math.exp(-((v / 0.95) ** 2)) * (1 - smooth(a)); // the air between them, barely lit
        for (const s of shafts) {
          const e1 = (v - s.v) / (s.w * wide), l = a / s.len;
          if (l < 1) sum += s.k * Math.exp(-e1 * e1) * (1 - smooth(l)) ** 1.25 / Math.sqrt(wide);
        }
        const grain = 1 + (0.1 * Math.sin(v * 9 + m.ph + 0.25 * slow(m.ph, 8000)) + 0.07 * Math.sin(v * 17 + m.ph * 3)) * (1 - 0.7 * clamp(a));
        const calm = 1 - 0.75 * Math.max(...quietly.map((p, n) => (rows[n] < 0.01 ? 0 : rows[n] * Math.exp(-(((x - p.x) / p.rx) ** 4)))));
        px[i] = 255 * clamp(sum * grain * calm * ramp(from, -0.3, 0.3));
      }
    }
    pass.j = till;
    if (till < h) return;
    rays.g.putImageData(image, 0, 0);
    painted = { m, x: pass.x };
    pass = null;
  }

  let ready: { i: number; rim: HTMLCanvasElement; l: Lit; a: number; to: { x: number; y: number }; col: RGB }[] = [];
  let strong = 0;
  /** light on the clouds themselves: on their layer, only where there is cloud */
  function over(l: CanvasRenderingContext2D, e: QuietEnv) {
    ready = [];
    strong = 0;
    if (!now || !on) return;
    const m = now, t = e.still ? 0 : m.t;
    const fits = belongs(m.kind, e.s.hour);
    l.save();
    l.globalCompositeOperation = 'source-atop';
    m.lit.forEach((lit, i) => {
      const a = light(m, m.t - lit.late, e.still) * fits * lit.k * e.there(lit.c);
      if (a < 0.002) return;
      if (m.kind === 'rays') {
        strong = a;
        const f = fan(e, m);
        // the edge the light slips out from under: brightest where each shaft begins
        const spots = m.shafts.map((s) => ({ u: clamp(0.5 + m.off + (s.v * f.half * f.R) / lit.c.w, 0.08, 0.92), w: 0.07 + s.w * 0.25, k: s.k * 0.9, ph: s.ph }));
        const rim = lining(i, lit.c, f.d.x, f.d.y, spots, t, WARM, false);
        ready.push({ i, rim, l: lit, a: a * EDGE * 0.4, to: f.d, col: WARM });
        l.globalAlpha = clamp(a * EDGE);
        l.drawImage(rim, lit.c.x - PAD, lit.c.y - PAD, lit.c.w + PAD * 2, lit.c.h + PAD * 2);
        return;
      }
      const sun = sunAt(e.s.hour, e.W, e.H);
      const dx = sun.x - lit.c.x - lit.c.w / 2, dy = sun.y - lit.c.y - lit.c.h / 2, n = Math.hypot(dx, dy) || 1;
      const to = { x: dx / n, y: dy / n };
      // champagne gold, leaned towards today's own sunset, and more of it as the sky gets darker
      const col = mix(GOLD, mix(e.s.s2, [255, 255, 255], 0.3), 0.28 + 0.27 * ramp(e.s.hour, 17.9, 18.6));
      const rim = lining(i, lit.c, to.x, to.y, lit.spots, t, col);
      ready.push({ i, rim, l: lit, a: a * eveningOf(HAZE, e.s.hour), to, col: mix(PEACH, e.s.s2, 0.35) });
      l.globalCompositeOperation = 'source-over'; // (the edge itself is only a haze: held to it, the light would hardly show)
      l.globalAlpha = clamp(a * eveningOf(LINE, e.s.hour));
      l.drawImage(rim, lit.c.x - PAD, lit.c.y - PAD, lit.c.w + PAD * 2, lit.c.h + PAD * 2);
    });
    l.restore();
  }
  /** light in the air: over the sky and the sun, behind every cloud */
  function under(ctx: CanvasRenderingContext2D, e: QuietEnv) {
    if (!now || !ready.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (now.kind === 'rays' && strong > 0.002) {
      paintRays(e, now, held && painted?.m !== now);
      if (painted?.m === now) { // (not yet, the first few frames: there's nothing to see then anyway)
        ctx.globalAlpha = clamp(strong * RAY);
        ctx.drawImage(rays.c, now.lit[0].c.x - painted.x, 0, e.W, e.H);
      }
    }
    for (const r of ready) haze(r.i, ctx, r.rim, r.l.c, r.to.x, r.to.y, clamp(r.a), r.col);
    ctx.restore();
  }

  /** local preview only (page.ts): one now (false = no cloud in a good place), the same again, or its best moment kept still */
  const dev = !import.meta.env.DEV ? null : {
    get on() { return on; },
    set on(v: boolean) { on = v; },
    get held() { return held; },
    start(): boolean {
      if (!env) return false;
      const kind = kindAt(env.s.hour);
      hold(false); now = null;
      return !!kind && begin(env, kind, seedFrom ? seedFrom * 7919 + nth++ * 101 : Math.floor(Math.random() * 1e9));
    },
    again(): boolean {
      if (!env || !last || last.kind !== kindAt(env.s.hour)) return this.start();
      hold(false); now = null;
      return begin(env, last.kind, last.seed, last.cloud);
    },
    keep(still: boolean): boolean {
      if (still && !now && !this.start()) return false;
      if (still && now) now.t = best(now);
      hold(still);
      painted = null;
      return true;
    },
    /** any point of it, kept still (ms from its beginning) */
    seek(ms: number) { if (this.keep(true) && now) now.t = ms; },
    /** for checking */
    score: (kind: Kind) => env && env.clouds.map((c) => +suits(env!, c, kind).toFixed(2)),
    get info() { return { wait: Math.round(wait), held, on, now: now && { kind: now.kind, t: Math.round(now.t), fadeIn: now.fadeIn, stay: now.stay, fadeOut: now.fadeOut, clouds: now.lit.map((l) => env!.clouds.indexOf(l.c)), light: light(now, now.t, false) } }; },
    set wait(ms: number) { wait = ms; },
  };
  return { step, over, under, dev };
}
export type Quiet = ReturnType<typeof createQuiet>;
