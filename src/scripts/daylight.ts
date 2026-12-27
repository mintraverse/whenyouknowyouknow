/**
 * A Little More Light for You: 31 May (Mintra, 2026-12-27).
 *
 * On this one day the sun comes through the clouds from dawn to dusk. It's the light of the Quiet Moment (quiet.ts: the
 * same warm white, the same soft air behind the clouds, just as calm where the words are), but no shaft is laid out by
 * hand: from the sun's own place the light is followed outwards through the clouds that are really there. Where they let
 * it by there is a shaft, where they don't there is shade, so it all moves only because the clouds do. What lies beyond
 * the edge of the sky lets a little less or more by over the minutes, and never the same way twice.
 * Nothing else is changed by it. If anything goes wrong it simply stays away, and the sky is the usual one.
 */
import { lay } from './sheet';
import type { RGB, SkyState } from './sky';

interface PuffLike { px: number; py: number; r: number; a: number; sx: number; bite: boolean }
interface CloudLike { puffs: PuffLike[]; x: number; y: number; w: number; h: number; form?: { map?: HTMLCanvasElement; living?: unknown } }
export interface DayEnv { W: number; H: number; s: SkyState; clouds: CloudLike[]; there: (c: CloudLike) => number; still: boolean; weather: 'clear' | 'partly' | 'cloudy' | 'rain' }

/** how strong: in the air, and where it falls across the clouds; how much the shade between the shafts counts.
 *  Gentle all day, and at golden hour as full as it gets */
const DAY = { air: 0.36, cloud: 0.16, deep: 1 }, GOLDEN = { air: 0.56, cloud: 0.24, deep: 1.2 };
/** on a tall narrow screen a low evening sun fills the whole of it with a few shafts side by side, like lamps on a stage.
 *  There they are a little softer, and each one is its own: some wide, some slim, some hardly there, some gone halfway up */
