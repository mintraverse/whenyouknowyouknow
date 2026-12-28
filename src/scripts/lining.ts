/**
 * The lit side of a cloud: where its edge faces the sun, read from the cloud itself, and the light soaking in from there.
 * Shared by the Quiet Moment (quiet.ts) and the first kiss of light in the morning (firstkiss.ts); each has its own sheets.
 */
import { kept, PAD, reach, type Drift } from './breeze';
import { lay } from './sheet';
import type { RGB, SkyState } from './sky';

export interface PuffLike extends Drift { px: number; py: number; r: number; a: number; sx: number; bite: boolean }
export interface CloudLike { puffs: PuffLike[]; sprite: HTMLCanvasElement; x: number; y: number; w: number; h: number; speed: number; awake?: boolean; live?: { c: HTMLCanvasElement };
  /** a group of another kind (formations.ts): how thick it is, small, and how well each light suits it */
  form?: { kind?: string; map?: HTMLCanvasElement; suit: { rays: number; lining: number } } }
export interface QuietEnv { W: number; H: number; s: SkyState; clouds: CloudLike[]; there: (c: CloudLike) => number; still: boolean;
  /** the day has sunlight of its own (daylight.ts): no new shafts from here, only the golden lining */
  lit?: boolean;
  /** how much of a cloud will be there at another hour, by the light alone (around dawn the night's clouds hand over to the day's) */
  later?: (c: CloudLike, hour: number) => number }

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const ramp = (v: number, a: number, b: number) => smooth((v - a) / (b - a));
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dice = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};


/** the sun's place, as sun() in sky.ts has it */
export const sunAt = (h: number, W: number, H: number) => {
  const q = clamp((h - 5.8) / 12.9);
  return { x: W * (0.12 + 0.76 * q), y: H * (1.02 - Math.sin(Math.PI * q) * 0.78) };
};

export interface Spot { u: number; w: number; k: number; ph: number }

/** how much the other clouds cover a spot (each a soft ellipse): enough to know if the light finds a way */
export const cover = (e: QuietEnv, x: number, y: number, not: CloudLike) => {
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
export const places = (e: QuietEnv) => [
  { x: e.W / 2, y: e.H * 0.43, rx: Math.min(e.W * 0.5, 290), ry: 96 },
  { x: e.W / 2, y: e.H * 0.89, rx: 190, ry: 95 },
];

/** @param every ms between two drawings of the light; in between it rides along with its cloud */
export function createLining(every = 100) {
  // ───────── the lit side of one cloud ─────────
  const sheet = (often = false) => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d', { willReadFrequently: often })! }; };
  // (each lit cloud has its own sheets: one shared by two sizes would be made anew every frame)
  const rimC = [sheet(), sheet()], maskC = [sheet(), sheet()], hazeC = [[sheet(), sheet()], [sheet(), sheet()]];
  // it all changes so slowly that ten times a second is plenty; in between the same light just rides along with its cloud
  const drawn = [0, 1].map(() => ({ m: null as unknown, c: null as CloudLike | null, soft: false, at: 0, fresh: true }));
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
  function lining(e: QuietEnv, of: unknown, held: boolean, i: number, c: CloudLike, toX: number, toY: number, spots: Spot[], t: number, col: RGB, soft = true, silk = false) {
    const { c: rim, g } = rimC[i], D = drawn[i], at = performance.now();
    D.fresh = held || D.m !== of || D.c !== c || D.soft !== soft || at - D.at > every;
    if (!D.fresh) return rim;
    Object.assign(D, { m: of, c, soft, at });
    const w = c.w + PAD * 2, h = c.h + PAD * 2;
    fit(rimC[i], w, h);
    g.imageSmoothingQuality = 'high';
    if (silk) { // threads and grains have no edge to speak of: each of them takes the light itself, more on the sun's side
      lay(g, (c.awake && c.live?.c) || c.sprite, PAD, PAD, c.w, c.h);
      const R = (Math.abs(toX) * c.w + Math.abs(toY) * c.h) / 2, x = PAD + c.w / 2, y = PAD + c.h / 2;
      const gr = g.createLinearGradient(x + toX * R, y + toY * R, x - toX * R, y - toY * R);
      for (let k = 0; k <= 6; k++) gr.addColorStop(k / 6, `rgba(0,0,0,${(1 - 0.85 * ramp(k / 6, 0.2, 1)).toFixed(3)})`);
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    } else g.drawImage(findEdge(i, c, toX, toY, soft), 0, 0, w, h);
    // where another cloud meets it there is no edge to the sky, so no light runs through the two of them
    g.globalCompositeOperation = 'destination-out';
    for (const o of e.clouds) {
      if (o === c || o.x > c.x + c.w || o.x + o.w < c.x || o.y > c.y + c.h || o.y + o.h < c.y) continue;
      const a = e.there(o);
      if (a < 0.02) continue;
      g.globalAlpha = Math.min(1, a);
      for (let n = 0; n < 5; n++) lay(g, o.sprite, PAD + o.x - c.x, PAD + o.y - c.y, o.w, o.h);
    }
    for (const p of places(e)) {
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
  return { lining, haze };
}
