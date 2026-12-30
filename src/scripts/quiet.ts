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
import { PAD } from './breeze';
import { clamp, cover, createLining, dice, mix, places, ramp, smooth, type CloudLike, type QuietEnv, type Spot } from './lining';
import type { RGB } from './sky';
import { sunAt } from './sunway';
export type { QuietEnv };

type Kind = 'rays' | 'lining';

/** how strong the light is: the shafts, and the glow on the edge they slip out from under; the lining, and the haze behind
 *  it, from sunset (full) to the end of twilight (dim), going down with the sun's own light. Chosen by Mintra, 2026-12-26 */
const RAY = 0.186, EDGE = 0.36;
const LINE = { full: 0.85, dim: 0.5 }, HAZE = { full: 0.46, dim: 0.23 };
const eveningOf = (v: { full: number; dim: number }, h: number) => v.full + (v.dim - v.full) * ramp(h, 17.85, 18.6);
const WARM: RGB = [255, 247, 228]; // the shafts: warm white with a drop of champagne
const GOLD: RGB = [255, 217, 146]; // the lining: champagne gold, leaned towards the day's own sunset
const PEACH: RGB = [255, 178, 112]; // …and what spills out behind it: deeper, or it would turn the evening grey

/** how much of each belongs to this hour (0…1). It follows the hour itself, so a moved sun or a page that comes back
 *  never shows the wrong light, not even for a moment */
const belongs = (k: Kind, h: number) =>
  k === 'rays' ? ramp(h, 6.6, 7.5) * (1 - ramp(h, 15.7, 16.35))
  : ramp(h, 16.1, 16.5) * (1 - 0.3 * ramp(h, 17.9, 18.4)) * (1 - ramp(h, 18.35, 19.05));
const kindAt = (h: number): Kind | null => (h >= 6.9 && h < 16.1 ? 'rays' : h >= 16.2 && h < 18.8 ? 'lining' : null);

interface Shaft { v: number; w: number; k: number; len: number; ph: number }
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
  const { lining, haze } = createLining();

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
    if (!kind || (e.air ?? 1) < 0.05 || (e.lit && kind === 'rays') || !begin(e, kind, Math.floor(luck() * 1e9))) rest();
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

  // ───────── the shafts ─────────
  // Each spot of the air is worked out on a coarse grid, a few rows a frame, so no frame has to wait for the whole of it
  const rays = (() => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d')! }; })();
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
      const a = light(m, m.t - lit.late, e.still) * fits * lit.k * e.there(lit.c) * (e.air ?? 1);
      if (a < 0.002) return;
      if (m.kind === 'rays') {
        strong = a;
        const f = fan(e, m);
        // the edge the light slips out from under: brightest where each shaft begins
        const spots = m.shafts.map((s) => ({ u: clamp(0.5 + m.off + (s.v * f.half * f.R) / lit.c.w, 0.08, 0.92), w: 0.07 + s.w * 0.25, k: s.k * 0.9, ph: s.ph }));
        const rim = lining(e, m, held, i, lit.c, f.d.x, f.d.y, spots, t, WARM, false);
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
      const rim = lining(e, m, held, i, lit.c, to.x, to.y, lit.spots, t, col);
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