const HUSH = 0.18;
const COMES = 90000; // ms: where it's light as the day turns in Thailand (abroad), it comes and goes this slowly
/** local preview only (dev-gift.ts): one strength held all day (0 = the day's, 1 = golden hour's), or none of it */
export const daylight = { held: null as number | 'off' | null };
/** how much gets through in each weather; how much of it is only a wide soft glow; how far it comes and goes by itself */
const WEATHER = {
  clear: { k: 0.72, soft: 0.6, sway: 0.25 },
  partly: { k: 1, soft: 0, sway: 0.28 },
  cloudy: { k: 0.66, soft: 0.15, sway: 0.6 },
  rain: { k: 0.2, soft: 0.6, sway: 0.95 },
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const ramp = (v: number, a: number, b: number) => smooth((v - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DAWN: RGB = [255, 224, 190], WARM: RGB = [255, 245, 222], NOON: RGB = [255, 251, 240], GOLD: RGB = [255, 188, 112];

/** how much light this hour has to give */
const hourly = (h: number) => {
  if (h < 5.2 || h > 19) return 0;
  const up = lerp(0, 0.72, ramp(h, 5.2, 6.4)), mid = lerp(up, 0.82, ramp(h, 6.8, 8.5)), noon = lerp(mid, 0.72, ramp(h, 9.5, 11.5));
  return lerp(lerp(noon, 0.95, ramp(h, 13.5, 15.3)), 1.3, ramp(h, 15.8, 17.2)) * (1 - ramp(h, 18, 18.95));
};
const colourAt = (h: number, s: SkyState): RGB => {
  const day = mix(mix(DAWN, WARM, ramp(h, 6.2, 8)), mix(NOON, WARM, ramp(h, 13, 15.5)), ramp(h, 8.5, 11.5));
  return mix(day, mix(GOLD, mix(s.s2, [255, 255, 255], 0.35), 0.3), ramp(h, 15.8, 17.4));
};

/** how far the day's gentle light has grown into golden hour's: slowly through the afternoon, whole from 17:00 to 17:50,
 *  and going back as the sun does */
const goldenAt = (h: number) => ramp(h, 15.2, 17) * (1 - ramp(h, 17.84, 18.6));

/** @param first the page has only just opened: the light is already there */
export function createDaylight(seed = 0, first = true) {
  const salt = seed ? seed * 7919 : Math.floor(Math.random() * 1e9);
  const dot = (i: number, j: number, k: number) => {
    let t = Math.imul(i ^ salt, 0x27d4eb2f) ^ Math.imul(j + 0x5bd1, 0x165667b1) ^ Math.imul(k + 77, 0x9e3779b1);
    t = Math.imul(t ^ (t >>> 15), 0x85ebca6b); t ^= t >>> 13;
    return (t >>> 0) / 4294967296;
  };
  /** a soft hill and dale, 0…1 */
  const noise = (x: number, y: number, k: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    return lerp(lerp(dot(i, j, k), dot(i + 1, j, k), u), lerp(dot(i, j + 1, k), dot(i + 1, j + 1, k), u), v);
  };
  const paper = (often = false) => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d', { willReadFrequently: often })! }; };
  const out = paper(), read = paper(true);
  /** the same, already smoothed out to a good size once each time it changes: smoothing it over a whole sharp screen for
   *  every frame was far too much work */
  const wide = paper(), WIDE = 6;
  const NA = 256, NR = 60, F = [new Float32Array(NA * NR), new Float32Array(NA * NR)], T = new Float32Array(NA * NR);
  let image: ImageData | null = null, D = new Float32Array(0), A = D;
  const L = { ...DAY }; // the strength of this moment
  const seen = [false, false]; // which of the two were lit a moment ago
  let task: Generator<void> | null = null, moving = 0;
  let age = 0, since = 1e9, fresh = true, wasHour = -1, broken = false, strong = 0;
  let here = 0;
  let lone = 0; // how much one shaft stands there all by itself just now (0…1), like a lamp: then its edges melt too
  const now = { k: -1, soft: 0, sway: 0 }; // the weather, as far as it has come

  // ── how thick each cloud is, small ──
  interface Body { map: unknown; at: number; w: number; h: number; v: Float32Array }
  const bodies = new WeakMap<CloudLike, Body>();
  let toRead = 1; // (a cloud that changes is looked at again now and then, one at a time)
  function bodyOf(c: CloudLike): Body | null {
    const old = bodies.get(c), map = c.form ? c.form.map : c.puffs;
    if (c.form && !c.form.map) return null;
    if (old && old.map === map && (!c.form?.living || age - old.at < 12000 || toRead < 1)) return old;
    toRead--;
    const w = 56, h = Math.max(8, Math.round((56 * c.h) / c.w)), g = read.g;
    read.c.width = w; read.c.height = h;
    if (c.form?.map) { g.imageSmoothingQuality = 'high'; lay(g, c.form.map, 0, 0, w, h); }
    else for (const p of c.puffs) {
      g.globalCompositeOperation = p.bite ? 'destination-out' : 'source-over';
      g.setTransform((w / c.w) * p.sx, 0, 0, h / c.h, (p.px * w) / c.w, (p.py * h) / c.h);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, p.r);
      gr.addColorStop(0, `rgba(0,0,0,${p.a})`); gr.addColorStop(0.45, `rgba(0,0,0,${p.a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
    }
    const px = g.getImageData(0, 0, w, h).data, v = new Float32Array(w * h);
    for (let n = 0; n < v.length; n++) v[n] = px[n * 4 + 3] / 255;
    const b = { map, at: age, w, h, v };
    bodies.set(c, b);
    return b;
  }

  /** where the light comes from: two places, far enough behind the sun that the shafts never stand around it like a star.
   *  A low sun sends them up and across the sky from under the horizon, a high one lets them fall from far above; in
   *  between, morning and afternoon, the one slowly hands over to the other */
  function sources(h: number, W: number, H: number) {
    const q = clamp((h - 5.8) / 12.9), up = Math.sin(Math.PI * q), high = ramp(up, 0.5, 0.76);
    const x = W * (0.12 + 0.76 * q), y = H * (1.02 - up * 0.78), aside = (x - W / 2) * 0.5;
    return [{ x: x + aside * 0.3, y: y + 0.45 * H, d: 0.45 * H, k: 1 - high }, { x: x + aside, y: y - 0.95 * H, d: 0.95 * H, k: high }];
  }

  /** how much it is evening on a tall narrow screen (0…1). It only ever comes, so nothing changes back as the light fades */
  const evening = (h: number) => ramp(h, 15.2, 17);
  const hushOf = (e: DayEnv) => evening(e.s.hour) * (1 - ramp(e.W / e.H, 0.62, 0.95));
  /** outwards from there, direction by direction: what is left of the light behind the clouds it has met */
  function* follow(e: DayEnv, S: { x: number; y: number; d: number; k: number }, high: number, cell: number, w: number, h: number, keep: number) {
    const { W, H } = e, own1 = high ? 0 : hushOf(e), words = Math.atan2(H * 0.44 - S.y, W / 2 - S.x), t = e.still ? 0 : age / 1000, f = F[high];
    const a0 = high ? 0 : -Math.PI, da = Math.PI / NA;
    let far = 0;
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) far = Math.max(far, Math.hypot(x - S.x, y - S.y));
    const dr = far / NR, thick = (dr / H) * 11;
    const slim = clamp(W / H / 1.15, 0.42, 1); // on a tall narrow screen the same light, in thinner shafts
    const soft = now.soft, own = new Float32Array(NA * 3), lead1 = new Float32Array(NA), line = new Float32Array(NA);
    for (let i = 0; i < NA; i++) {
      const an = a0 + (i + 0.5) * da, cx = Math.cos(an) / cell, cy = Math.sin(an) / cell;
      let tau = 0;
      for (let k = 0; k < NR; k++) {
        const r = (k + 0.5) * dr, x = S.x / cell + cx * r, y = S.y / cell + cy * r;
        if (x >= 0 && y >= 0 && x < w && y < h) tau += D[(y | 0) * w + (x | 0)] * thick;
        T[i * NR + k] = Math.exp(-tau);
      }
      const q = an * 57.3 + 400 + high * 900, bend = 1.5 * noise(q / 31, t / 190, 1), size = (high ? 0.75 : 1) * slim;
      const v = 0.68 * noise(q / (11 * size) + bend, t / 95, 2) + 0.32 * noise(q / (5 * size) + bend * 2, t / 60, 3);
      own[i * 3] = ramp(v, 0.3, 0.8); // what the sky beyond the edge lets by
      own[i * 3 + 1] = lerp(0.6, 1.15, noise(q / 8 + 9, t / 130, 4)); // how far this one goes
      own[i * 3 + 2] = ramp(Math.abs(Math.sin(an)), 0.12, 0.62);
      if (own1) { // (evening on a phone)
        const many = q + 9 * (noise(q / 9, t / 210, 7) - 0.5), lead = ramp(noise(many / 6.5, t / 150, 8), 0.26, 0.7);
        const to = lerp(0.3, 1.02, ramp(noise(many / 4.3 + 40, t / 170, 9), 0.22, 0.8)), aim = Math.exp(-(((an - words) / 0.075) ** 2));
        own[i * 3] = lerp(own[i * 3], lerp(0.12, 0.95, lead) * lerp(0.55, 1, own[i * 3]), own1);
        lead1[i] = lerp(1, lerp(0.45, 1.05, lead) * (1 - 0.3 * aim), own1); // the leading ones, and those that are nearly sky
        own[i * 3 + 1] = lerp(own[i * 3 + 1], to, own1);
      } else lead1[i] = 1;
      if (i % 128 === 127) yield;
    }
    // a shaft is where more gets by than all around it: softly, the way a wide sun blurs every shade
    const fine = Math.max(1, Math.round((lerp(0.022, 0.05, soft) * slim) / da)), wide = Math.round((0.17 * slim) / da), m = wide + 1;
    const len = high ? 1.05 * H : 0.75 * Math.hypot(W, H), pre = new Float32Array(NA + m * 2 + 1);
    /** one ring of it, k steps out */
    const ring = (k: number) => {
      for (let i = 0; i < NA + m * 2; i++) pre[i + 1] = pre[i] + T[clamp(i - m, 0, NA - 1) * NR + k];
      const mean = (i: number, r: number) => (pre[i + m + r + 1] - pre[i + m - r]) / (2 * r + 1);
      const r = (k + 0.5) * dr, blur = Math.round(fine * (1 + own1 * lerp(1.1, 2.6, clamp((r - S.d) / H)))); // (softer edges, and softer still the farther they go)
      const from = ramp(r, S.d - (high ? 0.4 : 0.1) * H, S.d + (high ? 0.05 : 0.28) * H);
      for (let i = 0; i < NA; i++) {
        const lit = mean(i, blur), around = mean(i, wide), o = i * 3;
        const gap = lit * clamp((1 - around) * 1.7) * clamp(0.5 + 3.2 * L.deep * (lit - around)); // through the clouds
        const air = lit * own[o] * lerp(0.42, 0.26, soft); // through what we can't see
        const go = 1 - smooth((r - S.d) / (len * own[o + 1]));
        let v = (gap * (0.4 + 0.75 * own[o]) + air + soft * 0.1 * lit) * own[o + 2] * lead1[i] * go * from;
        if (own1) { // no single one stands out of the dark by itself: a glow lies around and between them all, warm air more than beams
          const glow = 0.13 * around * own[o + 2] * from * (1 - smooth((r - S.d) / (len * 0.95)));
          v = lerp(v, (1.75 * v) / (1 + 0.7 * v) + glow, own1);
        }
        line[i] = v;
      }
      return r;
    };
    if (!high) { // does one stand there all by itself? (looked at a third of the way up, where it's in sight)
      const r = ring(clamp(Math.round((S.d + 0.35 * H) / dr - 0.5), 0, NR - 1));
      let most = 0, sum = 0, n = 0;
      for (let i = 0; i < NA; i++) {
        const an = a0 + (i + 0.5) * da, x = S.x + Math.cos(an) * r, y = S.y + Math.sin(an) * r;
        if (x < 0 || x > W || y < 0 || y > H) continue;
        most = Math.max(most, line[i]); sum += line[i]; n++;
      }
      const q = n ? ramp(most / (sum / n + 0.02), 3.9, 4.7) * ramp(most, 0.1, 0.25) * evening(e.s.hour) : 0;
      lone = keep ? lone + (q - lone) * 0.03 : q; // (over some seconds)
    }
    const melted = high ? 0 : lone;
    for (let k = 0; k < NR; k++) {
      const r = ring(k), out = clamp((r - S.d) / (0.8 * H));
      const haze = Math.round(Math.max(own1 * lerp(2, 5, out), melted * lerp(4, 9, out))); // (the same soft edge for whatever shapes a shaft)
      for (let i = 0; i < NA; i++) {
        let v = line[i];
        if (haze) {
          v *= haze + 1;
          for (let j = 1; j <= haze; j++) v += (haze + 1 - j) * (line[Math.max(0, i - j)] + line[Math.min(NA - 1, i + j)]);
          v *= (1 - 0.15 * melted) / (haze + 1) ** 2;
        }
        f[i * NR + k] = keep * f[i * NR + k] + (1 - keep) * v;
      }
      if (k === NR >> 1) yield;
    }
    yield;
    for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++, n++) {
      if (n === (w * h) >> 1) yield;
      const dx = (i + 0.5) * cell - S.x, dy = (j + 0.5) * cell - S.y;
      if (high ? dy <= 0 : dy >= 0) continue;
      const u = clamp((Math.atan2(dy, dx) - a0) / da - 0.5, 0, NA - 1.001), v = clamp(Math.hypot(dx, dy) / dr - 0.5, 0, NR - 1.001);
      const iu = u | 0, fu = u - iu, iv = v | 0, fv = v - iv, p = iu * NR + iv, s = p + NR;
      A[n] += S.k * ((f[p] * (1 - fv) + f[p + 1] * fv) * (1 - fu) + (f[s] * (1 - fv) + f[s + 1] * fv) * fu);
    }
  }

  /** (a little of it each frame, so no frame has to wait for the whole) */
  function* work(e: DayEnv, jump: boolean) {
    const { W, H } = e, cell = Math.max(W, H) / 120, w = Math.ceil(W / cell), h = Math.ceil(H / cell);
    if (!image || out.c.width !== w || out.c.height !== h) {
      out.c.width = w; out.c.height = h; image = out.g.createImageData(w, h); D = new Float32Array(w * h); A = new Float32Array(w * h); fresh = true;
    }
    // the clouds, as they are now
    D.fill(0); toRead = fresh ? 99 : 1;
    for (const c of e.clouds) {
      const a = e.there(c);
      if (a < 0.02 || c.x > W || c.x + c.w < 0) continue;
      const b = bodyOf(c); if (!b) continue;
      const x0 = Math.max(0, Math.floor(c.x / cell)), x1 = Math.min(w - 1, Math.ceil((c.x + c.w) / cell)), y0 = Math.max(0, Math.floor(c.y / cell)), y1 = Math.min(h - 1, Math.ceil((c.y + c.h) / cell));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const u = (((i + 0.5) * cell - c.x) / c.w) * b.w - 0.5, v = (((j + 0.5) * cell - c.y) / c.h) * b.h - 0.5;
        if (u < 0 || v < 0 || u >= b.w - 1 || v >= b.h - 1) continue;
        const iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, n = iv * b.w + iu;
        D[j * w + i] += a * ((b.v[n] * (1 - fu) + b.v[n + 1] * fu) * (1 - fv) + (b.v[n + b.w] * (1 - fu) + b.v[n + b.w + 1] * fu) * fv);
      }
    }
    A.fill(0);
    yield;
    for (const [n, S] of sources(e.s.hour, W, H).entries()) {
      if (S.k < 0.004) { seen[n] = false; continue; }
      yield* follow(e, S, n, cell, w, h, fresh || jump || !seen[n] ? 0 : 0.72);
      seen[n] = true;
    }
    yield;
    // laid out over the sky
    const px = image!.data, col = colourAt(e.s.hour, e.s).map(Math.round);
    // softer where the words are, most of all while the sky behind them is bright. It fades out very wide (pow 2), so that
    // no shaft ever looks cut off there
    const evening = goldenAt(e.s.hour);
    const calm = [
      { x: W / 2, y: H * 0.44, rx: Math.min(W * 0.7, 420), ry: 175, k: lerp(0.76, 0.4, evening), pow: 2 },
      { x: W / 2, y: H * 0.9, rx: 190, ry: 95, k: lerp(0.6, 0.45, evening), pow: 4 },
    ];
    for (let j = 0, n = 0; j < h; j++) {
      const y = (j + 0.5) * cell, row = calm.map((p) => Math.exp(-(((y - p.y) / p.ry) ** p.pow)));
      for (let i = 0; i < w; i++, n += 4) {
        const x = (i + 0.5) * cell;
        let quiet = 0;
        for (let c = 0; c < 2; c++) if (row[c] > 0.01) quiet = Math.max(quiet, calm[c].k * row[c] * Math.exp(-(((x - calm[c].x) / calm[c].rx) ** calm[c].pow)));
        px[n] = col[0]; px[n + 1] = col[1]; px[n + 2] = col[2]; px[n + 3] = 255 * (1 - Math.exp(-1.5 * A[n >> 2])) * (1 - quiet);
      }
    }
    out.g.putImageData(image!, 0, 0);
    if (wide.c.width !== w * WIDE || wide.c.height !== h * WIDE) { wide.c.width = w * WIDE; wide.c.height = h * WIDE; }
    wide.g.globalCompositeOperation = 'copy';
    wide.g.imageSmoothingEnabled = true; wide.g.imageSmoothingQuality = 'high';
    wide.g.drawImage(out.c, 0, 0, w * WIDE, h * WIDE);
    fresh = false;
  }

  /** @param want is it the day? @param away no frames for a while (the page was in the background): be right at once */
  function step(dt: number, e: DayEnv, want: boolean, away: boolean) {
    if (import.meta.env.DEV && daylight.held === 'off') want = false;
    here = first || away || e.still ? +want : clamp(here + ((want ? 1 : -1) * dt) / COMES);
    first = false;
    if (!here || broken) { // every other day of the year
      if (strong || task) { strong = 0; task = null; }
      fresh = true;
      return;
    }
    try {
      const air = WEATHER[e.weather];
      const go = now.k < 0 || away ? 1 : 1 - Math.exp(-dt / 7000);
      for (const k of ['k', 'soft', 'sway'] as const) now[k] = lerp(now[k], air[k], go);
      const h = hourly(e.s.hour) * smooth(here), g = import.meta.env.DEV && typeof daylight.held === 'number' ? daylight.held : goldenAt(e.s.hour);
      for (const k of ['air', 'cloud', 'deep'] as const) L[k] = lerp(DAY[k], GOLDEN[k], g);
      age += dt; since += dt;
      if (h <= 0) { strong = 0; fresh = true; return; }
      // brighter for a while, then softer: over minutes, and by no measure
      const t = e.still ? 0 : age / 1000, breath = 0.6 * noise(t / 83, 0.5, 5) + 0.4 * noise(t / 37, 0.5, 6);
      strong = h * now.k * lerp(1.45, 1, ramp(e.W / e.H, 0.5, 1.1)) * (1 - HUSH * hushOf(e)) * lerp(1 + 0.25 * now.sway, 1 - now.sway, ramp(breath, 0.75, 0.2));
      const jump = Math.abs(e.s.hour - wasHour) > 0.004;
      if (fresh) task = null;
      if (!task && (since > 100 || jump || fresh)) { since = 0; moving = jump ? 1 : 0; task = work(e, jump); wasHour = e.s.hour; }
      let share = fresh || dt > 500 ? 99 : moving > 0 ? 3 : 1; // (sooner while the sun is being moved)
      while (task && share-- > 0) if (task.next().done) task = null;
    } catch (err) { broken = true; strong = 0; if (import.meta.env.DEV) console.error('daylight', err); }
  }
  function put(g: CanvasRenderingContext2D, e: DayEnv, how: GlobalCompositeOperation, a: number) {
    if (a < 0.003) return;
    g.save();
    g.globalCompositeOperation = how; g.globalAlpha = clamp(a);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low';
    const cell = Math.max(e.W, e.H) / 120;
    g.drawImage(wide.c, 0, 0, out.c.width * cell, out.c.height * cell);
    g.restore();
  }
  return {
    step,
    /** in the air, behind every cloud */
    under(g: CanvasRenderingContext2D, e: DayEnv) { if (strong) put(g, e, 'screen', strong * L.air); },
    /** where it falls across the clouds */
    over(g: CanvasRenderingContext2D, e: DayEnv) { if (strong) put(g, e, 'source-atop', strong * L.cloud); },
    get broken() { return broken; },
    /** local preview only: for checking */
    dev: !import.meta.env.DEV ? null : { get info() { return { lone, strong: +strong.toFixed(3), air: +L.air.toFixed(3), here, broken, age: Math.round(age), kept: (out.c.width * out.c.height * 8 + wide.c.width * wide.c.height * 4 + (F[0].length * 2 + T.length + D.length) * 4) / 1048576 }; },
    get sheet() { return out.c; } },
  };
}
